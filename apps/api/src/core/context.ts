import { fetchScheduleContext } from "./schedule.js";
import { fetchWeatherContext } from "./weather.js";
import type { AppConfig } from "./config.js";
import { loadUserProfile } from "./local-user.js";
import type { ClientLocation, ContextWindow } from "./types.js";

type CacheEntry = {
  value: ContextWindow;
  fetchedAt: number;
  locationKey: string;
};

let cache: CacheEntry | null = null;

function getLocationKey(location?: ClientLocation) {
  if (!location) {
    return "default";
  }
  return `${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`;
}

export async function buildContextWindow(
  config: AppConfig,
  options?: { forceRefresh?: boolean; location?: ClientLocation }
) {
  const locationKey = getLocationKey(options?.location);

  if (
    !options?.forceRefresh &&
    cache &&
    cache.locationKey === locationKey &&
    Date.now() - cache.fetchedAt < config.weatherCacheTtlMs
  ) {
    return cache.value;
  }

  const [weather, schedule] = await Promise.all([
    fetchWeatherContext(config, {
      location: options?.location
    }),
    fetchScheduleContext()
  ]);

  const context: ContextWindow = {
    timestamp: new Date().toISOString(),
    user: loadUserProfile(config.apiRoot),
    weather,
    schedule
  };

  cache = {
    value: context,
    fetchedAt: Date.now(),
    locationKey
  };

  return context;
}
