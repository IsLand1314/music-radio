import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  neteaseAuthStatusSchema,
  neteasePlaylistImportResponseSchema,
  neteasePlaylistListResponseSchema,
  neteasePlaylistSummarySchema,
  neteaseQrLoginCheckResponseSchema,
  neteaseQrLoginStartResponseSchema,
  playlistLibrarySchema,
  type NeteaseAuthStatus,
  type PlaylistLibrary,
  type PlaylistSeed,
  type PlaylistSongSeed
} from "@music-radio/domain";

type ResolvedCookie = {
  cookie?: string;
  source: "env" | "file" | "none";
  cookiePersisted: boolean;
};

type ImportedPlaylistStore = {
  library: PlaylistLibrary | null;
  importedIds: Set<string>;
};

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(moduleDir, "..", "..");
const workspaceRoot = path.resolve(appRoot, "..", "..");
const runtimeDir = path.resolve(appRoot, "runtime");
const sessionFilePath = path.join(runtimeDir, "netease-session.json");
const importFilePath = path.resolve(workspaceRoot, "music-library", "playlists", "user-imported-playlists.json");
const neteaseApiBaseUrl = (process.env.NETEASE_API_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/$/,
  ""
);
const neteaseApiTimeoutMs = Number(process.env.NETEASE_API_TIMEOUT_MS ?? 5000);

mkdirSync(runtimeDir, {
  recursive: true
});
mkdirSync(path.dirname(importFilePath), {
  recursive: true
});

function buildUrl(relativePath: string, query?: Record<string, string | number | undefined>) {
  const url = new URL(`${neteaseApiBaseUrl}${relativePath}`);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === "") {
      continue;
    }

    url.searchParams.set(key, String(value));
  }

  return url;
}

