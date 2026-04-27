import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import path from "node:path";

import {
  localMusicFileRequestSchema,
  musicPlaybackResponseSchema,
  musicProviderStatusSchema,
  musicSearchResponseSchema,
  type MusicPlaybackResponse,
  type MusicProviderStatus,
  type MusicSearchResponse,
  type MusicSearchResult
} from "@music-radio/domain";

import { findSeedTracks, type CatalogTrack } from "../data/catalog.js";
import {
  getLocalMusicLibraryInfo,
  loadResolvedLocalMusicTracks
} from "./local-music-library.js";

const neteaseApiBaseUrl = (process.env.NETEASE_API_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  ""
);
const neteaseApiTimeoutMs = Number(process.env.NETEASE_API_TIMEOUT_MS ?? 5000);
const neteaseStartupCommand = "npm.cmd run dev:full";
const { localMusicDir, workspaceRoot } = getLocalMusicLibraryInfo();

type ExternalMusicMode = "disabled" | "verified_seed_only" | "api_enhanced_search";

const audioContentTypes: Record<string, string> = {
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav"
};

function getExternalMusicMode(): ExternalMusicMode {
  const configured = (process.env.EXTERNAL_MUSIC_MODE ?? "api_enhanced_search")
    .trim()
    .toLowerCase();

  if (
    configured === "disabled" ||
    configured === "verified_seed_only" ||
    configured === "api_enhanced_search"
  ) {
    return configured;
  }

  return "disabled";
}

function buildNeteaseCredentialHeaders() {
  const headers = new Headers();
  const appId = process.env.NETEASE_APP_ID?.trim();
  const appSecret = process.env.NETEASE_APP_SECRET?.trim();
  const pubKey = process.env.NETEASE_PUB_KEY?.trim();
  const privateKey = process.env.NETEASE_PRIVATE_KEY?.trim();

  if (appId) {
    headers.set("x-netease-app-id", appId);
  }

  if (appSecret) {
    headers.set("x-netease-app-secret", appSecret);
  }

  if (pubKey) {
    headers.set("x-netease-pub-key", pubKey);
  }

  if (privateKey) {
    headers.set("x-netease-private-key", privateKey);
  }

  return headers;
}

function hasNeteaseCredentialHeaders() {
  const headers = buildNeteaseCredentialHeaders();

  return headers.has("x-netease-app-id") || headers.has("x-netease-app-secret");
}

function mergeHeaders(override?: HeadersInit) {
  const headers = buildNeteaseCredentialHeaders();
  const extra = new Headers(override);

  extra.forEach((value, key) => {
    headers.set(key, value);
  });

  return headers;
}

function appendCredentialNote(note: string) {
  if (!hasNeteaseCredentialHeaders()) {
    return note;
  }

  return `${note} Official credential headers are attached to api-enhanced requests.`;
}

