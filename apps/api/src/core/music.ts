import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

import type { AppConfig } from "./config.js";
import type { PlayerTrack } from "./types.js";

type LocalMeta = {
  file_path?: string;
  title?: string;
  artist?: string;
  album?: string;
};

type LocalLibraryPayload = {
  tracks?: LocalMeta[];
};

type NeteaseSong = {
  id: number;
  name: string;
  ar?: Array<{ name?: string }>;
  al?: { name?: string; picUrl?: string };
  dt?: number;
  pop?: number;
  fee?: number;
  noCopyrightRcmd?: unknown;
  privilege?: {
    fee?: number;
  };
};

type NeteaseUrlRecord = {
  id: number;
  url?: string;
  fee?: number;
  freeTrialInfo?: unknown;
  size?: number;
  time?: number;
};

type RankedTrack = {
  track: PlayerTrack;
  rank: number;
};

export type SearchResult = {
  query: string;
  results: PlayerTrack[];
};

const NETEASE_SEARCH_LIMIT = 40;
const NETEASE_QUEUE_LIMIT = 20;
const VIP_FEE_SET = new Set([1, 4, 8, 16]);

function isAudioFile(fileName: string) {
  return /\.(mp3|aac|wav|flac|m4a|ogg)$/i.test(fileName);
}

function parseName(fileName: string) {
  const name = fileName.replace(/\.[^.]+$/, "").trim();
  const parts = name.split("-");

  if (parts.length >= 2) {
    const artist = parts[0].trim();
    const title = parts.slice(1).join("-").trim();

    return {
      artist: artist || "Unknown Artist",
      title: title || name
    };
  }

  return {
    artist: "Unknown Artist",
    title: name
  };
}

function normalize(input: string) {
  return input.toLowerCase().replace(/\s+/g, "").replace(/[《》()（）\-_,.，。！？!?:：/\\\|]/g, "");
}

function scoreTrack(track: PlayerTrack, query: string) {
  const q = normalize(query);
  const title = normalize(track.title);
  const artist = normalize(track.artist);

  if (!q) {
    return 0;
  }

  let score = 0;
  if (title.includes(q)) {
    score += 100;
  }
  if (artist.includes(q)) {
    score += 70;
  }
  if ((title + artist).includes(q)) {
    score += 30;
  }

  return score;
}

function loadLocalMetadata(musicRoot: string) {
  const metaPath = path.join(musicRoot, "local-library.json");
  const mapping = new Map<string, LocalMeta>();

  try {
    const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8")) as LocalLibraryPayload;
    for (const entry of parsed.tracks ?? []) {
      if (!entry.file_path || typeof entry.file_path !== "string") {
        continue;
      }
      mapping.set(path.basename(entry.file_path), entry);
    }
  } catch {
    // Metadata is optional, continue with filename fallback.
  }

  return mapping;
}

function extractArtistHints(query: string) {
  const raw = query
    .toLowerCase()
    .replace(/(播放|点歌|来一首|歌曲|音乐|歌手|作者|artist|song|music|by|的歌|的歌曲)/gi, " ")
    .replace(/[《》()（）\-_,.，。！？!?:：/\\\|]/g, " ")
    .trim();

  const directHint = query.match(/(?:歌手|作者|artist)\s*[:：]?\s*([^\s，。,！!？?]+)/i)?.[1] ?? "";

  const hints = new Set<string>();
  for (const token of raw.split(/\s+/)) {
    const normalized = normalize(token);
    if (normalized.length >= 2) {
      hints.add(normalized);
    }
  }

  if (directHint) {
    const normalized = normalize(directHint);
    if (normalized.length >= 2) {
      hints.add(normalized);
    }
  }

  return [...hints];
}

function getArtistMatchScore(artists: string[], hints: string[]) {
  if (hints.length === 0) {
    return 0;
  }

  let best = 0;

  for (const artist of artists) {
    const normalizedArtist = normalize(artist);

    for (const hint of hints) {
      if (normalizedArtist === hint) {
        best = Math.max(best, 120);
      } else if (normalizedArtist.includes(hint) || hint.includes(normalizedArtist)) {
        best = Math.max(best, 80);
      }
    }
  }

  return best;
}

