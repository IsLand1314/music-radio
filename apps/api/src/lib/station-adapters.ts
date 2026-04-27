import "./env.js";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type {
  AdapterStatus,
  ClientLocationContext,
  ScheduleContext,
  StationContextRequest,
  WeatherContext,
  WeatherDebugResponse,
  WeatherProviderAttempt
} from "@music-radio/domain";

import { clientLocationContextSchema, weatherDebugResponseSchema } from "@music-radio/domain";

import { getJournalFilePath, readJournalStore } from "./personal-journal.js";
import { getRuntimeLogFilePath, logError, logInfo, logWarn } from "./runtime-log.js";
import { getTtsAdapterStatus } from "./tts-adapter.js";

type AdapterMode = "disabled" | "mock" | "configured";
type FetchLike = typeof fetch;
type WeatherProviderName = "direct_url" | "amap" | "openweather";
type WeatherRequestContext = Pick<StationContextRequest, "latitude" | "longitude" | "timezone">;
type ScheduleRequestContext = Pick<StationContextRequest, "timezone">;

type ParsedWeatherPayload = {
  condition: string;
  temperature_c: number;
  location: string;
  providerLabel: string;
};

type WeatherProviderDescriptor = {
  name: WeatherProviderName;
  label: string;
  request: (fetchImpl: FetchLike, requestContext: WeatherRequestContext) => Promise<ParsedWeatherPayload>;
};
type PersistedWeatherCache = {
  version: 1;
  updated_at: string;
  ttl_ms: number;
  request_key: string;
  weather: WeatherContext;
  attempts: WeatherProviderAttempt[];
  request_context: ClientLocationContext;
};

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const weatherRuntimeDir = path.resolve(moduleDir, "..", "..", "runtime");
const weatherCacheFilePath = path.join(weatherRuntimeDir, "weather-cache.json");

type WeatherFetchResult = ParsedWeatherPayload & {
  attempts: WeatherProviderAttempt[];
  requestContext: ClientLocationContext;
};

function normalizeMode(value: string | undefined): AdapterMode {
  const normalized = value?.trim().toLowerCase();

  if (normalized === "configured" || normalized === "disabled" || normalized === "mock") {
    return normalized;
  }

  return "mock";
}

function buildMockWeather(now = new Date()) {
  const hour = now.getHours();

  if (hour < 9) {
    return { condition: "清晨微凉", temperature: 18 };
  }

  if (hour < 18) {
    return { condition: "白天多云", temperature: 24 };
  }

  return { condition: "夜晚安静", temperature: 20 };
}

function getWeatherCacheTtlMs() {
  const configured = Number(process.env.WEATHER_CACHE_TTL_MS ?? 1000 * 60 * 60 * 3);

  if (!Number.isFinite(configured) || configured <= 0) {
    return 1000 * 60 * 60 * 3;
  }

  return Math.floor(configured);
}

function buildWeatherRequestFingerprint() {
  return JSON.stringify({
    mode: normalizeMode(process.env.WEATHER_ADAPTER_MODE),
    direct_url: process.env.WEATHER_API_URL?.trim() ?? "",
    provider_order: process.env.WEATHER_PROVIDER_ORDER?.trim() ?? "",
    amap_city: process.env.WEATHER_AMAP_CITY?.trim() ?? process.env.WEATHER_LOCATION?.trim() ?? "",
    openweather_location:
      process.env.WEATHER_OPENWEATHER_LOCATION?.trim() ?? process.env.WEATHER_LOCATION?.trim() ?? "",
    openweather_lat:
      process.env.WEATHER_OPENWEATHER_LAT?.trim() ?? process.env.WEATHER_LAT?.trim() ?? "",
    openweather_lon:
      process.env.WEATHER_OPENWEATHER_LON?.trim() ?? process.env.WEATHER_LON?.trim() ?? "",
    timezone_hint: process.env.WEATHER_TIMEZONE?.trim() ?? ""
  });
}

