import { expect, test, type Page } from "@playwright/test";

type RecommendTrackInput = {
  track_id: string;
  title: string;
  artist: string;
  album?: string;
  search_keyword?: string;
  local_file_hint?: string;
};

function buildRecommendResponse(tracks: RecommendTrackInput[]) {
  return {
    moodProfile: {
      mood_label: "focused",
      sub_moods: ["focus"],
      intensity: 0.62,
      energy_expectation: "medium",
      language_preference: "zh-CN",
      confidence: 0.92,
      source: "preset"
    },
    recommendations: tracks.map((item, index) => ({
      track_id: item.track_id,
      title: item.title,
      artist: item.artist,
      album: item.album,
      playlist_name: "Local Queue",
      reason_tags: ["mood:focused", "energy:medium"],
      rank_score: 100 - index,
      fit_summary: `适合当前节奏：${item.title}`,
      source_hints: {
        search_keyword: item.search_keyword ?? `${item.title} ${item.artist}`,
        preferred_sources: ["local", "netease"],
        local_file_hint: item.local_file_hint ?? `${item.artist}-${item.title}`
      }
    })),
    radioScript: {
      script_text: "先接一首完整原曲，稳住这一轮节奏。",
      tone: "steady",
      estimated_duration_sec: 10,
      mentions_weather: true,
      mentions_travel: false
    },
    recommender: {
      requested_mode: "auto",
      active_mode: "rule_based",
      fallback_used: true,
      provider_label: "test-recommender",
      note: "test"
    },
    pipeline: {
      filteredCount: 10,
      recalledCount: 8,
      rankedCount: 8
    }
  };
}

async function mockBaseRoutes(page: Page, options?: { chatHandler?: (url: URL, body: unknown) => unknown }) {
  const initialRecommend = buildRecommendResponse([
    {
      track_id: "local-daoxiang",
      title: "稻香",
      artist: "周杰伦",
      album: "魔杰座"
    },
    {
      track_id: "local-qinghua",
      title: "青花瓷",
      artist: "周杰伦",
      album: "我很忙"
    }
  ]);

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

  await page.route("**/api/music/provider/status", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        provider: "disabled",
        mode: "disabled",
        base_url: "http://127.0.0.1:3000",
        reachable: false,
        startup_command: "",
        note: "External provider is mocked in e2e."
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
        note: "e2e mock"
      })
    });
  });

  await page.route("**/api/station/journal", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        updated_at: "2026-04-26T10:00:00.000Z",
        log_file: "G:\\code\\music-radio\\apps\\api\\logs\\station-journal.json",
        entries: []
      })
    });
  });

  await page.route("**/api/recommend", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(initialRecommend)
    });
  });

  await page.route("**/api/station/plan/today?*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generated_at: "2026-04-26T10:00:00.000Z",
        mood: initialRecommend.moodProfile,
        weather: {
          mode: "configured",
          condition: "多云",
          temperature_c: 24,
          location: "上海市",
          provider: "amap",
          note: "e2e weather mock"
        },
        schedule: {
          mode: "mock",
          summary: "今天以工作节奏为主",
          next_event: "10:00 深度工作",
          note: "e2e schedule mock"
        },
        adapters: [
          { adapter: "weather", mode: "configured", available: true, note: "e2e weather adapter" },
          { adapter: "schedule", mode: "mock", available: true, note: "e2e schedule adapter" },
          { adapter: "tts", mode: "mock", available: true, note: "e2e tts adapter" },
          { adapter: "device", mode: "mock", available: true, note: "e2e device adapter" }
        ],
        blocks: [
          {
            slot: "09:00-12:00",
            title: "深度工作",
            summary: "保持稳定工作节奏。",
            mood_label: "focused",
            tracks: ["稻香 - 周杰伦"],
            host_actions: [{ kind: "say", summary: "介绍当前时段。" }]
          }
        ]
      })
    });
  });

  await page.route("**/api/station/runtime/today?*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generated_at: "2026-04-26T10:01:00.000Z",
        plan_generated_at: "2026-04-26T10:00:00.000Z",
        mood: initialRecommend.moodProfile,
        weather: {
          mode: "configured",
          condition: "多云",
          temperature_c: 24,
          location: "上海市",
          provider: "amap",
          note: "e2e weather mock"
        },
        schedule: {
          mode: "mock",
          summary: "今天以工作节奏为主",
          next_event: "10:00 深度工作",
          note: "e2e schedule mock"
        },
        adapters: [
          { adapter: "weather", mode: "configured", available: true, note: "e2e weather adapter" },
          { adapter: "schedule", mode: "mock", available: true, note: "e2e schedule adapter" },
          { adapter: "tts", mode: "mock", available: true, note: "e2e tts adapter" },
          { adapter: "device", mode: "mock", available: true, note: "e2e device adapter" }
        ],
        actions: [
          {
            action_id: "09:00-12:00-play-0",
            block_slot: "09:00-12:00",
            block_title: "深度工作",
            kind: "play",
            summary: "播放第一首。",
            delivery: "audio",
            status: "ready",
            track: {
              title: "稻香",
              artist: "周杰伦",
              playable: true
            }
          }
        ]
      })
    });
  });

  await page.route("**/api/station/weather/debug*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        generated_at: "2026-04-26T10:01:00.000Z",
        weather: {
          mode: "configured",
          condition: "多云",
          temperature_c: 24,
          location: "上海市",
          provider: "amap",
          note: "e2e weather mock"
        },
        attempts: [{ provider: "amap", ok: true }],
        request_context: {
          source: "env_fallback",
          timezone: "Asia/Shanghai",
          label: "上海市",
          note: "e2e weather context"
        },
        log_file: "G:\\code\\music-radio\\apps\\api\\logs\\runtime.log"
      })
    });
  });

  await page.route("**/api/music/search?*", async (route) => {
    const url = new URL(route.request().url());
    const title = url.searchParams.get("title") ?? "未知歌曲";
    const artist = url.searchParams.get("artist") ?? "未知歌手";
    const localFilePath = `music-library\\${artist}-${title}.mp3`;

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        query: `${title} ${artist}`.trim(),
        attempted_sources: ["local"],
        warnings: [],
        provider_status: {
          provider: "disabled",
          mode: "disabled",
          base_url: "http://127.0.0.1:3000",
          reachable: false,
          startup_command: "",
          note: "e2e provider mock"
        },
        results: [
          {
            source: "local",
            resolution_status: "local_file",
            track_id: localFilePath,
            title,
            artist,
            match_score: 999,
            local_file_path: localFilePath
          }
        ]
      })
    });
  });

  await page.route("**/api/music/playback/resolve?*", async (route) => {
    const url = new URL(route.request().url());
    const trackId = url.searchParams.get("track_id") ?? "";
    const localFilePath = url.searchParams.get("local_file_path") ?? trackId;

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        playable: true,
        source: "local",
        track_id: trackId,
        stream_url: `/api/music/playback/file?path=${encodeURIComponent(localFilePath)}`,
        note: "e2e local playback mock"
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

  await page.route("**/api/chat", async (route) => {
    const body = route.request().postDataJSON();
    const url = new URL(route.request().url());
    const mocked = options?.chatHandler?.(url, body);

    if (mocked) {
      const payload = mocked as { status?: number; body: unknown };
      await route.fulfill({
        status: payload.status ?? 200,
        contentType: "application/json",
        body: JSON.stringify(payload.body)
      });
      return;
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        reply_text: "当前上下文已同步。",
        reply_tone: "steady",
        mode: "openai_compatible",
        provider_label: "mock-provider",
        observed_context: ["message", "recommendations"],
        recommendation: initialRecommend
      })
    });
  });
}