function isArtistFocusedQuery(query: string, hints: string[]) {
  if (/(歌手|作者|的歌|by\s+)/i.test(query)) {
    return true;
  }

  const compact = normalize(query);
  if (hints.length === 1 && compact.length > 0 && compact.length <= hints[0].length + 2) {
    return true;
  }

  return false;
}

function toNeteaseTrack(song: NeteaseSong, url: NeteaseUrlRecord): PlayerTrack {
  return {
    track_id: `netease:${song.id}`,
    source: "netease",
    title: song.name,
    artist: (song.ar ?? []).map((item) => item.name ?? "").filter(Boolean).join(" / ") || "Unknown Artist",
    album: song.al?.name,
    cover_url: song.al?.picUrl,
    duration_sec: song.dt ? Math.floor(song.dt / 1000) : undefined,
    stream_url: url.url,
    playable: Boolean(url.url)
  };
}

function buildChunks<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

async function fetchNeteaseSongs(config: AppConfig, query: string, limit: number) {
  const target = new URL("/cloudsearch", config.neteaseBaseUrl);
  target.searchParams.set("keywords", query);
  target.searchParams.set("limit", String(limit));
  target.searchParams.set("type", "1");
  target.searchParams.set("timestamp", String(Date.now()));

  const response = await fetch(target, {
    method: "GET",
    signal: AbortSignal.timeout(config.neteaseTimeoutMs)
  });

  if (!response.ok) {
    return [] as NeteaseSong[];
  }

  const payload = (await response.json()) as {
    result?: {
      songs?: NeteaseSong[];
    };
  };

  return payload.result?.songs ?? [];
}

async function fetchNeteaseSongUrlMap(config: AppConfig, ids: number[]) {
  const map = new Map<number, NeteaseUrlRecord>();

  if (ids.length === 0) {
    return map;
  }

  const chunks = buildChunks(ids, 100);

  for (const chunk of chunks) {
    const target = new URL("/song/url/v1", config.neteaseBaseUrl);
    target.searchParams.set("id", chunk.join(","));
    target.searchParams.set("level", "exhigh");
    target.searchParams.set("timestamp", String(Date.now()));

    const response = await fetch(target, {
      method: "GET",
      signal: AbortSignal.timeout(config.neteaseTimeoutMs)
    });

    if (!response.ok) {
      continue;
    }

    const payload = (await response.json()) as {
      data?: NeteaseUrlRecord[];
    };

    for (const record of payload.data ?? []) {
      map.set(record.id, record);
    }
  }

  return map;
}

async function checkMusicAvailability(config: AppConfig, id: number) {
  const target = new URL("/check/music", config.neteaseBaseUrl);
  target.searchParams.set("id", String(id));
  target.searchParams.set("timestamp", String(Date.now()));

  try {
    const response = await fetch(target, {
      method: "GET",
      signal: AbortSignal.timeout(config.neteaseTimeoutMs)
    });

    if (response.status === 404) {
      // Some deployments may not expose this endpoint. Fall back to URL presence validation.
      return true;
    }

    if (!response.ok) {
      return false;
    }

    const payload = (await response.json()) as {
      success?: boolean;
      message?: string;
    };

    if (typeof payload.success === "boolean") {
      return payload.success;
    }

    if (typeof payload.message === "string") {
      return payload.message.toLowerCase() === "ok";
    }

    return true;
  } catch {
    return false;
  }
}

async function fetchAvailabilityMap(config: AppConfig, ids: number[]) {
  const map = new Map<number, boolean>();

  const chunks = buildChunks(ids, 8);
  for (const chunk of chunks) {
    const checks = await Promise.all(
      chunk.map(async (id) => {
        const ok = await checkMusicAvailability(config, id);
        return {
          id,
          ok
        };
      })
    );

    for (const item of checks) {
      map.set(item.id, item.ok);
    }
  }

  return map;
}

function isPreviewTrack(song: NeteaseSong, url: NeteaseUrlRecord) {
  if (url.freeTrialInfo) {
    return true;
  }

  if (!song.dt || !url.time) {
    return false;
  }

  return url.time < song.dt * 0.9;
}

function isLikelyVipTrack(song: NeteaseSong, url: NeteaseUrlRecord) {
  const songFee = typeof song.fee === "number" ? song.fee : undefined;
  const privilegeFee = typeof song.privilege?.fee === "number" ? song.privilege.fee : undefined;
  const urlFee = typeof url.fee === "number" ? url.fee : undefined;

  return [songFee, privilegeFee, urlFee].some((value) => typeof value === "number" && VIP_FEE_SET.has(value));
}

