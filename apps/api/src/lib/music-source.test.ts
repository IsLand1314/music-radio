import assert from "node:assert/strict";

import { resolveMoodProfile, type MusicSearchResult } from "@music-radio/domain";

import { loadCatalog } from "../data/catalog.js";
import { runRecommendationEngine } from "./ai-recommender.js";
import { buildStationRuntime } from "./host-runtime.js";
import { __musicSourceTestUtils, searchMusicSources } from "./music-source.js";
import { requestOpenAiChatCompletion } from "./openai-compatible.js";
import { getWeatherContext, getWeatherDebugInfo } from "./station-adapters.js";
import { buildStationPlan } from "./station-planner.js";
import { synthesizeHostSpeech } from "./tts-adapter.js";

const { compareMusicSearchResults, computeRankedMatchScore, computeTitleArtistSignals } =
  __musicSourceTestUtils;

function run(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

async function runAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

function withEnv<T>(patch: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const previous = new Map<string, string | undefined>();

  for (const [key, value] of Object.entries(patch)) {
    previous.set(key, process.env[key]);

    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  return fn().finally(() => {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });
}

run("exact artist match outranks composite artist names", () => {
  const queryParts = ["sunnyday", "jaychou"];

  const exact = computeRankedMatchScore({
    title: "Sunny Day",
    artist: "Jay Chou",
    queryParts,
    candidate: {
      title: "Sunny Day",
      artist: "Jay Chou",
      album: "Album A"
    },
    baseScore: 80
  });

  const composite = computeRankedMatchScore({
    title: "Sunny Day",
    artist: "Jay Chou",
    queryParts,
    candidate: {
      title: "Sunny Day",
      artist: "Jay Chou / Cover Singer",
      album: "Covers"
    },
    baseScore: 80
  });

  assert.ok(exact.matchScore > composite.matchScore);
  assert.equal(exact.signals.artistExact, true);
  assert.equal(composite.signals.artistHasExtraTokens, true);
});

run("title mismatch is exposed as a reject signal", () => {
  const signals = computeTitleArtistSignals(
    {
      title: "Sunny Day",
      artist: "Jay Chou"
    },
    {
      title: "Rice Aroma",
      artist: "Jay Chou"
    }
  );

  assert.equal(signals.titlePartial, false);
  assert.equal(signals.artistExact, true);
});

run("popularity wins when match score is tied", () => {
  const left: MusicSearchResult = {
    source: "netease",
    resolution_status: "live_search",
    track_id: "1",
    title: "Sunny Day",
    artist: "Jay Chou",
    match_score: 220,
    popularity_score: 999
  };

  const right: MusicSearchResult = {
    source: "netease",
    resolution_status: "live_search",
    track_id: "2",
    title: "Sunny Day",
    artist: "Jay Chou",
    match_score: 220,
    popularity_score: 100
  };

  assert.ok(compareMusicSearchResults(left, right) < 0);
  assert.ok(compareMusicSearchResults(right, left) > 0);
});

run("local exact original file should outrank weaker seed-style candidates", () => {
  const queryParts = ["ricearoma", "jaychou"];

  const localExact = computeRankedMatchScore({
    title: "Rice Aroma",
    artist: "Jay Chou",
    queryParts,
    candidate: {
      title: "Rice Aroma",
      artist: "Jay Chou",
      album: "Local File"
    },
    baseScore: 250
  });

  const playlistSeed = computeRankedMatchScore({
    title: "Rice Aroma",
    artist: "Jay Chou",
    queryParts,
    candidate: {
      title: "Rice Aroma",
      artist: "Jay Chou",
      album: "Seed Album"
    },
    baseScore: 95
  });

  assert.ok(localExact.matchScore > playlistSeed.matchScore);
});

run("catalog includes locally indexed songs beyond the original sample seeds", () => {
  const catalog = loadCatalog();

  assert.ok(catalog.some((item) => item.title === "夏夜最后的烟火" && item.artist === "颜人中"));
  assert.ok(catalog.some((item) => item.title === "好想爱这个世界啊" && item.artist === "华晨宇"));
});

await runAsync("music search stops at local hits before external fallback", async () => {
  await withEnv(
    {
      EXTERNAL_MUSIC_MODE: "api_enhanced_search"
    },
    async () => {
      const previousFetch = globalThis.fetch;
      let fetchCalls = 0;
      globalThis.fetch = (async () => {
        fetchCalls += 1;
        throw new Error("provider unavailable");
      }) as typeof fetch;

      try {
        const result = await searchMusicSources({
          title: "晴天",
          artist: "周杰伦",
          query: "晴天 周杰伦"
        });

        assert.ok(result.results.length > 0);
        assert.ok(result.results.every((item) => item.source === "local"));
        assert.deepEqual(result.attempted_sources, ["local"]);
        assert.equal(fetchCalls, 0);
      } finally {
        globalThis.fetch = previousFetch;
      }
    }
  );
});

await runAsync("recommender falls back to rule based mode without model config", async () => {
  await withEnv(
    {
      AI_RECOMMENDER_MODE: undefined,
      AI_RECOMMENDER_COMMAND: undefined,
      OPENAI_MODEL: undefined,
      OPENAI_API_KEY: undefined
    },
    async () => {
      const result = await runRecommendationEngine(
        loadCatalog(),
        resolveMoodProfile({
          moodId: "focus",
          freeText: "Need original full songs while coding."
        })
      );

      assert.equal(result.recommender.active_mode, "rule_based");
      assert.ok(result.recommendations.length > 0);
      assert.ok(result.recommendations.every((item) => item.artist.length > 0));
    }
  );
});

await runAsync("explicit song request keywords should prioritize requested local track", async () => {
  await withEnv(
    {
      AI_RECOMMENDER_MODE: undefined,
      AI_RECOMMENDER_COMMAND: undefined,
      OPENAI_MODEL: undefined,
      OPENAI_API_KEY: undefined
    },
    async () => {
      const result = await runRecommendationEngine(
        loadCatalog(),
        resolveMoodProfile({
          moodId: "focus",
          freeText: "给我播放 九九八十一"
        }),
        {
          intentTexts: ["给我播放 九九八十一"]
        }
      );

      assert.equal(result.recommendations[0]?.title, "九九八十一");
      assert.match(result.recommender.note ?? "", /关键词优先命中/);
    }
  );
});

await runAsync("explicit song request should use api-enhanced keyword search when local catalog misses", async () => {
  await withEnv(
    {
      EXTERNAL_MUSIC_MODE: "api_enhanced_search",
      AI_RECOMMENDER_MODE: undefined,
      AI_RECOMMENDER_COMMAND: undefined,
      OPENAI_MODEL: undefined,
      OPENAI_API_KEY: undefined
    },
    async () => {
      const previousFetch = globalThis.fetch;
      const requestedKeywords: string[] = [];

      globalThis.fetch = (async (input) => {
        const url = new URL(String(input));
        const keywords = url.searchParams.get("keywords") ?? "";
        requestedKeywords.push(keywords);

        if (!url.pathname.includes("/cloudsearch")) {
          throw new Error(`unexpected url: ${url.toString()}`);
        }

        if (keywords.includes("不存在测试曲")) {
          return new Response(
            JSON.stringify({
              result: {
                songs: [
                  {
                    id: 9001001,
                    name: "不存在测试曲",
                    ar: [{ name: "测试歌手" }],
                    al: { name: "测试专辑" },
                    pop: 9999
                  }
                ]
              }
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        }

        return new Response(
          JSON.stringify({
            result: {
              songs: []
            }
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );
      }) as typeof fetch;

      try {
        const result = await runRecommendationEngine(
          loadCatalog(),
          resolveMoodProfile({
            moodId: "focus",
            freeText: "给我播放 不存在测试曲"
          }),
          {
            intentTexts: ["给我播放 不存在测试曲"]
          }
        );

        assert.equal(result.recommendations[0]?.title, "不存在测试曲");
        assert.match(result.recommender.note ?? "", /关键词优先命中/);
        assert.ok(requestedKeywords.some((item) => item.includes("不存在测试曲")));
      } finally {
        globalThis.fetch = previousFetch;
      }
    }
  );
});

await runAsync("recommender should refresh full playable queue rather than only one track", async () => {
  await withEnv(
    {
      AI_RECOMMENDER_MODE: undefined,
      AI_RECOMMENDER_COMMAND: undefined,
      OPENAI_MODEL: undefined,
      OPENAI_API_KEY: undefined
    },
    async () => {
      const result = await runRecommendationEngine(
        loadCatalog(),
        resolveMoodProfile({
          moodId: "focus",
          freeText: "根据当前状态给我完整队列。"
        })
      );

      assert.ok(result.recommendations.length >= 5);
      assert.ok(result.recommendations[0]?.title);
    }
  );
});

await runAsync("openai-compatible should fall back to local ollama when primary provider is down", async () => {
  await withEnv(
    {
      OPENAI_BASE_URL: "https://api.primary.test/v1",
      OPENAI_MODEL: "remote-model",
      OPENAI_API_KEY: "remote-key",
      OLLAMA_FALLBACK_ENABLED: "1",
      OLLAMA_BASE_URL: "http://127.0.0.1:11434",
      OLLAMA_MODEL: "deepseek-r1:1.5b",
      OLLAMA_API_KEY: undefined
    },
    async () => {
      const previousFetch = globalThis.fetch;
      const requestedUrls: string[] = [];

      globalThis.fetch = (async (input) => {
        const url = String(input);
        requestedUrls.push(url);

        if (url.includes("api.primary.test")) {
          return new Response("provider down", {
            status: 503,
            headers: {
              "Content-Type": "text/plain"
            }
          });
        }

        if (url.includes("127.0.0.1:11434")) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: "本地 Ollama 正常回复"
                  }
                }
              ]
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        }

        throw new Error(`unexpected url: ${url}`);
      }) as typeof fetch;

      try {
        const result = await requestOpenAiChatCompletion({
          messages: [
            {
              role: "user",
              content: "你好"
            }
          ]
        });

        assert.equal(result.content, "本地 Ollama 正常回复");
        assert.equal(result.config.source, "ollama_env");
        assert.ok(requestedUrls.some((item) => item.includes("api.primary.test")));
        assert.ok(requestedUrls.some((item) => item.includes("127.0.0.1:11434")));
      } finally {
        globalThis.fetch = previousFetch;
      }
    }
  );
});

await runAsync("openai-compatible should support ollama-only mode", async () => {
  await withEnv(
    {
      OPENAI_BASE_URL: undefined,
      OPENAI_MODEL: undefined,
      OPENAI_API_KEY: undefined,
      OLLAMA_FALLBACK_ENABLED: "1",
      OLLAMA_BASE_URL: "http://127.0.0.1:11434",
      OLLAMA_MODEL: "deepseek-r1:1.5b",
      OLLAMA_API_KEY: undefined
    },
    async () => {
      const previousFetch = globalThis.fetch;

      globalThis.fetch = (async (_input, init) => {
        const headers = new Headers(init?.headers);

        assert.equal(headers.has("Authorization"), false);

        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: "ollama only ok"
                }
              }
            ]
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );
      }) as typeof fetch;

      try {
        const result = await requestOpenAiChatCompletion({
          messages: [
            {
              role: "user",
              content: "你是谁"
            }
          ]
        });

        assert.equal(result.content, "ollama only ok");
        assert.equal(result.config.source, "ollama_env");
      } finally {
        globalThis.fetch = previousFetch;
      }
    }
  );
});