function buildWeatherRequestKey(requestContext?: WeatherRequestContext | ClientLocationContext) {
  const latitude =
    typeof requestContext?.latitude === "number" && Number.isFinite(requestContext.latitude)
      ? Number(requestContext.latitude.toFixed(6))
      : null;
  const longitude =
    typeof requestContext?.longitude === "number" && Number.isFinite(requestContext.longitude)
      ? Number(requestContext.longitude.toFixed(6))
      : null;

  return JSON.stringify({
    latitude,
    longitude,
    timezone: requestContext?.timezone ?? "",
    fingerprint: buildWeatherRequestFingerprint()
  });
}

function readWeatherCache(): PersistedWeatherCache | null {
  try {
    const raw = readFileSync(weatherCacheFilePath, "utf8");

    if (!raw.trim()) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<PersistedWeatherCache>;

    if (
      parsed.version !== 1 ||
      typeof parsed.updated_at !== "string" ||
      typeof parsed.request_key !== "string" ||
      !parsed.request_context ||
      !parsed.weather ||
      !Array.isArray(parsed.attempts)
    ) {
      return null;
    }

    return {
      version: 1,
      updated_at: parsed.updated_at,
      ttl_ms: typeof parsed.ttl_ms === "number" && Number.isFinite(parsed.ttl_ms) ? parsed.ttl_ms : getWeatherCacheTtlMs(),
      request_key: parsed.request_key,
      request_context: clientLocationContextSchema.parse(parsed.request_context),
      weather: parsed.weather as WeatherContext,
      attempts: parsed.attempts as WeatherProviderAttempt[]
    };
  } catch {
    return null;
  }
}

function writeWeatherCache(input: PersistedWeatherCache) {
  mkdirSync(weatherRuntimeDir, {
    recursive: true
  });
  writeFileSync(weatherCacheFilePath, JSON.stringify(input, null, 2), "utf8");
}

function isWeatherCacheFresh(cache: PersistedWeatherCache, ttlMs: number) {
  const updatedAt = Date.parse(cache.updated_at);

  if (!Number.isFinite(updatedAt)) {
    return false;
  }

  return Date.now() - updatedAt <= ttlMs;
}

function resolveWeatherRequestContextWithCache(
  requestContext?: WeatherRequestContext
): {
  requestContext: WeatherRequestContext;
  cache: PersistedWeatherCache | null;
} {
  const cache = readWeatherCache();

  if (hasCoordinates(requestContext) || requestContext?.timezone) {
    if (
      requestContext?.timezone &&
      cache?.request_context?.timezone &&
      requestContext.timezone !== cache.request_context.timezone &&
      !hasCoordinates(requestContext)
    ) {
      return {
        requestContext: {
          timezone: requestContext.timezone
        },
        cache
      };
    }

    return {
      requestContext: requestContext ?? {},
      cache
    };
  }

  if (!cache) {
    return {
      requestContext: requestContext ?? {},
      cache: null
    };
  }

  return {
    requestContext: {
      latitude: cache.request_context.latitude,
      longitude: cache.request_context.longitude,
      timezone: cache.request_context.timezone
    },
    cache
  };
}

function hasCoordinates(requestContext?: WeatherRequestContext) {
  return (
    typeof requestContext?.latitude === "number" &&
    Number.isFinite(requestContext.latitude) &&
    typeof requestContext?.longitude === "number" &&
    Number.isFinite(requestContext.longitude)
  );
}

function buildClientLocationContext(
  requestContext?: WeatherRequestContext,
  overrides?: Partial<ClientLocationContext>
): ClientLocationContext {
  const source = hasCoordinates(requestContext)
    ? "browser_geolocation"
    : requestContext?.timezone
      ? "timezone_only"
      : "env_fallback";

  return clientLocationContextSchema.parse({
    source,
    latitude: requestContext?.latitude,
    longitude: requestContext?.longitude,
    timezone: requestContext?.timezone,
    ...overrides
  });
}

function buildMockWeatherContext(
  mode: AdapterMode,
  note: string,
  requestContext?: WeatherRequestContext
): WeatherContext {
  const mock = buildMockWeather();
  const requestedLocation = buildClientLocationContext(requestContext);

  return {
    mode,
    condition: process.env.WEATHER_CONDITION?.trim() || mock.condition,
    temperature_c: Number(process.env.WEATHER_TEMPERATURE_C ?? mock.temperature),
    location:
      process.env.WEATHER_LOCATION_LABEL?.trim() ||
      process.env.WEATHER_LOCATION?.trim() ||
      requestedLocation.label ||
      "本地默认城市",
    provider: mode === "mock" ? "mock" : undefined,
    note
  };
}