function rankNeteaseTrack(input: {
  song: NeteaseSong;
  track: PlayerTrack;
  query: string;
  artistHints: string[];
  availability: boolean;
  url: NeteaseUrlRecord;
}) {
  const q = normalize(input.query);
  const title = normalize(input.track.title);
  const artists = (input.song.ar ?? []).map((item) => item.name ?? "").filter(Boolean);
  const joinedArtists = normalize(artists.join(""));

  let rank = 0;

  if (title.includes(q)) {
    rank += 100;
  }
  if (joinedArtists.includes(q)) {
    rank += 80;
  }

  rank += getArtistMatchScore(artists, input.artistHints);

  const pop = typeof input.song.pop === "number" ? input.song.pop : 0;
  rank += Math.floor(pop / 2);

  if (!isPreviewTrack(input.song, input.url)) {
    rank += 120;
  } else {
    rank -= 160;
  }

  if (isLikelyVipTrack(input.song, input.url)) {
    rank -= 100;
  } else {
    rank += 40;
  }

  if (input.song.noCopyrightRcmd) {
    rank -= 120;
  }

  if (!input.availability) {
    rank -= 1000;
  }

  return rank;
}

async function buildRankedNeteaseTracks(
  config: AppConfig,
  songs: NeteaseSong[],
  options: { query?: string; limit: number }
) {
  if (songs.length === 0) {
    return [] as PlayerTrack[];
  }

  const query = options.query ?? "";
  const artistHints = extractArtistHints(query);
  const artistFocused = isArtistFocusedQuery(query, artistHints);
  const ids = songs.map((song) => song.id);

  const [urlMap, availabilityMap] = await Promise.all([
    fetchNeteaseSongUrlMap(config, ids),
    fetchAvailabilityMap(config, ids)
  ]);

  const ranked: RankedTrack[] = [];

  for (const song of songs) {
    const url = urlMap.get(song.id);
    if (!url?.url) {
      continue;
    }

    const artists = (song.ar ?? []).map((item) => item.name ?? "").filter(Boolean);
    const artistScore = getArtistMatchScore(artists, artistHints);

    if (artistFocused && artistHints.length > 0 && artistScore === 0) {
      continue;
    }

    const availability = availabilityMap.get(song.id) ?? true;
    if (!availability) {
      continue;
    }

    const track = toNeteaseTrack(song, url);
    const rank = rankNeteaseTrack({
      song,
      track,
      query,
      artistHints,
      availability,
      url
    });

    ranked.push({
      track,
      rank
    });
  }

  ranked.sort((left, right) => right.rank - left.rank);
  return ranked.slice(0, options.limit).map((item) => item.track);
}

export function listLocalTracks(config: AppConfig): PlayerTrack[] {
  const musicRoot = path.join(config.workspaceRoot, "music-library");
  const files = fs.readdirSync(musicRoot, {
    withFileTypes: true
  });
  const metaMap = loadLocalMetadata(musicRoot);

  const tracks: PlayerTrack[] = [];

  for (const file of files) {
    if (!file.isFile() || !isAudioFile(file.name)) {
      continue;
    }

    const fallback = parseName(file.name);
    const meta = metaMap.get(file.name);

    tracks.push({
      track_id: `local:${file.name}`,
      source: "local",
      title: meta?.title?.trim() || fallback.title,
      artist: meta?.artist?.trim() || fallback.artist,
      album: meta?.album?.trim() || undefined,
      local_file_path: file.name,
      stream_url: `/api/player/audio/file?path=${encodeURIComponent(file.name)}`,
      playable: true
    });
  }

  return tracks.sort((left, right) => left.title.localeCompare(right.title, "zh-CN"));
}

async function searchNetease(config: AppConfig, query: string): Promise<PlayerTrack[]> {
  const songs = await fetchNeteaseSongs(config, query, NETEASE_SEARCH_LIMIT);
  return buildRankedNeteaseTracks(config, songs, {
    query,
    limit: NETEASE_QUEUE_LIMIT
  });
}