await runAsync(
  "openai-compatible should use implicit ollama model fallback when OLLAMA_MODEL is not set",
  async () => {
    await withEnv(
      {
        OPENAI_BASE_URL: "https://api.primary.test/v1",
        OPENAI_MODEL: "remote-model",
        OPENAI_API_KEY: "remote-key",
        OLLAMA_FALLBACK_ENABLED: "1",
        OLLAMA_BASE_URL: "http://127.0.0.1:11434",
        OLLAMA_MODEL: undefined,
        OLLAMA_IMPLICIT_MODEL: "deepseek-r1:1.5b",
        OLLAMA_REQUEST_TIMEOUT_MS: "1500"
      },
      async () => {
        const previousFetch = globalThis.fetch;
        const requestedUrls: string[] = [];
        const requestedBodies: string[] = [];

        globalThis.fetch = (async (input, init) => {
          const url = String(input);
          requestedUrls.push(url);
          requestedBodies.push(String(init?.body ?? ""));

          if (url.includes("api.primary.test")) {
            return new Response("provider down", {
              status: 503,
              headers: {
                "Content-Type": "text/plain"
              }
            });
          }

          if (url.includes("127.0.0.1:11434")) {
            return new Response(
              JSON.stringify({
                choices: [
                  {
                    message: {
                      content: "implicit ollama ok"
                    }
                  }
                ]
              }),
              {
                status: 200,
                headers: {
                  "Content-Type": "application/json"
                }
              }
            );
          }

          throw new Error(`unexpected url: ${url}`);
        }) as typeof fetch;

        try {
          const result = await requestOpenAiChatCompletion({
            messages: [
              {
                role: "user",
                content: "hello"
              }
            ]
          });

          assert.equal(result.content, "implicit ollama ok");
          assert.equal(result.config.source, "ollama_env");
          assert.ok(requestedUrls.some((item) => item.includes("127.0.0.1:11434")));
          assert.ok(requestedBodies.some((item) => item.includes("\"model\":\"deepseek-r1:1.5b\"")));
        } finally {
          globalThis.fetch = previousFetch;
        }
      }
    );
  }
);