function parseCustomWeatherPayload(payload: unknown): ParsedWeatherPayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate = payload as Record<string, unknown>;
  const condition = typeof candidate.condition === "string" ? candidate.condition : null;
  const location = typeof candidate.location === "string" ? candidate.location : null;
  const providerLabel = typeof candidate.provider === "string" ? candidate.provider : "custom_url";
  const rawTemperature = candidate.temperature_c;
  const temperature =
    typeof rawTemperature === "number"
      ? rawTemperature
      : typeof rawTemperature === "string"
        ? Number(rawTemperature)
        : Number.NaN;

  if (!condition || !location || Number.isNaN(temperature)) {
    return null;
  }

  return {
    condition,
    temperature_c: temperature,
    location,
    providerLabel
  };
}

function parseWttrPayload(payload: unknown): ParsedWeatherPayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate = payload as {
    current_condition?: Array<{
      temp_C?: string;
      weatherDesc?: Array<{ value?: string }>;
    }>;
    nearest_area?: Array<{
      areaName?: Array<{ value?: string }>;
    }>;
  };

  const current = candidate.current_condition?.[0];
  const area = candidate.nearest_area?.[0];
  const condition = current?.weatherDesc?.[0]?.value;
  const temperature = Number(current?.temp_C);
  const location = area?.areaName?.[0]?.value;

  if (!condition || Number.isNaN(temperature) || !location) {
    return null;
  }

  return {
    condition,
    temperature_c: temperature,
    location,
    providerLabel: "wttr.in"
  };
}

function parseAmapPayload(payload: unknown): ParsedWeatherPayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate = payload as {
    status?: string;
    info?: string;
    infocode?: string;
    lives?: Array<{
      province?: string;
      city?: string;
      weather?: string;
      temperature?: string;
      temperature_float?: string;
    }>;
  };

  if (candidate.status === "0") {
    throw new Error(`amap ${candidate.info ?? "request failed"} (${candidate.infocode ?? "unknown"})`);
  }

  const live = candidate.lives?.[0];
  const condition = live?.weather;
  const temperature = Number(live?.temperature_float ?? live?.temperature);
  const location = [live?.province, live?.city]
    .filter((item): item is string => Boolean(item))
    .filter((item, index, all) => all.indexOf(item) === index)
    .join(" ");

  if (!condition || Number.isNaN(temperature) || !location) {
    return null;
  }

  return {
    condition,
    temperature_c: temperature,
    location,
    providerLabel: "amap"
  };
}

function parseOpenWeatherPayload(payload: unknown): ParsedWeatherPayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const candidate = payload as {
    cod?: number | string;
    message?: string;
    name?: string;
    sys?: { country?: string };
    main?: { temp?: number };
    weather?: Array<{ description?: string }>;
  };

  if (candidate.cod && String(candidate.cod) !== "200") {
    throw new Error(`openweather ${candidate.message ?? "request failed"} (${candidate.cod})`);
  }

  const condition = candidate.weather?.[0]?.description;
  const temperature = candidate.main?.temp;
  const location = [candidate.name, candidate.sys?.country].filter(Boolean).join(", ");

  if (!condition || typeof temperature !== "number" || !location) {
    return null;
  }

  return {
    condition,
    temperature_c: temperature,
    location,
    providerLabel: "openweather"
  };
}

function parseWeatherPayload(payload: unknown): ParsedWeatherPayload {
  const parsed =
    parseCustomWeatherPayload(payload) ??
    parseWttrPayload(payload) ??
    parseAmapPayload(payload) ??
    parseOpenWeatherPayload(payload);

  if (!parsed) {
    throw new Error("weather payload shape is unsupported");
  }

  return parsed;
}