export async function buildDailyRecommendedQueue(config: AppConfig, limit = NETEASE_QUEUE_LIMIT) {
  const target = new URL("/recommend/songs", config.neteaseBaseUrl);
  target.searchParams.set("timestamp", String(Date.now()));

  try {
    const response = await fetch(target, {
      method: "GET",
      signal: AbortSignal.timeout(config.neteaseTimeoutMs)
    });

    if (!response.ok) {
      return [] as PlayerTrack[];
    }

    const payload = (await response.json()) as {
      data?: {
        dailySongs?: NeteaseSong[];
      };
      recommend?: NeteaseSong[];
    };

    const songs = payload.data?.dailySongs ?? payload.recommend ?? [];
    return buildRankedNeteaseTracks(config, songs, {
      limit
    });
  } catch {
    return [];
  }
}

export async function searchTracks(config: AppConfig, query: string): Promise<SearchResult> {
  if (config.musicUseLocalLibrary) {
    const localTracks = listLocalTracks(config);
    const localRanked = localTracks
      .map((track) => ({ track, score: scoreTrack(track, query) }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score)
      .map((item) => item.track)
      .slice(0, 10);

    if (localRanked.length > 0) {
      return {
        query,
        results: localRanked
      };
    }
  }

  try {
    const external = await searchNetease(config, query);
    return {
      query,
      results: external
    };
  } catch {
    return {
      query,
      results: []
    };
  }
}

export async function resolveTrackStream(config: AppConfig, track: PlayerTrack): Promise<PlayerTrack> {
  if (track.source === "local") {
    return {
      ...track,
      stream_url: track.local_file_path
        ? `/api/player/audio/file?path=${encodeURIComponent(track.local_file_path)}`
        : track.stream_url,
      playable: Boolean(track.local_file_path)
    };
  }

  const rawId = track.track_id.replace("netease:", "");
  const target = new URL("/song/url/v1", config.neteaseBaseUrl);
  target.searchParams.set("id", rawId);
  target.searchParams.set("level", "exhigh");
  target.searchParams.set("timestamp", String(Date.now()));

  try {
    const response = await fetch(target, {
      method: "GET",
      signal: AbortSignal.timeout(config.neteaseTimeoutMs)
    });

    if (!response.ok) {
      return {
        ...track,
        playable: false
      };
    }

    const payload = (await response.json()) as {
      data?: Array<{ url?: string }>;
    };

    const streamUrl = payload.data?.[0]?.url;

    return {
      ...track,
      stream_url: streamUrl,
      playable: Boolean(streamUrl)
    };
  } catch {
    return {
      ...track,
      playable: false
    };
  }
}

export function createLocalAudioStream(config: AppConfig, relativePath: string, rangeHeader?: string) {
  const musicRoot = path.join(config.workspaceRoot, "music-library");
  const targetPath = path.resolve(musicRoot, relativePath);

  if (!targetPath.startsWith(musicRoot)) {
    throw new Error("Invalid file path");
  }

  const stat = fs.statSync(targetPath);
  const total = stat.size;

  if (!rangeHeader || !rangeHeader.startsWith("bytes=")) {
    return {
      statusCode: 200,
      contentLength: total,
      contentRange: undefined,
      stream: fs.createReadStream(targetPath),
      contentType: guessMime(targetPath)
    };
  }

  const [startRaw, endRaw] = rangeHeader.replace("bytes=", "").split("-");
  const start = Number(startRaw);
  const end = endRaw ? Number(endRaw) : total - 1;

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end >= total || start > end) {
    return {
      statusCode: 416,
      contentLength: 0,
      contentRange: `bytes */${total}`,
      stream: Readable.from(Buffer.alloc(0)),
      contentType: guessMime(targetPath)
    };
  }

  return {
    statusCode: 206,
    contentLength: end - start + 1,
    contentRange: `bytes ${start}-${end}/${total}`,
    stream: fs.createReadStream(targetPath, { start, end }),
    contentType: guessMime(targetPath)
  };
}

function guessMime(filePath: string) {
  if (filePath.endsWith(".mp3")) {
    return "audio/mpeg";
  }
  if (filePath.endsWith(".aac")) {
    return "audio/aac";
  }
  if (filePath.endsWith(".wav")) {
    return "audio/wav";
  }
  if (filePath.endsWith(".flac")) {
    return "audio/flac";
  }
  if (filePath.endsWith(".m4a")) {
    return "audio/mp4";
  }
  return "application/octet-stream";
}