test("AI 下线返回 503 时，前端展示 OFFLINE 气泡", async ({ page }) => {
  let receivedPrompt = "";

  await mockBaseRoutes(page, {
    chatHandler: (_url, body) => {
      const payload = body as { message?: string };
      receivedPrompt = payload.message ?? "";

      return {
        status: 503,
        body: {
          message: "主持人已下线，当前无法回复。请先重新配置 AI 后重试。"
        }
      };
    }
  });

  await page.goto("/");
  await expect(page.getByText("播放队列").first()).toBeVisible();

  await page.getByPlaceholder("给主播一句指令，比如：今晚想听更松一点。").fill("给我播放 九九八十一");
  await page.getByRole("button", { name: "发送" }).click();

  await expect.poll(() => receivedPrompt).toBe("给我播放 九九八十一");
  await expect(
    page.getByText("主持人已下线，当前无法回复。请先重新配置 AI 后重试。").first()
  ).toBeVisible();
  await expect(page.locator(".chat-bubble.ai .chat-status", { hasText: "OFFLINE" }).last()).toBeVisible();
});

test("点歌关键词触发后，队列首位切到目标歌曲", async ({ page }) => {
  let receivedPrompt = "";

  await mockBaseRoutes(page, {
    chatHandler: (_url, body) => {
      const payload = body as { message?: string };
      receivedPrompt = payload.message ?? "";

      return {
        body: {
          reply_text: "收到，这轮先播你点的歌。",
          reply_tone: "live",
          mode: "openai_compatible",
          provider_label: "ollama/deepseek-r1:1.5b",
          observed_context: ["message", "recommendations"],
          recommendation: buildRecommendResponse([
            {
              track_id: "netease-9001001",
              title: "不存在测试曲",
              artist: "测试歌手",
              album: "测试专辑",
              search_keyword: "不存在测试曲 测试歌手"
            },
            {
              track_id: "local-daoxiang",
              title: "稻香",
              artist: "周杰伦",
              album: "魔杰座"
            }
          ])
        }
      };
    }
  });

  await page.goto("/");
  await expect(page.getByText("播放队列").first()).toBeVisible();

  await page.getByPlaceholder("给主播一句指令，比如：今晚想听更松一点。").fill("给我播放 不存在测试曲");
  await page.getByRole("button", { name: "发送" }).click();

  await expect.poll(() => receivedPrompt).toBe("给我播放 不存在测试曲");
  await expect(page.locator(".queue-item .queue-copy strong").first()).toHaveText("不存在测试曲");
  await expect(page.getByRole("heading", { name: "不存在测试曲" })).toBeVisible();
});