async function fetchJson(
  fetchImpl: FetchLike,
  input: string | URL,
  init?: RequestInit
): Promise<unknown> {
  const timeoutMs = Number(process.env.WEATHER_TIMEOUT_MS ?? 4000);
  const response = await fetchImpl(input, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return (await response.json()) as unknown;
}

function parseProviderOrder(): Array<Extract<WeatherProviderName, "amap" | "openweather">> {
  const configured = (process.env.WEATHER_PROVIDER_ORDER ?? "amap,openweather")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const providers = configured.filter(
    (item): item is Extract<WeatherProviderName, "amap" | "openweather"> =>
      item === "amap" || item === "openweather"
  );

  return providers.length > 0 ? providers : ["amap", "openweather"];
}

function buildDirectUrlProvider(): WeatherProviderDescriptor | null {
  const directUrl = process.env.WEATHER_API_URL?.trim();

  if (!directUrl) {
    return null;
  }

  return {
    name: "direct_url",
    label: process.env.WEATHER_API_URL_LABEL?.trim() || "custom_url",
    async request(fetchImpl, requestContext) {
      const url = new URL(directUrl);

      if (hasCoordinates(requestContext)) {
        url.searchParams.set("lat", String(requestContext.latitude));
        url.searchParams.set("lon", String(requestContext.longitude));
      }

      if (requestContext.timezone) {
        url.searchParams.set("timezone", requestContext.timezone);
      }

      const parsed = parseWeatherPayload(await fetchJson(fetchImpl, url));

      return {
        ...parsed,
        providerLabel:
          parsed.providerLabel === "custom_url"
            ? process.env.WEATHER_API_URL_LABEL?.trim() || "custom_url"
            : parsed.providerLabel
      };
    }
  };
}

function buildAmapLocationLabel(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") {
    return undefined;
  }

  const candidate = payload as {
    regeocode?: {
      formatted_address?: string;
      addressComponent?: {
        province?: string;
        city?: string | string[];
        district?: string;
      };
    };
  };

  const component = candidate.regeocode?.addressComponent;
  const city =
    typeof component?.city === "string"
      ? component.city
      : Array.isArray(component?.city)
        ? component?.city[0]
        : undefined;

  return (
    candidate.regeocode?.formatted_address ||
    [component?.province, city, component?.district]
      .filter((item): item is string => Boolean(item))
      .filter((item, index, all) => all.indexOf(item) === index)
      .join(" ")
  );
}

async function resolveAmapCityCode(
  fetchImpl: FetchLike,
  requestContext: WeatherRequestContext,
  apiKey: string
): Promise<{ cityCode: string; locationLabel?: string } | null> {
  if (!hasCoordinates(requestContext)) {
    return null;
  }

  const baseUrl = (
    process.env.WEATHER_AMAP_GEOCODE_BASE_URL ?? "https://restapi.amap.com/v3/geocode/regeo"
  ).trim();
  const url = new URL(baseUrl);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("location", `${requestContext.longitude},${requestContext.latitude}`);
  url.searchParams.set("extensions", "base");
  url.searchParams.set("output", "JSON");

  const payload = (await fetchJson(fetchImpl, url)) as {
    status?: string;
    info?: string;
    infocode?: string;
    regeocode?: {
      addressComponent?: {
        adcode?: string;
      };
    };
  };

  if (payload.status === "0") {
    throw new Error(`amap regeo ${payload.info ?? "request failed"} (${payload.infocode ?? "unknown"})`);
  }

  const cityCode = payload.regeocode?.addressComponent?.adcode?.trim();

  if (!cityCode) {
    throw new Error("amap regeo missing adcode");
  }

  return {
    cityCode,
    locationLabel: buildAmapLocationLabel(payload)
  };
}

function buildAmapProvider(): WeatherProviderDescriptor | null {
  const apiKey = process.env.WEATHER_AMAP_API_KEY?.trim();
  const fallbackCity = process.env.WEATHER_AMAP_CITY?.trim() || process.env.WEATHER_LOCATION?.trim();

  if (!apiKey) {
    return null;
  }

  const baseUrl = (
    process.env.WEATHER_AMAP_BASE_URL ?? "https://restapi.amap.com/v3/weather/weatherInfo"
  ).trim();
  const extensions = process.env.WEATHER_AMAP_EXTENSIONS?.trim() || "base";

  return {
    name: "amap",
    label: "amap",
    async request(fetchImpl, requestContext) {
      const resolvedLocation = await resolveAmapCityCode(fetchImpl, requestContext, apiKey).catch((error) => {
        if (fallbackCity) {
          logWarn("Amap reverse geocode failed; falling back to configured city code.", {
            detail: error instanceof Error ? error.message : String(error)
          });
          return null;
        }

        throw error;
      });

      const cityCode = resolvedLocation?.cityCode || fallbackCity;

      if (!cityCode) {
        throw new Error("amap city code is unavailable");
      }

      const url = new URL(baseUrl);
      url.searchParams.set("key", apiKey);
      url.searchParams.set("city", cityCode);
      url.searchParams.set("extensions", extensions);
      url.searchParams.set("output", "JSON");

      const parsed = parseAmapPayload(await fetchJson(fetchImpl, url)) ?? (() => {
        throw new Error("amap payload shape is unsupported");
      })();

      return {
        ...parsed,
        location: resolvedLocation?.locationLabel || parsed.location
      };
    }
  };
}