function normalizeText(input: string): string {
  return input
    .replace(/[\s\-_,，。！？:：;；"'“”‘’()（）[\]【】{}<>\\/|]+/g, "")
    .toLowerCase();
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildQuery(input: {
  query?: string;
  title?: string;
  artist?: string;
}): string {
  return [input.query, input.title, input.artist].filter(Boolean).join(" ").trim();
}

function buildNeteaseKeywords(input: {
  query?: string;
  title?: string;
  artist?: string;
}): string {
  return input.title?.trim() || buildQuery(input);
}

function buildQueryParts(input: {
  query?: string;
  title?: string;
  artist?: string;
}): string[] {
  const rawParts = [input.title, input.artist, ...(input.query ? input.query.split(/[\s/]+/) : [])];
  return rawParts.map((part) => normalizeText(part ?? "")).filter(Boolean);
}

function isExactNormalizedMatch(left: string, right: string): boolean {
  return normalizeText(left) === normalizeText(right);
}

function isCompatibleTitleMatch(target: string, candidate: string): boolean {
  const normalizedTarget = normalizeText(target);
  const normalizedCandidate = normalizeText(candidate);

  if (!normalizedTarget || !normalizedCandidate) {
    return false;
  }

  if (normalizedCandidate === normalizedTarget) {
    return true;
  }

  if (normalizedCandidate.startsWith(normalizedTarget)) {
    return true;
  }

  const escapedTarget = escapeRegExp(target.trim());

  return new RegExp(
    `^${escapedTarget}\\s*(?:[\\(\\[（:：-]|(?:live|版|伴奏|cover|翻唱|remix|dj)\\b)`,
    "i"
  ).test(candidate.trim());
}

function tokenizeArtist(input: string): string[] {
  return input
    .split(/\s*(?:\/|,|&|、)\s*|\s+(?:feat\.?|ft\.?|cover|原唱)\s+/i)
    .map((part) => normalizeText(part))
    .filter(Boolean);
}

function isArtistTokenMatch(target: string, candidate: string): boolean {
  const normalizedTarget = normalizeText(target);

  if (!normalizedTarget) {
    return false;
  }

  return tokenizeArtist(candidate).includes(normalizedTarget);
}

function computeMatchScore(target: string, queryParts: string[]): number {
  if (queryParts.length === 0) {
    return 0;
  }

  let score = 0;

  for (const part of queryParts) {
    if (target.includes(part)) {
      score += 20;
    }
  }

  return score;
}

function buildNeteaseSongPageUrl(trackId: string): string {
  return `https://music.163.com/#/song?id=${trackId}`;
}

function looksLikeVersionedTrack(title: string): boolean {
  return /(?:\(|（|版|live|dj|remix|伴奏|翻唱|cover|片段|节选|钢琴)/i.test(title);
}

function extractNeteaseArtistName(artists?: Array<{ name: string }>): string {
  return artists?.map((item) => item.name).join(" / ") ?? "";
}

function hasVerifiedNeteaseSongId(track: CatalogTrack): boolean {
  return Boolean(
    track.sourceHints.netease_song_id && track.sourceHints.netease_song_id_status === "verified"
  );
}

function computeTitleArtistSignals(
  input: {
    title?: string;
    artist?: string;
  },
  candidate: {
    title: string;
    artist: string;
  }
) {
  const hasTitle = Boolean(input.title);
  const hasArtist = Boolean(input.artist);
  const titleExact = hasTitle ? isExactNormalizedMatch(input.title ?? "", candidate.title) : false;
  const titlePartial = hasTitle ? isCompatibleTitleMatch(input.title ?? "", candidate.title) : false;
  const artistExact = hasArtist ? isExactNormalizedMatch(input.artist ?? "", candidate.artist) : false;
  const artistPartial = hasArtist ? isArtistTokenMatch(input.artist ?? "", candidate.artist) : false;
  const normalizedCandidateArtist = normalizeText(candidate.artist);
  const artistHasExtraTokens = artistPartial && normalizedCandidateArtist !== normalizeText(input.artist ?? "");
  const artistLooksComposite = /[\/,&]|feat\.?|翻自|cover|原唱|-/i.test(candidate.artist);
  const titleHasVersionSuffix =
    titlePartial &&
    !titleExact &&
    /[（(].+[)）]|[-:：]|\b(?:live|版|伴奏|cover|翻唱)\b/i.test(candidate.title);

  return {
    artistExact,
    artistHasExtraTokens,
    artistLooksComposite,
    artistPartial,
    hasArtist,
    hasTitle,
    titleExact,
    titleHasVersionSuffix,
    titlePartial
  };
}

function computeRankedMatchScore(input: {
  title?: string;
  artist?: string;
  queryParts: string[];
  candidate: {
    title: string;
    artist: string;
    album?: string;
  };
  baseScore: number;
}): {
  matchScore: number;
  signals: ReturnType<typeof computeTitleArtistSignals>;
} {
  const target = normalizeText(
    `${input.candidate.title} ${input.candidate.artist} ${input.candidate.album ?? ""}`
  );
  const signals = computeTitleArtistSignals(input, input.candidate);
  let matchScore = input.baseScore + computeMatchScore(target, input.queryParts);

  if (signals.titleExact) {
    matchScore += 150;
  } else if (signals.titlePartial) {
    matchScore += 45;
  }

  if (signals.artistExact) {
    matchScore += 140;
  } else if (signals.artistPartial) {
    matchScore += 20;
  }

  if (signals.artistHasExtraTokens) {
    matchScore -= signals.artistLooksComposite ? 120 : 60;
  }

  if (signals.titleHasVersionSuffix) {
    matchScore -= 25;
  }

  return {
    matchScore,
    signals
  };
}

function compareMusicSearchResults(left: MusicSearchResult, right: MusicSearchResult): number {
  const resolutionWeight = {
    local_file: 3,
    live_search: 2,
    playlist_seed: 1
  } as const;

  const matchScoreDelta = right.match_score - left.match_score;

  if (matchScoreDelta !== 0) {
    return matchScoreDelta;
  }

  const popularityDelta = (right.popularity_score ?? -1) - (left.popularity_score ?? -1);

  if (popularityDelta !== 0) {
    return popularityDelta;
  }

  const resolutionDelta =
    resolutionWeight[right.resolution_status] - resolutionWeight[left.resolution_status];

  if (resolutionDelta !== 0) {
    return resolutionDelta;
  }

  return left.track_id.localeCompare(right.track_id, "zh-CN");
}

function isMusicSearchResult(item: MusicSearchResult | null): item is MusicSearchResult {
  return item !== null;
}

function isStrictExactOriginalMatch(input: {
  title?: string;
  artist?: string;
  candidate: {
    title: string;
    artist: string;
  };
}): boolean {
  if (!input.title) {
    return false;
  }

  if (!isExactNormalizedMatch(input.title, input.candidate.title)) {
    return false;
  }

  if (!input.artist) {
    return true;
  }

  return isExactNormalizedMatch(input.artist, input.candidate.artist);
}

export const __musicSourceTestUtils = {
  compareMusicSearchResults,
  computeRankedMatchScore,
  computeTitleArtistSignals
};

function mapSeedTrackToResult(
  track: CatalogTrack,
  input: {
    title?: string;
    artist?: string;
    query?: string;
  }
): MusicSearchResult | null {
  if (!hasVerifiedNeteaseSongId(track)) {
    return null;
  }

  const queryParts = buildQueryParts(input);
  const { matchScore, signals } = computeRankedMatchScore({
    title: input.title,
    artist: input.artist,
    queryParts,
    candidate: {
      title: track.title,
      artist: track.artist,
      album: track.album
    },
    baseScore: 95
  });

  if (signals.hasTitle && !signals.titlePartial) {
    return null;
  }

  return {
    source: "netease",
    resolution_status: "playlist_seed",
    track_id: track.sourceHints.netease_song_id ?? track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    match_score: matchScore,
    external_url: track.sourceHints.netease_song_id
      ? buildNeteaseSongPageUrl(track.sourceHints.netease_song_id)
      : undefined,
    note: "Verified external seed."
  };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), neteaseApiTimeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: mergeHeaders(init?.headers)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

function buildProviderUnavailableMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : "unknown error";

  if (text.includes("ECONNREFUSED") || text.includes("fetch failed") || text.includes("aborted")) {
    return `api-enhanced is unavailable. You can start the integrated stack with \`${neteaseStartupCommand}\`.`;
  }

  return `api-enhanced request failed: ${text}`;
}

function buildPassiveProviderStatus(input: {
  externalMode: ExternalMusicMode;
  note: string;
}): MusicProviderStatus {
  if (input.externalMode === "disabled") {
    return musicProviderStatusSchema.parse({
      provider: "disabled",
      mode: "disabled",
      base_url: neteaseApiBaseUrl,
      reachable: false,
      startup_command: "",
      note: appendCredentialNote(input.note)
    });
  }

  return musicProviderStatusSchema.parse({
    provider: "api-enhanced",
    mode: "external_service",
    base_url: neteaseApiBaseUrl,
    reachable: false,
    startup_command: neteaseStartupCommand,
    note: appendCredentialNote(input.note)
  });
}

export async function getMusicProviderStatus(): Promise<MusicProviderStatus> {
  const externalMode = getExternalMusicMode();

  if (externalMode === "disabled") {
    return musicProviderStatusSchema.parse({
      provider: "disabled",
      mode: "disabled",
      base_url: neteaseApiBaseUrl,
      reachable: false,
      startup_command: "",
      note: "External fallback is disabled. The player will only use local music and already verified IDs."
    });
  }

  try {
    await fetch(`${neteaseApiBaseUrl}/`, {
      signal: AbortSignal.timeout(Math.min(neteaseApiTimeoutMs, 2000))
    });

    return musicProviderStatusSchema.parse({
      provider: "api-enhanced",
      mode: "external_service",
      base_url: neteaseApiBaseUrl,
      reachable: true,
      startup_command: neteaseStartupCommand,
      note:
        externalMode === "verified_seed_only"
          ? appendCredentialNote(
              "External provider is online. Local songs still come first; only verified external IDs may be used as fallback."
            )
          : appendCredentialNote(
              "External provider is online and will only be used when the local library has no suitable hit."
            )
    });
  } catch (error) {
    return musicProviderStatusSchema.parse({
      provider: "api-enhanced",
      mode: "external_service",
      base_url: neteaseApiBaseUrl,
      reachable: false,
      startup_command: neteaseStartupCommand,
      note: appendCredentialNote(buildProviderUnavailableMessage(error))
    });
  }
}

async function searchNetease(input: {
  title?: string;
  artist?: string;
  query?: string;
}): Promise<MusicSearchResult[]> {
  const keywords = buildNeteaseKeywords(input);

  if (!keywords) {
    return [];
  }

  const searchUrl = new URL(`${neteaseApiBaseUrl}/cloudsearch`);
  searchUrl.searchParams.set("keywords", keywords);
  searchUrl.searchParams.set("limit", "50");
  searchUrl.searchParams.set("type", "1");

  const response = await fetchJson<{
    result?: {
      songs?: Array<{
        id: number;
        name: string;
        pop?: number;
        popularity?: number;
        score?: number;
        ar?: Array<{ name: string }>;
        al?: { name: string };
        originSongSimpleData?: {
          songId?: number;
          name?: string;
          artists?: Array<{ name: string }>;
        } | null;
      }>;
    };
  }>(searchUrl.toString());

  const songs = response.result?.songs ?? [];
  const queryParts = buildQueryParts(input);
  const originSongIds = new Set<number>();

  const candidates: Array<MusicSearchResult | null> = songs.map((song) => {
    const artist = extractNeteaseArtistName(song.ar);
    const { matchScore, signals } = computeRankedMatchScore({
      title: input.title,
      artist: input.artist,
      queryParts,
      candidate: {
        title: song.name,
        artist,
        album: song.al?.name
      },
      baseScore: 80
    });

    const originSong = song.originSongSimpleData;
    const inputArtist = input.artist;

    if (
      originSong?.songId &&
      input.title &&
      inputArtist &&
      isExactNormalizedMatch(originSong.name ?? "", input.title) &&
      (originSong.artists ?? []).some((item) => isExactNormalizedMatch(item.name, inputArtist))
    ) {
      originSongIds.add(originSong.songId);
    }

    if (looksLikeVersionedTrack(song.name)) {
      return null;
    }

    if (signals.hasTitle && !signals.titlePartial) {
      return null;
    }

    if (signals.hasArtist && !signals.artistExact) {
      return null;
    }

    return {
      source: "netease",
      resolution_status: "live_search",
      track_id: String(song.id),
      title: song.name,
      artist,
      album: song.al?.name,
      match_score: matchScore,
      popularity_score: song.pop ?? song.popularity ?? song.score,
      external_url: buildNeteaseSongPageUrl(String(song.id))
    } satisfies MusicSearchResult;
  });

  const results = candidates.filter(isMusicSearchResult).sort(compareMusicSearchResults);

  if (originSongIds.size === 0) {
    return results;
  }

  const detailUrl = new URL(`${neteaseApiBaseUrl}/song/detail`);
  detailUrl.searchParams.set("ids", [...originSongIds].join(","));

  const detailResponse = await fetchJson<{
    songs?: Array<{
      id: number;
      name: string;
      pop?: number;
      ar?: Array<{ name: string }>;
      al?: { name: string };
    }>;
  }>(detailUrl.toString());

  const originResults: Array<MusicSearchResult | null> = (detailResponse.songs ?? []).map(
    (song) => {
      const artist = extractNeteaseArtistName(song.ar);
      const { matchScore, signals } = computeRankedMatchScore({
        title: input.title,
        artist: input.artist,
        queryParts,
        candidate: {
          title: song.name,
          artist,
          album: song.al?.name
        },
        baseScore: 120
      });

      if (signals.hasTitle && !signals.titlePartial) {
        return null;
      }

      if (looksLikeVersionedTrack(song.name)) {
        return null;
      }

      if (signals.hasArtist && !signals.artistExact) {
        return null;
      }

      return {
        source: "netease",
        resolution_status: "live_search",
        track_id: String(song.id),
        title: song.name,
        artist,
        album: song.al?.name,
        match_score: matchScore,
        popularity_score: song.pop,
        external_url: buildNeteaseSongPageUrl(String(song.id)),
        note: "Pulled back from originSongSimpleData."
      } satisfies MusicSearchResult;
    }
  );

  return dedupeResults([...results, ...originResults.filter(isMusicSearchResult)]);
}

export async function searchApiEnhancedTracksByQuery(input: {
  query: string;
  limit?: number;
}): Promise<MusicSearchResult[]> {
  const externalMode = getExternalMusicMode();

  if (externalMode !== "api_enhanced_search") {
    return [];
  }

  const query = input.query.trim();

  if (!query) {
    return [];
  }

  const boundedLimit = Math.min(Math.max(input.limit ?? 10, 1), 30);
  return (await searchNetease({ query })).slice(0, boundedLimit);
}

function resolveLocalFilePath(relativePath: string): string {
  const parsed = localMusicFileRequestSchema.parse({
    path: relativePath
  });
  const absolutePath = path.resolve(workspaceRoot, parsed.path);
  const normalizedLocalDir = path.resolve(localMusicDir);
  const localDirPrefix = `${normalizedLocalDir}${path.sep}`;

  if (absolutePath !== normalizedLocalDir && !absolutePath.startsWith(localDirPrefix)) {
    throw new Error("local file path escapes music-library");
  }

  return absolutePath;
}

function getAudioContentType(filePath: string): string {
  return audioContentTypes[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

async function searchLocalMusic(input: {
  title?: string;
  artist?: string;
  query?: string;
}): Promise<MusicSearchResult[]> {
  const keywords = buildQuery(input);
  const queryParts = buildQueryParts(input);

  if (!keywords || queryParts.length === 0) {
    return [];
  }

  await access(localMusicDir);
  const candidates: Array<MusicSearchResult | null> = loadResolvedLocalMusicTracks().map((track) => {
    const { matchScore, signals } = computeRankedMatchScore({
      title: input.title,
      artist: input.artist,
      queryParts,
      candidate: {
        title: track.title,
        artist: track.artist,
        album: track.album
      },
      baseScore: track.hasManualMetadata ? 100 : 70
    });
    const strictMatchScore = isStrictExactOriginalMatch({
      title: input.title,
      artist: input.artist,
      candidate: {
        title: track.title,
        artist: track.artist
      }
    })
      ? matchScore + 180
      : matchScore;

    if (signals.hasTitle && !signals.titlePartial) {
      return null;
    }

    if (looksLikeVersionedTrack(track.title)) {
      return null;
    }

    if (signals.hasArtist && !signals.artistExact) {
      return null;
    }

    if (strictMatchScore <= 70) {
      return null;
    }

    return {
      source: "local",
      resolution_status: "local_file",
      track_id: track.workspaceRelativePath,
      title: track.title,
      artist: track.artist,
      album: track.album,
      match_score: strictMatchScore,
      local_file_path: track.workspaceRelativePath,
      note: track.hasManualMetadata ? "Matched local library metadata." : "Matched local file name."
    } satisfies MusicSearchResult;
  });

  return candidates.filter(isMusicSearchResult).sort(compareMusicSearchResults).slice(0, 5);
}

function dedupeResults(results: MusicSearchResult[]): MusicSearchResult[] {
  const deduped = new Map<string, MusicSearchResult>();

  for (const item of results) {
    const key = `${item.source}:${item.track_id}`;
    const current = deduped.get(key);

    if (!current) {
      deduped.set(key, item);
      continue;
    }

    if (compareMusicSearchResults(item, current) < 0) {
      deduped.set(key, item);
    }
  }

  return [...deduped.values()].sort(compareMusicSearchResults);
}

export async function searchMusicSources(input: {
  query?: string;
  title?: string;
  artist?: string;
}): Promise<MusicSearchResponse> {
  const externalMode = getExternalMusicMode();
  const query = buildQuery(input);
  const attemptedSources: Array<"netease" | "local"> = [];
  const warnings: string[] = [];
  let localResults: MusicSearchResult[] = [];

  attemptedSources.push("local");
  try {
    localResults = await searchLocalMusic(input);
  } catch (error) {
    warnings.push(
      `Local music directory is unavailable: ${error instanceof Error ? error.message : "unknown error"}`
    );
  }

  if (localResults.length > 0) {
    return musicSearchResponseSchema.parse({
      query,
      attempted_sources: attemptedSources,
      warnings,
      provider_status: buildPassiveProviderStatus({
        externalMode,
        note: "Local library hit. External fallback was not needed for this search."
      }),
      results: localResults
    });
  }

  const externalResults: MusicSearchResult[] = [];
  const providerStatus = await getMusicProviderStatus();

  if (externalMode !== "disabled") {
    const seedTracks = findSeedTracks(input);
    const seedResults: Array<MusicSearchResult | null> = seedTracks.map((track) =>
      mapSeedTrackToResult(track, input)
    );
    externalResults.push(...seedResults.filter(isMusicSearchResult));
    attemptedSources.push("netease");

    if (externalMode === "api_enhanced_search") {
      try {
        externalResults.push(...(await searchNetease(input)));
      } catch (error) {
        warnings.push(buildProviderUnavailableMessage(error));
      }
    }
  }

  return musicSearchResponseSchema.parse({
    query,
    attempted_sources: attemptedSources,
    warnings,
    provider_status: providerStatus,
    results: dedupeResults(externalResults)
  });
}

export async function resolveMusicPlayback(input: {
  source: "netease" | "local";
  track_id: string;
  local_file_path?: string;
}): Promise<MusicPlaybackResponse> {
  if (input.source === "local") {
    if (!input.local_file_path) {
      return musicPlaybackResponseSchema.parse({
        playable: false,
        source: input.source,
        track_id: input.track_id,
        note: "Local playback is missing a file path."
      });
    }

    try {
      const absolutePath = resolveLocalFilePath(input.local_file_path);
      await access(absolutePath);

      return musicPlaybackResponseSchema.parse({
        playable: true,
        source: input.source,
        track_id: input.track_id,
        stream_url: `/api/music/playback/file?path=${encodeURIComponent(input.local_file_path)}`,
        note: "Playing from local music library."
      });
    } catch (error) {
      return musicPlaybackResponseSchema.parse({
        playable: false,
        source: input.source,
        track_id: input.track_id,
        note: `Local file is unavailable: ${error instanceof Error ? error.message : "unknown error"}`
      });
    }
  }

  if (getExternalMusicMode() === "disabled") {
    return musicPlaybackResponseSchema.parse({
      playable: false,
      source: input.source,
      track_id: input.track_id,
      display_url: buildNeteaseSongPageUrl(input.track_id),
      note: "External playback fallback is disabled, so only local files and verified IDs can play."
    });
  }

  try {
    const songUrl = new URL(`${neteaseApiBaseUrl}/song/url/v1`);
    songUrl.searchParams.set("id", input.track_id);
    songUrl.searchParams.set("level", "standard");

    const response = await fetchJson<{
      data?: Array<{
        id: number;
        url?: string | null;
      }>;
    }>(songUrl.toString());

    const playbackUrl = response.data?.[0]?.url;

    if (!playbackUrl) {
      return musicPlaybackResponseSchema.parse({
        playable: false,
        source: input.source,
        track_id: input.track_id,
        display_url: buildNeteaseSongPageUrl(input.track_id),
        note: "External provider returned track metadata but no playable URL."
      });
    }

    return musicPlaybackResponseSchema.parse({
      playable: true,
      source: input.source,
      track_id: input.track_id,
      stream_url: playbackUrl,
      display_url: buildNeteaseSongPageUrl(input.track_id),
      note: "Resolved an external playback URL."
    });
  } catch (error) {
    return musicPlaybackResponseSchema.parse({
      playable: false,
      source: input.source,
      track_id: input.track_id,
      display_url: buildNeteaseSongPageUrl(input.track_id),
      note: buildProviderUnavailableMessage(error)
    });
  }
}

export async function createLocalMusicFileStream(input: {
  relativePath: string;
  rangeHeader?: string;
}) {
  const absolutePath = resolveLocalFilePath(input.relativePath);
  const fileStat = await stat(absolutePath);
  const totalSize = fileStat.size;

  if (!input.rangeHeader) {
    return {
      contentLength: totalSize,
      contentRange: undefined,
      contentType: getAudioContentType(absolutePath),
      statusCode: 200,
      stream: createReadStream(absolutePath)
    };
  }

  const match = input.rangeHeader.match(/bytes=(\d*)-(\d*)/);

  if (!match) {
    throw new Error("invalid range header");
  }

  const start = match[1] ? Number.parseInt(match[1], 10) : 0;
  const end = match[2] ? Number.parseInt(match[2], 10) : totalSize - 1;

  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    start < 0 ||
    end < start ||
    end >= totalSize
  ) {
    throw new Error("requested range is not satisfiable");
  }

  return {
    contentLength: end - start + 1,
    contentRange: `bytes ${start}-${end}/${totalSize}`,
    contentType: getAudioContentType(absolutePath),
    statusCode: 206,
    stream: createReadStream(absolutePath, {
      start,
      end
    })
  };
}