await runAsync("openai-compatible should parse reasoning_content when content is empty", async () => {
  await withEnv(
    {
      OPENAI_BASE_URL: "https://api.primary.test/v1",
      OPENAI_MODEL: "remote-model",
      OPENAI_API_KEY: "remote-key",
      OLLAMA_FALLBACK_ENABLED: "0",
      OLLAMA_MODEL: undefined
    },
    async () => {
      const previousFetch = globalThis.fetch;

      globalThis.fetch = (async (_input) =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: "",
                  reasoning_content: "这是从 reasoning_content 提取的文本。"
                }
              }
            ]
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json"
            }
          }
        )) as typeof fetch;

      try {
        const result = await requestOpenAiChatCompletion({
          messages: [
            {
              role: "user",
              content: "你好"
            }
          ]
        });

        assert.equal(result.content, "这是从 reasoning_content 提取的文本。");
      } finally {
        globalThis.fetch = previousFetch;
      }
    }
  );
});

await runAsync("station planner builds backend day plan blocks and adapter states", async () => {
  const mood = resolveMoodProfile({
    moodId: "focus",
    freeText: "Need a local AI radio host."
  });
  const recommendation = await runRecommendationEngine(loadCatalog(), mood);
  const plan = await buildStationPlan({
    mood,
    recommendations: recommendation.recommendations
  });

  assert.ok(plan.blocks.length > 0);
  assert.equal(plan.adapters.length, 4);
  assert.ok(plan.blocks.some((item) => item.host_actions.length > 0));
  assert.ok(plan.blocks.every((item) => item.tracks.every((track) => !track.includes("等待新的曲目编排"))));
});