function buildOpenWeatherProvider(): WeatherProviderDescriptor | null {
  const apiKey =
    process.env.WEATHER_OPENWEATHER_API_KEY?.trim() || process.env.WEATHER_API_KEY?.trim();
  const fallbackLocation =
    process.env.WEATHER_OPENWEATHER_LOCATION?.trim() || process.env.WEATHER_LOCATION?.trim();
  const fallbackLatitude = process.env.WEATHER_OPENWEATHER_LAT?.trim() || process.env.WEATHER_LAT?.trim();
  const fallbackLongitude = process.env.WEATHER_OPENWEATHER_LON?.trim() || process.env.WEATHER_LON?.trim();

  if (!apiKey) {
    return null;
  }

  const baseUrl = (
    process.env.WEATHER_OPENWEATHER_BASE_URL ??
    process.env.WEATHER_BASE_URL ??
    "https://api.openweathermap.org/data/2.5/weather"
  ).trim();
  const units =
    process.env.WEATHER_OPENWEATHER_UNITS?.trim() ||
    process.env.WEATHER_UNITS?.trim() ||
    "metric";
  const lang =
    process.env.WEATHER_OPENWEATHER_LANG?.trim() ||
    process.env.WEATHER_LANG?.trim() ||
    "zh_cn";

  return {
    name: "openweather",
    label: "openweather",
    async request(fetchImpl, requestContext) {
      const url = new URL(baseUrl);
      url.searchParams.set("appid", apiKey);
      url.searchParams.set("units", units);
      url.searchParams.set("lang", lang);

      if (hasCoordinates(requestContext)) {
        url.searchParams.set("lat", String(requestContext.latitude));
        url.searchParams.set("lon", String(requestContext.longitude));
      } else if (fallbackLatitude && fallbackLongitude) {
        url.searchParams.set("lat", fallbackLatitude);
        url.searchParams.set("lon", fallbackLongitude);
      } else if (fallbackLocation) {
        url.searchParams.set("q", fallbackLocation);
      }

      return parseOpenWeatherPayload(await fetchJson(fetchImpl, url)) ?? (() => {
        throw new Error("openweather payload shape is unsupported");
      })();
    }
  };
}

function getWeatherProviders(): WeatherProviderDescriptor[] {
  const providers: WeatherProviderDescriptor[] = [];
  const directUrlProvider = buildDirectUrlProvider();

  if (directUrlProvider) {
    providers.push(directUrlProvider);
  }

  for (const providerName of parseProviderOrder()) {
    const provider = providerName === "amap" ? buildAmapProvider() : buildOpenWeatherProvider();

    if (provider) {
      providers.push(provider);
    }
  }

  const deduped = new Map<WeatherProviderName, WeatherProviderDescriptor>();

  for (const provider of providers) {
    if (!deduped.has(provider.name)) {
      deduped.set(provider.name, provider);
    }
  }

  return [...deduped.values()];
}

