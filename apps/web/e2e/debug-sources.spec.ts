import { expect, test } from "@playwright/test";

test("本地 AI 电台控制台默认隐藏调试来源列表，并显示当前位置天气与 TTS 运行结果", async ({
  context,
  page
}) => {
  let sawGeolocatedPlanRequest = false;
  let sawGeolocatedRuntimeRequest = false;
  let sawGeolocatedWeatherRequest = false;

  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 31.2304,
    longitude: 121.4737
  });

  await page.route("**/api/music/provider/status", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        provider: "disabled",
        mode: "disabled",
        base_url: "http://127.0.0.1:3000",
        reachable: false,
        startup_command: "",
        note: "External live search is disabled by default."
      })
    });
  });

  await page.route("**/api/music/netease/account", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        logged_in: false,
        source: "none",
        base_url: "http://127.0.0.1:3000",
        cookie_persisted: false,
        note: "No Netease account cookie is available yet."
      })
    });
  });

  await page.route("**/api/station/journal", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        updated_at: "2026-04-25T12:00:00.000Z",
        log_file: "G:\\code\\music-radio\\apps\\api\\logs\\station-journal.json",
        entries: [
          {
            id: "journal-1",
            kind: "schedule",
            title: "上午专注工作",
            date: "2026-04-25",
            start_time: "09:00",
            end_time: "11:30",
            content: "继续把电台控制台接起来",
            mood_hint: "focus",
            tags: ["work", "coding"],
            created_at: "2026-04-25T08:00:00.000Z",
            updated_at: "2026-04-25T08:00:00.000Z"
          }
        ]
      })
    });
  });

  await page.route("**/api/bootstrap", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        appName: "music-radio",
        tagline: "本地 AI 电台",
        moodPresets: [
          {
            id: "focus",
            label: "专注工作",
            description: "Focus preset",
            mood_label: "focused",
            intensity: 0.62,
            energy_expectation: "medium",
            tone_hint: "steady"
          }
        ]
      })
    });
  });

  await page.route("**/api/recommend", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        moodProfile: {
          mood_label: "focused",
          sub_moods: ["focus"],
          intensity: 0.62,
          energy_expectation: "medium",
          language_preference: "zh-CN",
          confidence: 0.92,
          source: "preset"
        },
        recommendations: [
          {
            track_id: "local-daoxiang",
            title: "稻香",
            artist: "周杰伦",
            album: "魔杰座",
            playlist_name: "Focus",
            reason_tags: ["steady"],
            rank_score: 98,
            fit_summary: "适合当前状态。",
            source_hints: {
              search_keyword: "稻香 周杰伦",
              preferred_sources: ["local", "netease"],
              local_file_hint: "周杰伦-稻香"
            }
          }
        ],
        radioScript: {
          script_text: "先用一首完整原曲把状态稳住。",
          tone: "steady",
          estimated_duration_sec: 11,
          mentions_weather: true,
          mentions_travel: false
        },
        recommender: {
          requested_mode: "auto",
          active_mode: "rule_based",
          fallback_used: true,
          provider_label: "built-in rule pipeline",
          note: "test"
        },
        pipeline: {
          filteredCount: 2,
          recalledCount: 2,
          rankedCount: 2
        }
      })
    });
  });

  await page.route("**/api/station/plan/today?*", async (route) => {
    const url = new URL(route.request().url());
    const geolocated = url.searchParams.get("latitude") === "31.2304" && url.searchParams.get("longitude") === "121.4737";

    if (geolocated) {
      sawGeolocatedPlanRequest = true;
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generated_at: "2026-04-25T12:00:00.000Z",
        mood: {
          mood_label: "focused",
          sub_moods: ["focus"],
          intensity: 0.62,
          energy_expectation: "medium",
          language_preference: "zh-CN",
          confidence: 0.92,
          source: "preset"
        },
        weather: {
          mode: "configured",
          condition: "多云",
          temperature_c: 22,
          location: geolocated ? "上海市黄浦区" : "上海市",
          provider: "amap",
          note: geolocated
            ? "天气 adapter 已接入真实天气服务，当前提供方：amap。天气位置来自浏览器定位。"
            : "天气 adapter 已接入真实天气服务，当前提供方：amap。当前未拿到浏览器坐标，天气位置先按默认城市兜底。"
        },
        schedule: {
          mode: "mock",
          summary: "今天以工作与晚间收束为主",
          next_event: "10:00 深度工作",
          note: "当前使用 mock 日程上下文。"
        },
        adapters: [
          { adapter: "weather", mode: "configured", available: true, note: "天气 adapter 已接入真实天气服务。" },
          { adapter: "schedule", mode: "mock", available: true, note: "当前使用 mock 日程上下文。" },
          { adapter: "tts", mode: "configured", available: true, note: "TTS adapter 已配置 FishAudio，当前会优先尝试默认 voice。" },
          { adapter: "device", mode: "mock", available: true, note: "当前保留设备输出 adapter 骨架，使用 mock 状态。" }
        ],
        blocks: [
          {
            slot: "09:00-12:00",
            title: "深度工作",
            summary: "这一段优先稳定节奏、完整原曲和低打扰播放。",
            mood_label: "focused",
            tracks: ["稻香 - 周杰伦"],
            host_actions: [{ kind: "say", summary: "介绍这一段工作时段。" }]
          }
        ]
      })
    });
  });

  await page.route("**/api/station/runtime/today?*", async (route) => {
    const url = new URL(route.request().url());
    const geolocated = url.searchParams.get("latitude") === "31.2304" && url.searchParams.get("longitude") === "121.4737";

    if (geolocated) {
      sawGeolocatedRuntimeRequest = true;
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generated_at: "2026-04-25T12:05:00.000Z",
        plan_generated_at: "2026-04-25T12:00:00.000Z",
        mood: {
          mood_label: "focused",
          sub_moods: ["focus"],
          intensity: 0.62,
          energy_expectation: "medium",
          language_preference: "zh-CN",
          confidence: 0.92,
          source: "preset"
        },
        weather: {
          mode: "configured",
          condition: "多云",
          temperature_c: 22,
          location: geolocated ? "上海市黄浦区" : "上海市",
          provider: "amap",
          note: geolocated
            ? "天气 adapter 已接入真实天气服务，当前提供方：amap。天气位置来自浏览器定位。"
            : "天气 adapter 已接入真实天气服务，当前提供方：amap。当前未拿到浏览器坐标，天气位置先按默认城市兜底。"
        },
        schedule: {
          mode: "mock",
          summary: "今天以工作与晚间收束为主",
          next_event: "10:00 深度工作",
          note: "当前使用 mock 日程上下文。"
        },
        adapters: [
          { adapter: "weather", mode: "configured", available: true, note: "天气 adapter 已接入真实天气服务。" },
          { adapter: "schedule", mode: "mock", available: true, note: "当前使用 mock 日程上下文。" },
          { adapter: "tts", mode: "configured", available: true, note: "TTS adapter 已配置 FishAudio，当前会优先尝试默认 voice。" },
          { adapter: "device", mode: "mock", available: true, note: "当前保留设备输出 adapter 骨架，使用 mock 状态。" }
        ],
        actions: [
          {
            action_id: "09:00-12:00-say-0",
            block_slot: "09:00-12:00",
            block_title: "深度工作",
            kind: "say",
            summary: "介绍这一段工作时段。",
            delivery: "tts",
            status: "ready",
            script_text: "现在切到更适合专注的时段。",
            tone: "稳定清醒",
            estimated_duration_sec: 10,
            provider: "fishaudio",
            audio_url: "/api/station/tts/file?path=tts-sample.mp3",
            audio_mime_type: "audio/mpeg",
            note: "FishAudio 语音已生成，当前使用默认 voice。"
          }
        ]
      })
    });
  });

  await page.route("**/api/station/weather/debug*", async (route) => {
    const url = new URL(route.request().url());
    const geolocated = url.searchParams.get("latitude") === "31.2304" && url.searchParams.get("longitude") === "121.4737";

    if (geolocated) {
      sawGeolocatedWeatherRequest = true;
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generated_at: "2026-04-25T12:05:00.000Z",
        weather: {
          mode: "configured",
          condition: "多云",
          temperature_c: 22,
          location: geolocated ? "上海市黄浦区" : "上海市",
          provider: "amap",
          note: geolocated
            ? "天气 adapter 已接入真实天气服务，当前提供方：amap。天气位置来自浏览器定位。"
            : "天气 adapter 已接入真实天气服务，当前提供方：amap。当前未拿到浏览器坐标，天气位置先按默认城市兜底。"
        },
        attempts: [{ provider: "amap", ok: true }],
        request_context: {
          source: geolocated ? "browser_geolocation" : "env_fallback",
          latitude: geolocated ? 31.2304 : undefined,
          longitude: geolocated ? 121.4737 : undefined,
          timezone: "Asia/Shanghai",
          label: geolocated ? "上海市黄浦区" : "上海市",
          note: geolocated ? "当前天气已按浏览器定位坐标实时获取。" : "当前未拿到浏览器坐标。"
        },
        log_file: "G:\\code\\music-radio\\apps\\api\\logs\\runtime.log"
      })
    });
  });

  await page.route("**/api/music/search?*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        query: "稻香 周杰伦",
        attempted_sources: ["local"],
        warnings: [],
        provider_status: {
          provider: "disabled",
          mode: "disabled",
          base_url: "http://127.0.0.1:3000",
          reachable: false,
          startup_command: "",
          note: "External live search is disabled by default."
        },
        results: [
          {
            source: "local",
            resolution_status: "local_file",
            track_id: "music-library\\周杰伦-稻香.mp3",
            title: "稻香",
            artist: "周杰伦",
            match_score: 999,
            local_file_path: "music-library\\周杰伦-稻香.mp3"
          }
        ]
      })
    });
  });

  await page.route("**/api/music/playback/resolve?*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        playable: true,
        source: "local",
        track_id: "music-library\\周杰伦-稻香.mp3",
        stream_url: "/api/music/playback/file?path=music-library%5C%E5%91%A8%E6%9D%B0%E4%BC%A6-%E7%A8%BB%E9%A6%99.mp3",
        note: "local ok"
      })
    });
  });

  await page.route("**/api/music/playback/file?*", async (route) => {
    await route.fulfill({
      status: 206,
      headers: {
        "content-type": "audio/mpeg",
        "accept-ranges": "bytes",
        "content-length": "4",
        "content-range": "bytes 0-3/4"
      },
      body: "test"
    });
  });

  await page.route("**/api/station/tts/file?*", async (route) => {
    await route.fulfill({
      status: 200,
      headers: {
        "content-type": "audio/mpeg",
        "content-length": "4"
      },
      body: "test"
    });
  });

  await page.goto("/");

  await expect.poll(() => sawGeolocatedPlanRequest).toBe(true);
  await expect.poll(() => sawGeolocatedRuntimeRequest).toBe(true);
  await expect.poll(() => sawGeolocatedWeatherRequest).toBe(true);

  await expect(page.getByText("后端调度编排")).toBeVisible();
  await expect(page.getByText("后端调度器与 adapter 状态")).toBeVisible();
  await expect(page.getByText("当前位置：上海市黄浦区").first()).toBeVisible();
  await expect(page.getByText("浏览器定位已接通，天气会跟随当前位置刷新。").first()).toBeVisible();
  await expect(page.getByText("当前天气 provider：amap")).toBeVisible();
  await expect(page.getByText("provider 尝试：amap:ok")).toBeVisible();
  await expect(page.getByText("TTS provider：fishaudio")).toBeVisible();
  await expect(page.getByTestId("debug-source-list")).toHaveCount(0);
  await expect(page.getByTestId("resolved-source-card")).toContainText("local / local_file");

  await page.getByTestId("debug-sources-toggle").check();

  await expect(page.getByTestId("debug-source-list")).toBeVisible();
  await expect(page.getByTestId("debug-source-item")).toHaveCount(1);
});
