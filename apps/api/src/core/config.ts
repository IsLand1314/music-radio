import path from "node:path";
import { fileURLToPath } from "node:url";

export type AppConfig = {
  port: number;
  neteaseBaseUrl: string;
  neteaseTimeoutMs: number;
  musicUseLocalLibrary: boolean;
  defaultPlaylistUseDailyRecommend: boolean;
  openaiBaseUrl: string;
  openaiModel: string;
  openaiApiKey: string;
  aiTimeoutMs: number;
  aiHardcodedReplyEnabled: boolean;
  aiOfflineReplyText: string;
  weatherLocation: string;
  weatherLocationLabel: string;
  openWeatherApiKey: string;
  openWeatherLocation: string;
  weatherCacheTtlMs: number;
  amapApiKey: string;
  amapCity: string;
  ttsProvider: string;
  ttsBaseUrl: string;
  ttsApiKey: string;
  ttsModel: string;
  workspaceRoot: string;
  apiRoot: string;
};

function toNumber(raw: string | undefined, fallback: number) {
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

function toBoolean(raw: string | undefined, fallback: boolean) {
  if (typeof raw !== "string") {
    return fallback;
  }

  const value = raw.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(value)) {
    return true;
  }
  if (["0", "false", "no", "off"].includes(value)) {
    return false;
  }
  return fallback;
}

export function readConfig(): AppConfig {
  const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const workspaceRoot = path.resolve(apiRoot, "..", "..");

  return {
    port: toNumber(process.env.PORT, 3001),
    neteaseBaseUrl: process.env.NETEASE_API_BASE_URL ?? "http://127.0.0.1:3000",
    neteaseTimeoutMs: toNumber(process.env.NETEASE_API_TIMEOUT_MS, 5000),
    musicUseLocalLibrary: toBoolean(process.env.MUSIC_USE_LOCAL_LIBRARY, true),
    defaultPlaylistUseDailyRecommend: toBoolean(process.env.DEFAULT_PLAYLIST_USE_DAILY_RECOMMEND, true),
    openaiBaseUrl: process.env.OPENAI_BASE_URL ?? "",
    openaiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    openaiApiKey: process.env.OPENAI_API_KEY ?? "",
    aiTimeoutMs: toNumber(process.env.AI_REQUEST_TIMEOUT_MS, 45000),
    aiHardcodedReplyEnabled: toBoolean(process.env.AI_HARDCODED_REPLY_ENABLED, false),
    aiOfflineReplyText: (process.env.AI_OFFLINE_REPLY_TEXT ?? "电台主持人已下线").trim() || "电台主持人已下线",
    weatherLocation: process.env.WEATHER_LOCATION ?? "310000",
    weatherLocationLabel: process.env.WEATHER_LOCATION_LABEL ?? "Shanghai",
    openWeatherApiKey: process.env.WEATHER_OPENWEATHER_API_KEY ?? "",
    openWeatherLocation: process.env.WEATHER_OPENWEATHER_LOCATION ?? "Shanghai,CN",
    weatherCacheTtlMs: toNumber(process.env.WEATHER_CACHE_TTL_MS, 3 * 60 * 60 * 1000),
    amapApiKey: process.env.WEATHER_AMAP_API_KEY ?? "",
    amapCity: process.env.WEATHER_AMAP_CITY ?? "310000",
    ttsProvider: process.env.TTS_PROVIDER ?? "fishaudio",
    ttsBaseUrl: process.env.TTS_BASE_URL ?? "https://api.fish.audio",
    ttsApiKey: process.env.TTS_API_KEY ?? "",
    ttsModel: process.env.TTS_FISHAUDIO_MODEL ?? "s2-pro",
    workspaceRoot,
    apiRoot
  };
}
