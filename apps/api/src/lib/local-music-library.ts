import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  localMusicLibrarySchema,
  type LocalMusicMetadataTrack,
  type PlaylistSongSeed,
  type TrackSourceHint
} from "@music-radio/domain";

const audioExtensions = new Set([".mp3", ".flac", ".wav", ".m4a", ".aac", ".ogg"]);
const moduleDir = path.dirname(fileURLToPath(import.meta.url));

export type ResolvedLocalMusicTrack = {
  absoluteFilePath: string;
  workspaceRelativePath: string;
  libraryRelativePath: string;
  title: string;
  artist: string;
  album?: string;
  moods: PlaylistSongSeed["moods"];
  energy: PlaylistSongSeed["energy"];
  tags: string[];
  description: string;
  talkingPoints: string;
  playlistName: string;
  sourceHints: TrackSourceHint;
  hasManualMetadata: boolean;
};

function toPosixPath(input: string): string {
  return input.replace(/\\/g, "/");
}

function resolveProjectPath(relativePath: string): string {
  if (path.isAbsolute(relativePath)) {
    return relativePath;
  }

  const searchRoots = [process.cwd(), moduleDir];

  for (const startDir of searchRoots) {
    let currentDir = startDir;

    while (true) {
      const candidate = path.resolve(currentDir, relativePath);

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

  return path.resolve(process.cwd(), relativePath);
}

const localMusicDir = resolveProjectPath(process.env.LOCAL_MUSIC_DIR ?? "music-library");
const workspaceRoot = path.dirname(localMusicDir);
const localMusicMetadataPath = path.join(localMusicDir, "local-library.json");

function normalizeText(input: string): string {
  return input
    .replace(/[\s\-_,，。！？:：;；"'“”‘’()（）[\]【】{}<>\\/|]+/g, "")
    .toLowerCase();
}

function buildSongKey(title: string, artist: string): string {
  return `${normalizeText(title)}::${normalizeText(artist)}`;
}

export function inferTrackFromFilePath(filePath: string): {
  title: string;
  artist: string;
} {
  const fileName = path.basename(filePath, path.extname(filePath)).trim();
  const match = fileName.match(/^(.*?)\s*[-–—]\s*(.+)$/);

  if (match) {
    return {
      artist: match[1]?.trim() || "local file",
      title: match[2]?.trim() || fileName
    };
  }

  return {
    artist: "local file",
    title: fileName
  };
}

function collectLocalAudioFiles(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }

  const entries = readdirSync(dir, {
    withFileTypes: true
  });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...collectLocalAudioFiles(fullPath));
      continue;
    }

    if (audioExtensions.has(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }

  return files.sort((left, right) => left.localeCompare(right, "zh-CN"));
}

function loadLocalMusicMetadata() {
  if (!existsSync(localMusicMetadataPath)) {
    return localMusicLibrarySchema.parse({
      version: 1,
      generated_at: new Date(0).toISOString(),
      tracks: []
    });
  }

  return localMusicLibrarySchema.parse(
    JSON.parse(readFileSync(localMusicMetadataPath, "utf8"))
  );
}

function buildMetadataByPath(tracks: LocalMusicMetadataTrack[]) {
  return new Map(
    tracks.map(
      (track): [string, LocalMusicMetadataTrack] => [normalizeText(toPosixPath(track.file_path)), track]
    )
  );
}

function buildMetadataBySongKey(tracks: LocalMusicMetadataTrack[]) {
  return new Map(
    tracks.map((track): [string, LocalMusicMetadataTrack] => [buildSongKey(track.title, track.artist), track])
  );
}

function buildFallbackDescription(input: {
  title: string;
  artist: string;
}) {
  return `本地新增曲目《${input.title}》- ${input.artist}，已能直接从本地歌库播放，建议补充适合场景和氛围说明。`;
}

function buildSourceHints(
  metadata: LocalMusicMetadataTrack | undefined,
  libraryRelativePath: string,
  inferred: {
    title: string;
    artist: string;
  }
): TrackSourceHint {
  const preferredSources = metadata?.preferred_sources?.length
    ? [...metadata.preferred_sources]
    : (["local", "netease"] as const);
  const localFileHint = path.basename(libraryRelativePath, path.extname(libraryRelativePath)).trim();

  return {
    search_keyword: metadata?.search_keyword?.trim() || `${inferred.title} ${inferred.artist}`,
    preferred_sources: [...new Set(preferredSources)],
    netease_song_id: metadata?.netease_song_id,
    netease_song_id_status: metadata?.netease_song_id_status,
    local_file_hint: localFileHint
  };
}

export function getLocalMusicLibraryInfo() {
  return {
    localMusicDir,
    metadataPath: localMusicMetadataPath,
    workspaceRoot
  };
}

export function loadResolvedLocalMusicTracks(): ResolvedLocalMusicTrack[] {
  const metadata = loadLocalMusicMetadata();
  const metadataByPath = buildMetadataByPath(metadata.tracks);
  const metadataBySongKey = buildMetadataBySongKey(metadata.tracks);

  return collectLocalAudioFiles(localMusicDir).map((absoluteFilePath) => {
    const libraryRelativePath = toPosixPath(path.relative(localMusicDir, absoluteFilePath));
    const workspaceRelativePath = toPosixPath(path.relative(workspaceRoot, absoluteFilePath));
    const inferred = inferTrackFromFilePath(absoluteFilePath);
    const manualMetadata =
      metadataByPath.get(normalizeText(libraryRelativePath)) ??
      metadataBySongKey.get(buildSongKey(inferred.title, inferred.artist));
    const description = manualMetadata?.description?.trim() || buildFallbackDescription(inferred);

    return {
      absoluteFilePath,
      workspaceRelativePath,
      libraryRelativePath,
      title: manualMetadata?.title?.trim() || inferred.title,
      artist: manualMetadata?.artist?.trim() || inferred.artist,
      album: manualMetadata?.album?.trim() || undefined,
      moods: manualMetadata?.moods ?? ["calm"],
      energy: manualMetadata?.energy ?? "medium",
      tags: manualMetadata?.tags?.length ? [...manualMetadata.tags] : ["local-library", "needs-description"],
      description,
      talkingPoints: manualMetadata?.talking_points?.trim() || description,
      playlistName: manualMetadata?.playlist_name?.trim() || "本地歌库",
      sourceHints: buildSourceHints(manualMetadata, libraryRelativePath, inferred),
      hasManualMetadata: Boolean(manualMetadata)
    };
  });
}

export function resolveLocalMusicTrackByHint(localFileHint?: string) {
  const normalizedHint = normalizeText(localFileHint ?? "");

  if (!normalizedHint) {
    return undefined;
  }

  return loadResolvedLocalMusicTracks().find((track) => {
    const baseName = path.basename(track.libraryRelativePath, path.extname(track.libraryRelativePath)).trim();
    const candidateKeys = [
      track.libraryRelativePath,
      track.workspaceRelativePath,
      baseName,
      `${track.artist}-${track.title}`,
      `${track.artist} - ${track.title}`,
      track.sourceHints.local_file_hint ?? ""
    ];

    return candidateKeys.some((item) => normalizeText(item) === normalizedHint);
  });
}