async function fetchNeteaseJson<T>(
  relativePath: string,
  options?: {
    method?: "GET" | "POST";
    query?: Record<string, string | number | undefined>;
    body?: unknown;
  }
): Promise<T> {
  const response = await fetch(buildUrl(relativePath, options?.query), {
    method: options?.method ?? "GET",
    signal: AbortSignal.timeout(neteaseApiTimeoutMs),
    headers:
      options?.body === undefined
        ? undefined
        : {
            "Content-Type": "application/json"
          },
    body: options?.body === undefined ? undefined : JSON.stringify(options.body)
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}

function readStoredCookie(): string | undefined {
  if (!existsSync(sessionFilePath)) {
    return undefined;
  }

  try {
    const raw = JSON.parse(readFileSync(sessionFilePath, "utf8")) as {
      cookie?: string;
    };

    return raw.cookie?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function writeStoredCookie(cookie: string) {
  writeFileSync(
    sessionFilePath,
    JSON.stringify(
      {
        cookie,
        updated_at: new Date().toISOString()
      },
      null,
      2
    ),
    "utf8"
  );
}

function resolveCookie(): ResolvedCookie {
  const envCookie = process.env.NETEASE_COOKIE?.trim();

  if (envCookie) {
    return {
      cookie: envCookie,
      source: "env",
      cookiePersisted: false
    };
  }

  const fileCookie = readStoredCookie();

  if (fileCookie) {
    return {
      cookie: fileCookie,
      source: "file",
      cookiePersisted: true
    };
  }

  return {
    source: "none",
    cookiePersisted: false
  };
}

function extractAccountPayload(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  const candidate = payload as {
    data?: {
      account?: {
        id?: number;
      };
      profile?: {
        userId?: number;
        nickname?: string;
        avatarUrl?: string;
      };
      code?: number;
    };
    account?: {
      id?: number;
    };
    profile?: {
      userId?: number;
      nickname?: string;
      avatarUrl?: string;
    };
    code?: number;
  };

  const nested = candidate.data ?? candidate;
  const account = nested.account ?? candidate.account;
  const profile = nested.profile ?? candidate.profile;
  const code = nested.code ?? candidate.code;

  return {
    code,
    userId: account?.id ?? profile?.userId,
    nickname: profile?.nickname,
    avatarUrl: profile?.avatarUrl
  };
}

function emptyAuthStatus(note: string): NeteaseAuthStatus {
  return neteaseAuthStatusSchema.parse({
    logged_in: false,
    source: "none",
    base_url: neteaseApiBaseUrl,
    cookie_persisted: false,
    note
  });
}

function inferPlaylistProfile(name: string, description?: string) {
  const text = `${name} ${description ?? ""}`.toLowerCase();

  if (
    /night|sleep|calm|chill|late|夜|晚安|睡|安静|放松|慢/.test(text)
  ) {
    return {
      moods: ["calm"] as const,
      energy: "low" as const,
      timeSlot: "20:00-01:00"
    };
  }

  if (
    /run|boost|workout|commute|drive|sport|晨跑|通勤|运动|提神|燃|快/.test(text)
  ) {
    return {
      moods: ["energized"] as const,
      energy: "high" as const,
      timeSlot: "07:00-10:00 / 17:00-20:00"
    };
  }

  return {
    moods: ["focused"] as const,
    energy: "medium" as const,
    timeSlot: "09:00-18:00"
  };
}

function readImportedPlaylists(): ImportedPlaylistStore {
  if (!existsSync(importFilePath)) {
    return {
      library: null,
      importedIds: new Set<string>()
    };
  }

  try {
    const raw = readFileSync(importFilePath, "utf8");
    const library = playlistLibrarySchema.parse(JSON.parse(raw));

    return {
      library,
      importedIds: new Set(
        library.playlists
          .map((playlist) => playlist.key)
          .filter((key) => key.startsWith("netease-playlist-"))
          .map((key) => key.replace("netease-playlist-", ""))
      )
    };
  } catch {
    return {
      library: null,
      importedIds: new Set<string>()
    };
  }
}

function writeImportedPlaylists(playlists: PlaylistSeed[]) {
  const library = playlistLibrarySchema.parse({
    version: 2,
    source_defaults: {
      preferred_sources: ["netease", "local"],
      local_music_dir: "music-library"
    },
    playlists
  });

  writeFileSync(importFilePath, JSON.stringify(library, null, 2), "utf8");
  return library;
}

export function getNeteaseImportFilePath() {
  return importFilePath;
}

export async function getNeteaseAuthStatus(): Promise<NeteaseAuthStatus> {
  const resolved = resolveCookie();

  if (!resolved.cookie) {
    return emptyAuthStatus(
      "No Netease account cookie is available yet. You can log in with QR code from the frontend."
    );
  }

  try {
    const payload = await fetchNeteaseJson<unknown>("/login/status", {
      method: "POST",
      query: {
        timestamp: Date.now(),
        ua: "pc"
      },
      body: {
        cookie: resolved.cookie
      }
    });
    const account = extractAccountPayload(payload);

    if (!account.userId) {
      return neteaseAuthStatusSchema.parse({
        logged_in: false,
        source: resolved.source,
        base_url: neteaseApiBaseUrl,
        cookie_persisted: resolved.cookiePersisted,
        note: "Netease account cookie is present, but login status could not be confirmed."
      });
    }

    return neteaseAuthStatusSchema.parse({
      logged_in: true,
      source: resolved.source,
      base_url: neteaseApiBaseUrl,
      cookie_persisted: resolved.cookiePersisted,
      user_id: Number(account.userId),
      nickname: account.nickname,
      avatar_url: account.avatarUrl,
      note: "Netease account is connected."
    });
  } catch (error) {
    return neteaseAuthStatusSchema.parse({
      logged_in: false,
      source: resolved.source,
      base_url: neteaseApiBaseUrl,
      cookie_persisted: resolved.cookiePersisted,
      note: `Failed to query Netease login status: ${error instanceof Error ? error.message : "unknown error"}`
    });
  }
}

export async function startNeteaseQrLogin() {
  const keyResponse = await fetchNeteaseJson<{
    data?: {
      unikey?: string;
    };
  }>("/login/qr/key", {
    query: {
      timestamp: Date.now(),
      ua: "pc"
    }
  });
  const key = keyResponse.data?.unikey;

  if (!key) {
    throw new Error("Netease QR login key is unavailable");
  }

  const qrResponse = await fetchNeteaseJson<{
    data?: {
      qrurl?: string;
      qrimg?: string;
    };
  }>("/login/qr/create", {
    query: {
      key,
      platform: "web",
      qrimg: "true",
      timestamp: Date.now(),
      ua: "pc"
    }
  });

  return neteaseQrLoginStartResponseSchema.parse({
    key,
    qr_url: qrResponse.data?.qrurl,
    qr_image: qrResponse.data?.qrimg,
    expires_in_ms: 1000 * 60 * 3,
    base_url: neteaseApiBaseUrl
  });
}

function mapQrCheckState(code: number) {
  if (code === 800) {
    return "expired" as const;
  }

  if (code === 801) {
    return "waiting_scan" as const;
  }

  if (code === 802) {
    return "waiting_confirm" as const;
  }

  if (code === 803) {
    return "authorized" as const;
  }

  return "unknown" as const;
}

export async function checkNeteaseQrLogin(key: string) {
  const payload = await fetchNeteaseJson<{
    code?: number;
    message?: string;
    cookie?: string;
  }>("/login/qr/check", {
    query: {
      key,
      timestamp: Date.now(),
      ua: "pc"
    }
  });

  const code = Number(payload.code ?? 0);
  const cookie = payload.cookie?.trim();
  let account: NeteaseAuthStatus | undefined;
  let cookiePersisted = false;

  if (code === 803 && cookie) {
    writeStoredCookie(cookie);
    cookiePersisted = true;
    account = await getNeteaseAuthStatus();
  }

  return neteaseQrLoginCheckResponseSchema.parse({
    code,
    state: mapQrCheckState(code),
    message:
      payload.message ??
      (code === 803
        ? "Authorized"
        : code === 802
          ? "Waiting for confirmation"
          : code === 801
            ? "Waiting for scan"
            : code === 800
              ? "QR code expired"
              : "Unknown status"),
    cookie_persisted: cookiePersisted,
    account
  });
}

export function clearNeteaseSession() {
  if (existsSync(sessionFilePath)) {
    rmSync(sessionFilePath, {
      force: true
    });
  }
}

export async function listNeteaseUserPlaylists() {
  const account = await getNeteaseAuthStatus();
  const imported = readImportedPlaylists();

  if (!account.logged_in || !account.user_id) {
    return neteasePlaylistListResponseSchema.parse({
      account,
      import_file: importFilePath,
      playlists: []
    });
  }

  const resolved = resolveCookie();

  if (!resolved.cookie) {
    return neteasePlaylistListResponseSchema.parse({
      account,
      import_file: importFilePath,
      playlists: []
    });
  }

  const payload = await fetchNeteaseJson<{
    playlist?: Array<{
      id?: number;
      name?: string;
      trackCount?: number;
      coverImgUrl?: string;
      description?: string;
      updateTime?: number;
      creator?: {
        nickname?: string;
      };
    }>;
  }>("/user/playlist", {
    query: {
      uid: account.user_id,
      limit: 100,
      timestamp: Date.now(),
      ua: "pc",
      cookie: resolved.cookie
    }
  });

  return neteasePlaylistListResponseSchema.parse({
    account,
    import_file: importFilePath,
    playlists: (payload.playlist ?? []).map((playlist) =>
      neteasePlaylistSummarySchema.parse({
        id: String(playlist.id ?? ""),
        name: playlist.name ?? "Untitled playlist",
        track_count: Number(playlist.trackCount ?? 0),
        imported: imported.importedIds.has(String(playlist.id ?? "")),
        creator_name: playlist.creator?.nickname,
        cover_img_url: playlist.coverImgUrl,
        description: playlist.description,
        update_time:
          typeof playlist.updateTime === "number"
            ? new Date(playlist.updateTime).toISOString()
            : undefined
      })
    )
  });
}

function mapTrackToSeed(input: {
  playlistName: string;
  playlistProfile: ReturnType<typeof inferPlaylistProfile>;
  track: {
    id?: number;
    name?: string;
    ar?: Array<{ name?: string }>;
    al?: { name?: string };
  };
}): PlaylistSongSeed | null {
  const trackId = input.track.id;
  const title = input.track.name?.trim();
  const artist = (input.track.ar ?? [])
    .map((item) => item.name?.trim())
    .filter((item): item is string => Boolean(item))
    .join(" / ");

  if (!trackId || !title || !artist) {
    return null;
  }

  return {
    title,
    artist,
    album: input.track.al?.name?.trim() || undefined,
    genre: "netease_imported",
    moods: [...input.playlistProfile.moods],
    energy: input.playlistProfile.energy,
    tags: ["imported", "netease", input.playlistName].filter(Boolean),
    talking_points: `Imported from your Netease playlist ${input.playlistName}.`,
    source_hints: {
      search_keyword: `${title} ${artist}`,
      preferred_sources: ["netease", "local"],
      netease_song_id: String(trackId),
      netease_song_id_status: "verified"
    }
  };
}

export async function importNeteasePlaylist(playlistId: string) {
  const account = await getNeteaseAuthStatus();
  const resolved = resolveCookie();

  if (!account.logged_in || !resolved.cookie) {
    throw new Error("Netease account is not logged in");
  }

  const [detailPayload, tracksPayload] = await Promise.all([
    fetchNeteaseJson<{
      playlist?: {
        id?: number;
        name?: string;
        description?: string;
      };
    }>("/playlist/detail", {
      query: {
        id: playlistId,
        timestamp: Date.now(),
        ua: "pc",
        cookie: resolved.cookie
      }
    }),
    fetchNeteaseJson<{
      songs?: Array<{
        id?: number;
        name?: string;
        ar?: Array<{ name?: string }>;
        al?: { name?: string };
      }>;
    }>("/playlist/track/all", {
      query: {
        id: playlistId,
        limit: 1000,
        timestamp: Date.now(),
        ua: "pc",
        cookie: resolved.cookie
      }
    })
  ]);

  const playlistName = detailPayload.playlist?.name?.trim() || `Netease ${playlistId}`;
  const playlistDescription = detailPayload.playlist?.description?.trim();
  const playlistProfile = inferPlaylistProfile(playlistName, playlistDescription);
  const songs = (tracksPayload.songs ?? [])
    .map((track) =>
      mapTrackToSeed({
        playlistName,
        playlistProfile,
        track
      })
    )
    .filter((track): track is PlaylistSongSeed => Boolean(track));
  const dedupedSongs = Array.from(
    new Map(
      songs.map((song) => [`${song.source_hints.netease_song_id ?? ""}:${song.title}:${song.artist}`, song])
    ).values()
  );

  if (dedupedSongs.length === 0) {
    throw new Error("This playlist does not contain importable tracks");
  }

  const nextPlaylist: PlaylistSeed = {
    key: `netease-playlist-${playlistId}`,
    name: playlistName,
    time_slot: playlistProfile.timeSlot,
    summary:
      playlistDescription || `Imported from your Netease account on ${new Date().toLocaleString("zh-CN")}.`,
    moods: [...playlistProfile.moods],
    songs: dedupedSongs
  };
  const imported = readImportedPlaylists();
  const mergedPlaylists = [
    ...(imported.library?.playlists.filter((playlist) => playlist.key !== nextPlaylist.key) ?? []),
    nextPlaylist
  ];

  writeImportedPlaylists(mergedPlaylists);

  return neteasePlaylistImportResponseSchema.parse({
    playlist_id: playlistId,
    playlist_name: playlistName,
    imported_count: dedupedSongs.length,
    import_file: importFilePath,
    note: "Imported playlist seeds are now available to the recommendation catalog."
  });
}
