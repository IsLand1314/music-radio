import type { AppConfig } from "./config.js";
import type { ClientLocation, WeatherContext } from "./types.js";

function nowIso() {
  return new Date().toISOString();
}

function normalizeLabel(raw: string | undefined): string {
  if (typeof raw !== "string") {
    return "";
  }
  return raw.replace(/\s+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

function parseOpenWeatherCondition(
  payload: unknown
): { condition: string; temperature: number; location?: string } | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const weather = Array.isArray(record.weather) ? record.weather[0] : null;
  const main = typeof record.main === "object" && record.main ? (record.main as Record<string, unknown>) : null;

  if (!weather || !main) {
    return null;
  }

  const condition = String((weather as Record<string, unknown>).description ?? "unknown");
  const temperature = Number(main.temp);

  if (!Number.isFinite(temperature)) {
    return null;
  }

  const name = normalizeLabel(typeof record.name === "string" ? record.name : undefined);
  const sys = typeof record.sys === "object" && record.sys ? (record.sys as Record<string, unknown>) : null;
  const country = normalizeLabel(typeof sys?.country === "string" ? sys.country : undefined);
  const location = [name, country].filter(Boolean).join(", ");

  return {
    condition,
    temperature,
    location: location || undefined
  };
}

function parseAmapCondition(
  payload: unknown
): { condition: string; temperature: number; location?: string } | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const lives = Array.isArray(record.lives) ? record.lives[0] : null;

  if (!lives || typeof lives !== "object") {
    return null;
  }

  const item = lives as Record<string, unknown>;
  const condition = String(item.weather ?? "unknown");
  const temperature = Number(item.temperature);

  if (!Number.isFinite(temperature)) {
    return null;
  }

  const province = normalizeLabel(typeof item.province === "string" ? item.province : undefined);
  const city = normalizeLabel(typeof item.city === "string" ? item.city : undefined);
  const adname = normalizeLabel(typeof item.adname === "string" ? item.adname : undefined);
  const location = [province, city, adname].filter(Boolean).join(" ");

  return {
    condition,
    temperature,
    location: location || undefined
  };
}

async function resolveAmapLocation(
  config: AppConfig,
  location: ClientLocation
): Promise<{ cityCode: string; locationLabel?: string } | null> {
  if (!config.amapApiKey) {
    return null;
  }

  try {
    const search = new URL("https://restapi.amap.com/v3/geocode/regeo");
    search.searchParams.set("key", config.amapApiKey);
    search.searchParams.set("location", `${location.longitude},${location.latitude}`);
    search.searchParams.set("extensions", "base");

    const response = await fetch(search, {
      method: "GET"
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      status?: string;
      regeocode?: {
        formatted_address?: string;
        addressComponent?: {
          adcode?: string;
        };
      };
    };

    if (payload.status !== "1") {
      return null;
    }

    const cityCode = normalizeLabel(payload.regeocode?.addressComponent?.adcode);

    if (!cityCode) {
      return null;
    }

    return {
      cityCode,
      locationLabel: normalizeLabel(payload.regeocode?.formatted_address) || undefined
    };
  } catch {
    return null;
  }
}

export async function fetchWeatherContext(
  config: AppConfig,
  options?: { location?: ClientLocation }
): Promise<WeatherContext> {
  const locationHint = options?.location;
  const fallbackLocation =
    normalizeLabel(locationHint?.label) || normalizeLabel(config.weatherLocationLabel) || config.weatherLocation;
  const fallback: WeatherContext = {
    condition: "clear",
    temperature_c: 24,
    location: fallbackLocation,
    provider: "mock",
    updated_at: nowIso()
  };

  if (config.amapApiKey) {
    try {
      let cityCode = config.amapCity;
      let locationLabel = fallbackLocation;

      if (locationHint) {
        const resolved = await resolveAmapLocation(config, locationHint);
        if (resolved?.cityCode) {
          cityCode = resolved.cityCode;
        }
        if (resolved?.locationLabel) {
          locationLabel = resolved.locationLabel;
        }
      }

      const search = new URL("https://restapi.amap.com/v3/weather/weatherInfo");
      search.searchParams.set("key", config.amapApiKey);
      search.searchParams.set("city", cityCode);
      search.searchParams.set("extensions", "base");

      const response = await fetch(search, {
        method: "GET"
      });

      if (response.ok) {
        const payload = await response.json();
        const parsed = parseAmapCondition(payload);

        if (parsed) {
          return {
            condition: parsed.condition,
            temperature_c: parsed.temperature,
            location: parsed.location || locationLabel,
            provider: "amap",
            updated_at: nowIso()
          };
        }
      }
    } catch {
      // Continue to OpenWeather fallback.
    }
  }

  if (config.openWeatherApiKey) {
    try {
      const search = new URL("https://api.openweathermap.org/data/2.5/weather");
      if (locationHint) {
        search.searchParams.set("lat", String(locationHint.latitude));
        search.searchParams.set("lon", String(locationHint.longitude));
      } else {
        search.searchParams.set("q", config.openWeatherLocation);
      }
      search.searchParams.set("appid", config.openWeatherApiKey);
      search.searchParams.set("units", "metric");
      search.searchParams.set("lang", "zh_cn");

      const response = await fetch(search, {
        method: "GET"
      });

      if (response.ok) {
        const payload = await response.json();
        const parsed = parseOpenWeatherCondition(payload);

        if (parsed) {
          return {
            condition: parsed.condition,
            temperature_c: parsed.temperature,
            location: parsed.location || fallbackLocation,
            provider: "openweather",
            updated_at: nowIso()
          };
        }
      }
    } catch {
      // fallback to mock.
    }
  }

  return fallback;
}