await runAsync("weather adapter supports WEATHER_API_URL direct override", async () => {
  await withEnv(
    {
      WEATHER_ADAPTER_MODE: "configured",
      WEATHER_API_URL: "https://weather.example.test/current",
      WEATHER_API_URL_LABEL: "manual_weather_url",
      WEATHER_PROVIDER_ORDER: "amap,openweather",
      WEATHER_AMAP_API_KEY: undefined,
      WEATHER_AMAP_CITY: undefined,
      WEATHER_OPENWEATHER_API_KEY: undefined,
      WEATHER_OPENWEATHER_LOCATION: undefined
    },
    async () => {
      const weather = await getWeatherContext({
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              condition: "小雨",
              temperature_c: 21,
              location: "Shanghai",
              provider: "test-provider"
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json"
              }
            }
          )
      });

      assert.equal(weather.mode, "configured");
      assert.equal(weather.condition, "小雨");
      assert.equal(weather.temperature_c, 21);
      assert.equal(weather.location, "Shanghai");
      assert.equal(weather.provider, "test-provider");
      assert.match(weather.note ?? "", /test-provider/);
    }
  );
});

await runAsync("weather adapter can parse amap payloads", async () => {
  await withEnv(
    {
      WEATHER_ADAPTER_MODE: "configured",
      WEATHER_PROVIDER_ORDER: "amap",
      WEATHER_AMAP_API_KEY: "test-amap-key",
      WEATHER_AMAP_CITY: "310000",
      WEATHER_API_URL: undefined,
      WEATHER_OPENWEATHER_API_KEY: undefined
    },
    async () => {
      const weather = await getWeatherContext({
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              status: "1",
              info: "OK",
              infocode: "10000",
              lives: [
                {
                  province: "上海",
                  city: "上海市",
                  weather: "多云",
                  temperature: "22"
                }
              ]
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json"
              }
            }
          )
      });

      assert.equal(weather.mode, "configured");
      assert.equal(weather.condition, "多云");
      assert.equal(weather.temperature_c, 22);
      assert.equal(weather.provider, "amap");
      assert.match(weather.location, /上海/);
      assert.match(weather.note ?? "", /amap/);
    }
  );
});

