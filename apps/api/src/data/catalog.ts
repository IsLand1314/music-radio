import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { playlistLibrarySchema, type PlaylistSongSeed, type TrackSourceHint } from "@music-radio/domain";

import {
  loadResolvedLocalMusicTracks,
  resolveLocalMusicTrackByHint
} from "../lib/local-music-library.js";

export type CatalogTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  moods: string[];
  energy: "low" | "medium" | "high";
  tags: string[];
  talkingPoints: string;
  playlistName: string;
  sourceHints: TrackSourceHint;
};

export function isVersionedTrackTitle(title: string): boolean {
  return /(?:\(|（).*(?:live|dj|remix|伴奏|翻唱|cover|片段|节选|钢琴)/i.test(title);
}

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

function shouldIncludeStaticPlaylistSeeds() {
  const configured = (process.env.CATALOG_INCLUDE_STATIC_PLAYLIST_SEEDS ?? "0").trim().toLowerCase();
  return configured === "1" || configured === "true";
}

function resolveProjectFile(...segments: string[]): string {
  const searchRoots = [process.cwd(), moduleDir];

  for (const startDir of searchRoots) {
    let currentDir = startDir;

    while (true) {
      const candidate = path.resolve(currentDir, ...segments);

      if (existsSync(candidate)) {
        return candidate;
      }

      const parentDir = path.dirname(currentDir);

      if (parentDir === currentDir) {
        break;
      }

      currentDir = parentDir;
    }
  }

  return path.resolve(process.cwd(), ...segments);
}

function resolvePlaylistFilePaths(): string[] {
  const resolvedPaths: string[] = [];

  if (shouldIncludeStaticPlaylistSeeds()) {
    const staticSeedPaths = [
      ["music-library", "playlists", "playlists.json"],
      ["playlists", "playlists.json"]
    ] as const;

    for (const candidate of staticSeedPaths) {
      const resolvedPath = resolveProjectFile(...candidate);

      if (existsSync(resolvedPath) && !resolvedPaths.includes(resolvedPath)) {
        resolvedPaths.push(resolvedPath);
      }
    }
  }

  const importedCandidates = [
    ["music-library", "playlists", "user-imported-playlists.json"],
    ["playlists", "user-imported-playlists.json"]
  ] as const;

  for (const candidate of importedCandidates) {
    const resolvedPath = resolveProjectFile(...candidate);

    if (existsSync(resolvedPath) && !resolvedPaths.includes(resolvedPath)) {
      resolvedPaths.push(resolvedPath);
    }
  }

  return resolvedPaths;
}

function normalizeText(input: string): string {
  return input.replace(/[\s\-_,，。！？:：;；"'“”‘’()（）[\]【】{}<>\\/|]+/g, "").toLowerCase();
}

function buildTrackIdentityKey(track: {
  title: string;
  artist: string;
}) {
  return `${normalizeText(track.title)}::${normalizeText(track.artist)}`;
}

function buildTrackId(track: {
  title: string;
  artist: string;
  sourceHints: TrackSourceHint;
}) {
  if (track.sourceHints.netease_song_id) {
    return `netease-${track.sourceHints.netease_song_id}`;
  }

  return `song-${Buffer.from(`${track.artist}-${track.title}`).toString("base64url")}`;
}

function trackMergePriority(track: CatalogTrack) {
  let score = 0;

  if (track.sourceHints.local_file_hint) {
    score += 3;
  }

  if (track.sourceHints.netease_song_id_status === "verified") {
    score += 2;
  }

  if (track.playlistName === "本地歌库") {
    score += 1;
  }

  if (track.tags.includes("needs-description")) {
    score -= 1;
  }

  return score;
}

function mergePreferredSources(left: TrackSourceHint["preferred_sources"], right: TrackSourceHint["preferred_sources"]) {
  const merged = [...new Set([...left, ...right])];

  return merged.sort((a, b) => {
    const priority = {
      local: 0,
      netease: 1
    } as const;

    return priority[a] - priority[b];
  });
}

function mergeSourceHints(current: TrackSourceHint, next: TrackSourceHint): TrackSourceHint {
  const currentNeteaseScore = current.netease_song_id_status === "verified" ? 2 : current.netease_song_id ? 1 : 0;
  const nextNeteaseScore = next.netease_song_id_status === "verified" ? 2 : next.netease_song_id ? 1 : 0;

  return {
    search_keyword:
      next.search_keyword.length > current.search_keyword.length ? next.search_keyword : current.search_keyword,
    preferred_sources: mergePreferredSources(current.preferred_sources, next.preferred_sources),
    netease_song_id:
      nextNeteaseScore > currentNeteaseScore ? next.netease_song_id : current.netease_song_id ?? next.netease_song_id,
    netease_song_id_status:
      nextNeteaseScore > currentNeteaseScore
        ? next.netease_song_id_status
        : current.netease_song_id_status ?? next.netease_song_id_status,
    local_file_hint: current.local_file_hint ?? next.local_file_hint
  };
}

function mergeCatalogTrack(current: CatalogTrack, next: CatalogTrack): CatalogTrack {
  const dominant = trackMergePriority(next) >= trackMergePriority(current) ? next : current;

  return {
    id: buildTrackId({
      title: dominant.title,
      artist: dominant.artist,
      sourceHints: mergeSourceHints(current.sourceHints, next.sourceHints)
    }),
    title: dominant.title,
    artist: dominant.artist,
    album: dominant.album ?? current.album ?? next.album,
    moods: [...new Set([...current.moods, ...next.moods])],
    energy: dominant.energy,
    tags: [...new Set([...current.tags, ...next.tags])],
    talkingPoints:
      [dominant.talkingPoints, current.talkingPoints, next.talkingPoints]
        .filter(Boolean)
        .join(" ")
        .slice(0, 400) || dominant.talkingPoints,
    playlistName: dominant.playlistName,
    sourceHints: mergeSourceHints(current.sourceHints, next.sourceHints)
  };
}

function mapPlaylistSongToCatalogTrack(song: PlaylistSongSeed, playlistName: string): CatalogTrack {
  return {
    id: buildTrackId({
      title: song.title,
      artist: song.artist,
      sourceHints: song.source_hints
    }),
    title: song.title,
    artist: song.artist,
    album: song.album,
    moods: song.moods,
    energy: song.energy,
    tags: song.tags,
    talkingPoints: song.talking_points,
    playlistName,
    sourceHints: song.source_hints
  };
}

function loadPlaylistCatalogTracks(): CatalogTrack[] {
  const playlistFilePaths = resolvePlaylistFilePaths();

  if (playlistFilePaths.length === 0) {
    return [];
  }

  return playlistFilePaths.flatMap((playlistFilePath) => {
    const raw = readFileSync(playlistFilePath, "utf8");
    const playlistLibrary = playlistLibrarySchema.parse(JSON.parse(raw));

    return playlistLibrary.playlists.flatMap((playlist) =>
      playlist.songs.map((song) => mapPlaylistSongToCatalogTrack(song, playlist.name))
    );
  });
}

function loadLocalCatalogTracks(): CatalogTrack[] {
  return loadResolvedLocalMusicTracks().map((track) => ({
    id: buildTrackId({
      title: track.title,
      artist: track.artist,
      sourceHints: track.sourceHints
    }),
    title: track.title,
    artist: track.artist,
    album: track.album,
    moods: track.moods,
    energy: track.energy,
    tags: track.tags,
    talkingPoints: track.talkingPoints,
    playlistName: track.playlistName,
    sourceHints: track.sourceHints
  }));
}

export function resolveCatalogLocalFilePath(localFileHint?: string): string | null {
  return resolveLocalMusicTrackByHint(localFileHint)?.absoluteFilePath ?? null;
}

export function loadCatalog(): CatalogTrack[] {
  const tracks = [...loadLocalCatalogTracks(), ...loadPlaylistCatalogTracks()];
  const mergedTracks = new Map<string, CatalogTrack>();

  for (const track of tracks) {
    const key = buildTrackIdentityKey(track);
    const current = mergedTracks.get(key);

    mergedTracks.set(key, current ? mergeCatalogTrack(current, track) : track);
  }

  return [...mergedTracks.values()].map((track) => ({
    ...track,
    id: buildTrackId(track)
  }));
}

export function hasStrictPlayableSource(track: CatalogTrack): boolean {
  if (isVersionedTrackTitle(track.title)) {
    return false;
  }

  if (track.sourceHints.netease_song_id && track.sourceHints.netease_song_id_status === "verified") {
    return true;
  }

  return resolveCatalogLocalFilePath(track.sourceHints.local_file_hint) !== null;
}

export function findSeedTracks(input: {
  query?: string;
  title?: string;
  artist?: string;
}): CatalogTrack[] {
  const query = normalizeText([input.query, input.title, input.artist].filter(Boolean).join(" "));
  const title = normalizeText(input.title ?? "");
  const artist = normalizeText(input.artist ?? "");

  return loadCatalog().filter((track) => {
    const haystack = normalizeText(
      [
        track.title,
        track.artist,
        track.album ?? "",
        track.sourceHints.search_keyword,
        track.sourceHints.local_file_hint ?? ""
      ].join(" ")
    );

    const normalizedTrackTitle = normalizeText(track.title);
    const normalizedTrackArtist = normalizeText(track.artist);
    const titleMatch = title.length > 0 ? normalizedTrackTitle === title : false;
    const artistMatch = artist.length > 0 ? normalizedTrackArtist === artist : false;

    if (title.length > 0 && artist.length > 0) {
      return titleMatch && artistMatch;
    }

    if (title.length > 0) {
      return titleMatch;
    }

    if (artist.length > 0) {
      return artistMatch;
    }

    return query.length > 0 && haystack.includes(query);
  });
}