async function fetchWeatherWithFallback(
  fetchImpl: FetchLike,
  requestContext: WeatherRequestContext
): Promise<WeatherFetchResult> {
  const providers = getWeatherProviders();

  if (providers.length === 0) {
    throw new Error(
      "没有可用的天气 provider。请配置 WEATHER_API_URL，或配置 WEATHER_AMAP_API_KEY + WEATHER_AMAP_CITY，或配置 WEATHER_OPENWEATHER_API_KEY。"
    );
  }

  const attempts: WeatherProviderAttempt[] = [];

  if (!hasCoordinates(requestContext)) {
    logInfo("Weather request did not include browser geolocation; using configured fallback location.", {
      timezone: requestContext.timezone
    });
  }

  for (const provider of providers) {
    try {
      const payload = await provider.request(fetchImpl, requestContext);
      attempts.push({
        provider: provider.label,
        ok: true
      });

      const resolvedRequestContext = buildClientLocationContext(requestContext, {
        label: payload.location,
        note: hasCoordinates(requestContext)
          ? "当前天气已按浏览器定位坐标实时获取。"
          : requestContext.timezone
            ? "未获得浏览器坐标，当前先按默认城市兜底，同时保留浏览器时区。"
            : "未获得浏览器位置与时区，当前按默认城市兜底。"
      });

      if (attempts.length > 1) {
        logWarn("Weather provider fallback succeeded after previous failures.", {
          provider: payload.providerLabel,
          attempts,
          requestContext: resolvedRequestContext
        });
      } else {
        logInfo("Weather provider request succeeded.", {
          provider: payload.providerLabel,
          attempts,
          requestContext: resolvedRequestContext
        });
      }

      return {
        ...payload,
        attempts,
        requestContext: resolvedRequestContext
      };
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unknown error";
      const attempt: WeatherProviderAttempt = {
        provider: provider.label,
        ok: false,
        detail
      };
      attempts.push(attempt);
      logWarn("Weather provider request failed and will fall back.", {
        provider: provider.label,
        detail
      });
    }
  }

  throw new Error(
    attempts.map((item) => `${item.provider}: ${item.detail ?? "unknown error"}`).join(" | ")
  );
}

function buildWeatherSuccessNote(result: WeatherFetchResult): string {
  const failed = result.attempts.filter((item) => !item.ok);
  const locationHint =
    result.requestContext.source === "browser_geolocation"
      ? "天气位置来自浏览器定位。"
      : "当前未拿到浏览器坐标，天气位置先按默认城市兜底。";

  if (failed.length === 0) {
    return `天气 adapter 已接入真实天气服务，当前提供方：${result.providerLabel}。${locationHint}`;
  }

  return `天气 adapter 已接入真实天气服务，当前提供方：${result.providerLabel}。${locationHint}前序 provider 已自动降级切换：${failed
    .map((item) => `${item.provider}(${item.detail})`)
    .join("；")}。`;
}

function buildWeatherContextFromResult(mode: AdapterMode, result: WeatherFetchResult): WeatherContext {
  return {
    mode,
    condition: result.condition,
    temperature_c: result.temperature_c,
    location: result.location,
    provider: result.providerLabel,
    note: buildWeatherSuccessNote(result)
  };
}

function buildWeatherContextFromCache(cache: PersistedWeatherCache, fresh: boolean): WeatherContext {
  const cacheNote = fresh
    ? "天气命中后端缓存（3 小时内），未重复请求外部 provider。"
    : "天气使用后端最近一次缓存记录（已超出 3 小时窗口）。";

  return {
    ...cache.weather,
    note: `${cache.weather.note ?? ""}${cache.weather.note ? " " : ""}${cacheNote}`.trim()
  };
}

function formatDatePart(now: Date, timezone?: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone
  }).format(now);
}

function formatTimePart(now: Date, timezone?: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone
  }).format(now);
}

function formatScheduleEntryLabel(entry: {
  title: string;
  start_time?: string;
  end_time?: string;
  content: string;
}) {
  const timeRange =
    entry.start_time && entry.end_time
      ? `${entry.start_time}-${entry.end_time}`
      : entry.start_time
        ? entry.start_time
        : "全天";

  return `${timeRange} ${entry.title}${entry.content ? `（${entry.content}）` : ""}`.trim();
}