await runAsync("weather adapter falls back from amap to openweather", async () => {
  await withEnv(
    {
      WEATHER_ADAPTER_MODE: "configured",
      WEATHER_PROVIDER_ORDER: "amap,openweather",
      WEATHER_AMAP_API_KEY: "test-amap-key",
      WEATHER_AMAP_CITY: "310000",
      WEATHER_OPENWEATHER_API_KEY: "test-openweather-key",
      WEATHER_OPENWEATHER_LOCATION: "Shanghai,CN",
      WEATHER_API_URL: undefined
    },
    async () => {
      const weather = await getWeatherContext({
        fetchImpl: async (input) => {
          const url = String(input);

          if (url.includes("restapi.amap.com")) {
            throw new Error("amap unavailable");
          }

          if (url.includes("openweathermap.org")) {
            return new Response(
              JSON.stringify({
                cod: 200,
                name: "Shanghai",
                sys: { country: "CN" },
                main: { temp: 23.9 },
                weather: [{ description: "晴" }]
              }),
              {
                status: 200,
                headers: {
                  "Content-Type": "application/json"
                }
              }
            );
          }

          throw new Error(`unexpected url: ${url}`);
        }
      });

      assert.equal(weather.mode, "configured");
      assert.equal(weather.condition, "晴");
      assert.equal(weather.temperature_c, 23.9);
      assert.equal(weather.provider, "openweather");
      assert.match(weather.note ?? "", /openweather/);
      assert.match(weather.note ?? "", /amap unavailable/);
    }
  );
});

