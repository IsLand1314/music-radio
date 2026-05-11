import type { AppConfig } from "./config.js";
import type { ContextWindow, IntentResult, PlayerTrack } from "./types.js";

type HostDecision = {
  reply: string;
  reason: string;
  play_query?: string;
};

function buildPrompt(input: {
  message: string;
  intent: IntentResult;
  context: ContextWindow;
  queue: PlayerTrack[];
}) {
  const queuePreview = input.queue
    .slice(0, 6)
    .map((track, index) => `${index + 1}. ${track.title} - ${track.artist}`)
    .join("\n");

  return [
    "你是 Claudio，本地 AI 电台主持人。",
    "你必须自然、简短、有人味，避免模板化。",
    "如果用户明确点歌，优先满足点歌并说明后续会补全队列。",
    "请返回 JSON：{\"reply\": string, \"reason\": string, \"play_query\"?: string }。",
    `当前意图: ${input.intent.intent}`,
    `用户消息: ${input.message}`,
    `天气: ${input.context.weather.condition}, ${input.context.weather.temperature_c}°C, ${input.context.weather.location}`,
    `日程: ${input.context.schedule.summary}`,
    `当前队列:\n${queuePreview || "空"}`
  ].join("\n");
}

function extractJson(raw: string): HostDecision | null {
  const match = raw.match(/\{[\s\S]*\}/);

  if (!match) {
    return null;
  }

  try {
    const parsed = JSON.parse(match[0]) as HostDecision;
    if (!parsed.reply || !parsed.reason) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function callOpenAI(
  config: AppConfig,
  prompt: string
): Promise<HostDecision | null> {
  if (!config.openaiApiKey || !config.openaiBaseUrl) {
    return null;
  }

  try {
    const target = new URL("/v1/chat/completions", config.openaiBaseUrl);
    const response = await fetch(target, {
      method: "POST",
      signal: AbortSignal.timeout(config.aiTimeoutMs),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.openaiApiKey}`
      },
      body: JSON.stringify({
        model: config.openaiModel,
        temperature: 0.55,
        messages: [
          {
            role: "system",
            content: "你是本地音乐电台主持人，只返回 JSON。"
          },
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
    };

    const raw = payload.choices?.[0]?.message?.content ?? "";
    return extractJson(raw);
  } catch {
    return null;
  }
}

function fallbackDecision(input: {
  message: string;
  intent: IntentResult;
}): HostDecision {
  if (input.intent.intent === "play") {
    return {
      reply: `收到，先给你放《${input.intent.play_query || "这首"}》，然后我再按这个气质补齐后续队列。`,
      reason: "play_intent_prioritized",
      play_query: input.intent.play_query
    };
  }

  if (input.intent.intent === "next") {
    return {
      reply: "切到下一首了，继续听，觉得不对味你再喊我换。",
      reason: "manual_skip"
    };
  }

  if (input.intent.intent === "pause") {
    return {
      reply: "已暂停。你随时说一声继续播放。",
      reason: "manual_pause"
    };
  }

  if (input.intent.intent === "plan") {
    return {
      reply: "我已经按当前天气和时段重排了今日计划，你可以直接从上方播放器开始听。",
      reason: "plan_refresh"
    };
  }

  return {
    reply: "我在，告诉我你想听的歌名或氛围，我会立刻重排队列。",
    reason: "chat_keepalive"
  };
}

function offlineDecision(offlineReplyText: string): HostDecision {
  return {
    reply: offlineReplyText,
    reason: "host_offline"
  };
}

export async function computeHostDecision(input: {
  config: AppConfig;
  message: string;
  intent: IntentResult;
  context: ContextWindow;
  queue: PlayerTrack[];
}) {
  const prompt = buildPrompt({
    message: input.message,
    intent: input.intent,
    context: input.context,
    queue: input.queue
  });

  const remote = await callOpenAI(input.config, prompt);

  if (remote) {
    return {
      provider_label: `Claude/OpenAI-Compatible (${input.config.openaiModel})`,
      decision: remote
    };
  }

  if (!input.config.aiHardcodedReplyEnabled) {
    return {
      provider_label: "Host Offline",
      decision: offlineDecision(input.config.aiOfflineReplyText)
    };
  }

  return {
    provider_label: "Local Rule Brain",
    decision: fallbackDecision({
      message: input.message,
      intent: input.intent
    })
  };
}