function buildJournalBackedScheduleContext(
  mode: AdapterMode,
  requestContext?: ScheduleRequestContext
): ScheduleContext {
  const journal = readJournalStore();
  const journalFilePath = getJournalFilePath();
  const now = new Date();
  const currentDate = formatDatePart(now, requestContext?.timezone);
  const currentTime = formatTimePart(now, requestContext?.timezone);
  const todayEntries = journal.entries
    .filter((entry) => entry.kind === "schedule" && entry.date === currentDate)
    .sort((left, right) => {
      if ((left.start_time ?? "") !== (right.start_time ?? "")) {
        return (left.start_time ?? "").localeCompare(right.start_time ?? "");
      }

      return left.updated_at.localeCompare(right.updated_at);
    });
  const nextEntry =
    todayEntries.find((entry) => (entry.start_time ?? "23:59") >= currentTime) ?? todayEntries[0];

  if (todayEntries.length === 0) {
    return {
      mode,
      summary: "今天还没有写入个人日程。",
      note: "schedule adapter 已切到本地日志文件模式，但今天暂时还没有前端写入的日程项。",
      log_file: journalFilePath,
      entry_count: 0
    };
  }

  return {
    mode,
    summary: `今天共有 ${todayEntries.length} 个安排：${todayEntries
      .slice(0, 3)
      .map(formatScheduleEntryLabel)
      .join(" | ")}`,
    next_event: nextEntry ? formatScheduleEntryLabel(nextEntry) : undefined,
    note: "schedule adapter 正在读取前端写入的本地日志文件。",
    log_file: journalFilePath,
    entry_count: todayEntries.length
  };
}