await runAsync("weather debug endpoint payload exposes attempts and active provider", async () => {
  await withEnv(
    {
      WEATHER_ADAPTER_MODE: "configured",
      WEATHER_PROVIDER_ORDER: "amap,openweather",
      WEATHER_AMAP_API_KEY: "test-amap-key",
      WEATHER_AMAP_CITY: "310000",
      WEATHER_OPENWEATHER_API_KEY: "test-openweather-key",
      WEATHER_OPENWEATHER_LOCATION: "Shanghai,CN",
      WEATHER_API_URL: undefined
    },
    async () => {
      const debug = await getWeatherDebugInfo({
        fetchImpl: async (input) => {
          const url = String(input);

          if (url.includes("restapi.amap.com")) {
            throw new Error("amap unavailable");
          }

          return new Response(
            JSON.stringify({
              cod: 200,
              name: "Shanghai",
              sys: { country: "CN" },
              main: { temp: 25.1 },
              weather: [{ description: "晴" }]
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        }
      });

      assert.equal(debug.weather.provider, "openweather");
      assert.ok(debug.attempts.length >= 2);
      assert.equal(debug.attempts[0]?.provider, "amap");
      assert.equal(debug.attempts[0]?.ok, false);
      assert.equal(debug.attempts[1]?.provider, "openweather");
      assert.equal(debug.attempts[1]?.ok, true);
      assert.equal(debug.request_context?.source, "env_fallback");
      assert.ok((debug.log_file ?? "").length > 0);
    }
  );
});

await runAsync("weather adapter uses browser coordinates when provided", async () => {
  await withEnv(
    {
      WEATHER_ADAPTER_MODE: "configured",
      WEATHER_PROVIDER_ORDER: "openweather",
      WEATHER_OPENWEATHER_API_KEY: "test-openweather-key",
      WEATHER_OPENWEATHER_LOCATION: undefined,
      WEATHER_OPENWEATHER_LAT: undefined,
      WEATHER_OPENWEATHER_LON: undefined,
      WEATHER_API_URL: undefined
    },
    async () => {
      const debug = await getWeatherDebugInfo({
        requestContext: {
          latitude: 31.2304,
          longitude: 121.4737,
          timezone: "Asia/Shanghai"
        },
        fetchImpl: async (input) => {
          const url = new URL(String(input));

          assert.equal(url.searchParams.get("lat"), "31.2304");
          assert.equal(url.searchParams.get("lon"), "121.4737");

          return new Response(
            JSON.stringify({
              cod: 200,
              name: "Shanghai",
              sys: { country: "CN" },
              main: { temp: 24.2 },
              weather: [{ description: "多云" }]
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json"
              }
            }
          );
        }
      });

      assert.equal(debug.weather.provider, "openweather");
      assert.equal(debug.request_context?.source, "browser_geolocation");
      assert.equal(debug.request_context?.label, "Shanghai, CN");
    }
  );
});

await runAsync("weather adapter falls back to mock context when all real providers fail", async () => {
  await withEnv(
    {
      WEATHER_ADAPTER_MODE: "configured",
      WEATHER_PROVIDER_ORDER: "amap,openweather",
      WEATHER_AMAP_API_KEY: "test-amap-key",
      WEATHER_AMAP_CITY: "310000",
      WEATHER_OPENWEATHER_API_KEY: "test-openweather-key",
      WEATHER_OPENWEATHER_LOCATION: "Shanghai,CN",
      WEATHER_API_URL: undefined
    },
    async () => {
      const weather = await getWeatherContext({
        fetchImpl: async () => {
          throw new Error("network down");
        }
      });

      assert.equal(weather.mode, "configured");
      assert.match(weather.note ?? "", /已降级为 mock 天气/);
      assert.notEqual(weather.location.length, 0);
    }
  );
});

await runAsync("station runtime turns host actions into executable timeline", async () => {
  const mood = resolveMoodProfile({
    moodId: "focus",
    freeText: "Need actual host actions, not just plan text."
  });
  const recommendation = await runRecommendationEngine(loadCatalog(), mood);
  const plan = await buildStationPlan({
    mood,
    recommendations: recommendation.recommendations
  });
  const runtime = await buildStationRuntime({
    plan,
    recommendations: recommendation.recommendations
  });

  assert.ok(runtime.actions.length > 0);
  assert.ok(runtime.actions.some((item) => item.kind === "play"));
  assert.ok(runtime.actions.some((item) => item.kind === "say"));
  assert.ok(runtime.actions.some((item) => item.kind === "announce"));
  assert.ok(runtime.actions.some((item) => item.kind === "play" && item.track));
});

await runAsync("tts adapter synthesizes audio when FishAudio provider is configured", async () => {
  await withEnv(
    {
      TTS_ADAPTER_MODE: "configured",
      TTS_PROVIDER: "fishaudio",
      TTS_API_KEY: "test-fish-key",
      TTS_BASE_URL: "https://api.fish.audio",
      TTS_FISHAUDIO_MODEL: "s2-pro",
      TTS_VOICE: undefined
    },
    async () => {
      const previousFetch = globalThis.fetch;
      globalThis.fetch = (async () =>
        new Response(Buffer.from([1, 2, 3, 4]), {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg"
          }
        })) as typeof fetch;

      try {
        const result = await synthesizeHostSpeech({
          text: "你好，这里是本地 AI 电台。",
          tone: "温柔",
          actionKind: "say"
        });

        assert.equal(result.delivery, "tts");
        assert.equal(result.status, "ready");
        assert.equal(result.provider, "fishaudio");
        assert.match(result.audioUrl ?? "", /\/api\/station\/tts\/file\?path=tts-/);
      } finally {
        globalThis.fetch = previousFetch;
      }
    }
  );
});