export async function getWeatherDebugInfo(options?: {
  fetchImpl?: FetchLike;
  requestContext?: WeatherRequestContext;
  forceRefresh?: boolean;
}): Promise<WeatherDebugResponse> {
  const mode = normalizeMode(process.env.WEATHER_ADAPTER_MODE);
  const requestContext = options?.requestContext;
  const usePersistentCache = !options?.fetchImpl;
  const cacheTtlMs = getWeatherCacheTtlMs();

  if (mode === "disabled") {
    return weatherDebugResponseSchema.parse({
      generated_at: new Date().toISOString(),
      weather: {
        mode,
        condition: "未接入天气",
        temperature_c: 0,
        location: "localhost",
        note: "天气 adapter 已关闭，电台将仅基于心情与本地歌单编排。"
      },
      attempts: [],
      request_context: buildClientLocationContext(requestContext, {
        note: "天气 adapter 已关闭。"
      }),
      log_file: getRuntimeLogFilePath()
    });
  }

  if (mode === "mock") {
    const resolvedContext = buildClientLocationContext(requestContext);

    return weatherDebugResponseSchema.parse({
      generated_at: new Date().toISOString(),
      weather: buildMockWeatherContext(mode, "当前使用 mock 天气上下文。", requestContext),
      attempts: [],
      request_context: {
        ...resolvedContext,
        note: "当前没有调用真实天气 provider。"
      },
      log_file: getRuntimeLogFilePath()
    });
  }
  const resolved = usePersistentCache
    ? resolveWeatherRequestContextWithCache(requestContext)
    : { requestContext: requestContext ?? {}, cache: null };
  const effectiveRequestContext = resolved.requestContext;
  const cached = resolved.cache;
  const requestKey = buildWeatherRequestKey(effectiveRequestContext);
  const cachedMatchesRequest = cached?.request_key === requestKey;
  const freshCache = cachedMatchesRequest && cached ? isWeatherCacheFresh(cached, cacheTtlMs) : false;

  if (usePersistentCache && !options?.forceRefresh && cachedMatchesRequest && cached && freshCache) {
    return weatherDebugResponseSchema.parse({
      generated_at: new Date().toISOString(),
      weather: buildWeatherContextFromCache(cached, true),
      attempts: cached.attempts,
      request_context: {
        ...cached.request_context,
        note: "天气命中后端缓存；下次自动刷新窗口为 3 小时。"
      },
      log_file: getRuntimeLogFilePath()
    });
  }

  try {
    const result = await fetchWeatherWithFallback(options?.fetchImpl ?? fetch, effectiveRequestContext);
    const weather = buildWeatherContextFromResult(mode, result);

    if (usePersistentCache) {
      writeWeatherCache({
        version: 1,
        updated_at: new Date().toISOString(),
        ttl_ms: cacheTtlMs,
        request_key: requestKey,
        weather,
        attempts: result.attempts,
        request_context: result.requestContext
      });
    }

    return weatherDebugResponseSchema.parse({
      generated_at: new Date().toISOString(),
      weather,
      attempts: result.attempts,
      request_context: result.requestContext,
      log_file: getRuntimeLogFilePath()
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown error";

    if (usePersistentCache && cachedMatchesRequest && cached) {
      logWarn("Weather refresh failed; serving cached weather snapshot.", {
        detail,
        requestContext: cached.request_context
      });

      return weatherDebugResponseSchema.parse({
        generated_at: new Date().toISOString(),
        weather: buildWeatherContextFromCache(cached, false),
        attempts: [
          ...cached.attempts,
          {
            provider: "refresh",
            ok: false,
            detail
          }
        ],
        request_context: {
          ...cached.request_context,
          note: "天气刷新失败，已回退到后端缓存记录。"
        },
        log_file: getRuntimeLogFilePath()
      });
    }

    const resolvedRequestContext = buildClientLocationContext(effectiveRequestContext, {
      note: "真实天气 provider 全部失败，当前已降级回 mock。"
    });
    logError("All weather providers failed; adapter downgraded to mock.", {
      detail,
      requestContext: resolvedRequestContext
    });
    return weatherDebugResponseSchema.parse({
      generated_at: new Date().toISOString(),
      weather: buildMockWeatherContext(
        mode,
        `天气 adapter 已配置真实服务，但本次请求全部失败，已降级为 mock 天气。原因：${detail}`,
        requestContext
      ),
      attempts: [
        {
          provider: "fallback",
          ok: false,
          detail
        }
      ],
      request_context: resolvedRequestContext,
      log_file: getRuntimeLogFilePath()
    });
  }
}

export async function getWeatherContext(options?: {
  fetchImpl?: FetchLike;
  requestContext?: WeatherRequestContext;
  forceRefresh?: boolean;
}): Promise<WeatherContext> {
  const debug = await getWeatherDebugInfo(options);
  return debug.weather;
}

export async function getScheduleContext(options?: {
  requestContext?: ScheduleRequestContext;
}): Promise<ScheduleContext> {
  const mode = normalizeMode(process.env.SCHEDULE_ADAPTER_MODE);

  if (mode === "disabled") {
    return {
      mode,
      summary: "未接入日程",
      note: "日程 adapter 已关闭，电台不会读取今天的事件安排。"
    };
  }

  if (mode === "configured") {
    return buildJournalBackedScheduleContext(mode, options?.requestContext);
  }

  const nextEvent = process.env.SCHEDULE_NEXT_EVENT?.trim() || "10:00 深度工作";

  return {
    mode,
    summary: process.env.SCHEDULE_SUMMARY?.trim() || "今天以工作与晚间收束为主",
    next_event: nextEvent,
    note: "当前使用 mock 日程上下文。"
  };
}

export function getDeviceAdapterStatus(): AdapterStatus {
  const mode = normalizeMode(process.env.DEVICE_ADAPTER_MODE);

  return {
    adapter: "device",
    mode,
    available: mode !== "disabled",
    note:
      mode === "configured"
        ? "设备输出 adapter 已配置，可继续接入音箱或局域网播放设备。"
        : mode === "disabled"
          ? "设备输出 adapter 已关闭，当前仅走本地播放器。"
          : "当前保留设备输出 adapter 骨架，使用 mock 状态。"
  };
}

export async function getStationAdapterBundle(options?: {
  fetchImpl?: FetchLike;
  requestContext?: WeatherRequestContext;
}) {
  const weather = await getWeatherContext({
    fetchImpl: options?.fetchImpl,
    requestContext: options?.requestContext
  });
  const schedule = await getScheduleContext({
    requestContext: {
      timezone: options?.requestContext?.timezone
    }
  });

  const adapters: AdapterStatus[] = [
    {
      adapter: "weather",
      mode: weather.mode,
      available: weather.mode !== "disabled",
      note: weather.note ?? "天气 adapter 状态未知。"
    },
    {
      adapter: "schedule",
      mode: schedule.mode,
      available: schedule.mode !== "disabled",
      note: schedule.note ?? "日程 adapter 状态未知。"
    },
    getTtsAdapterStatus(),
    getDeviceAdapterStatus()
  ];

  return {
    weather,
    schedule,
    adapters
  };
}
