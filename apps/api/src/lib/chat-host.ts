import { readFileSync } from "node:fs";

import {
  type ChatHistoryMessage,
  type ChatTrigger,
  type ClientLocationContext,
  type RecommendResponse,
  type ScheduleContext,
  type WeatherContext
} from "@music-radio/domain";

import { buildHostPersonaPrompt } from "./host-persona.js";
import { getOpenAiChatConfig, requestOpenAiChatCompletion } from "./openai-compatible.js";
import { logError } from "./runtime-log.js";

const hostPersonaTemplatePath = new URL("./host-persona.ts", import.meta.url);
let cachedHostPersonaTemplateSnippet: string | null = null;

type ConversationIntent = "song_request" | "identity" | "planning" | "smalltalk" | "unknown";

function loadHostPersonaTemplateSnippet() {
  if (cachedHostPersonaTemplateSnippet) {
    return cachedHostPersonaTemplateSnippet;
  }

  try {
    const source = readFileSync(hostPersonaTemplatePath, "utf8");
    const matched = source.match(
      /export const radioHostPersonaTemplate = \{[\s\S]*?\}\s+as const;/m
    );
    const snippet = (matched?.[0] ?? source).slice(0, 2600);

    cachedHostPersonaTemplateSnippet = [
      "请先读取并遵守以下主持人人设模板源码（来自 host-persona.ts）。",
      "你需要执行其含义，不要复述源码本身。",
      snippet
    ].join("\n");
  } catch {
    cachedHostPersonaTemplateSnippet = "请先遵守 host-persona.ts 中定义的主持人人设模板。";
  }

  return cachedHostPersonaTemplateSnippet;
}

function buildObservedContext(input: {
  history: ChatHistoryMessage[];
  weather?: WeatherContext;
  schedule?: ScheduleContext;
  location?: ClientLocationContext;
  recommendation: RecommendResponse;
}) {
  return [
    "message",
    ...(input.history.length > 0 ? (["history"] as const) : []),
    ...(input.weather ? (["weather"] as const) : []),
    ...(input.schedule ? (["schedule"] as const) : []),
    ...(input.location ? (["location"] as const) : []),
    ...(input.recommendation.recommendations.length > 0 ? (["recommendations"] as const) : [])
  ];
}

function detectConversationIntent(message: string): ConversationIntent {
  const text = message.trim();

  if (!text) {
    return "unknown";
  }

  if (/(你是谁|你叫什么|介绍一下你自己|你是做什么|who are you)/i.test(text)) {
    return "identity";
  }

  if (/(播放|点歌|点播|来一首|来首|想听|放一首|给我听)/i.test(text)) {
    return "song_request";
  }

  if (/(安排|队列|歌单|推荐|编排|下一首|切歌)/i.test(text)) {
    return "planning";
  }

  if (/(谢谢|辛苦|哈哈|聊聊|在吗|你好)/i.test(text)) {
    return "smalltalk";
  }

  return "unknown";
}

function extractRequestedSongKeywords(message: string): string[] {
  const keywords = new Set<string>();
  const trimmed = message.trim();

  if (!trimmed) {
    return [];
  }

  for (const match of trimmed.matchAll(/《([^》\n]{1,40})》/g)) {
    const value = (match[1] ?? "").trim();

    if (value) {
      keywords.add(value);
    }
  }

  for (const match of trimmed.matchAll(/(?:播放|点歌|点播|来一首|想听|放一首)\s*([^，。！？!?:：；;\n]{1,40})/g)) {
    const value = (match[1] ?? "").trim();

    if (value) {
      keywords.add(value);
    }
  }

  for (const token of trimmed.split(/[，。！？!?:：；;、\s/]+/)) {
    const value = token.trim();

    if (value.length >= 2 && value.length <= 20) {
      keywords.add(value);
    }
  }

  return [...keywords].slice(0, 8);
}

function buildResponseStyleHint(intent: ConversationIntent) {
  if (intent === "identity") {
    return "先回答‘你是谁/你能做什么’，再决定是否补一句队列状态。";
  }

  if (intent === "song_request") {
    return "先确认点歌目标，再说明如何更新队列。";
  }

  if (intent === "planning") {
    return "明确给出这一轮队列的排序逻辑，避免空泛抒情。";
  }

  return "自然接话，减少模板化句式。";
}

function buildChatPrompt(input: {
  message: string;
  trigger: ChatTrigger;
  history: ChatHistoryMessage[];
  recommendation: RecommendResponse;
  weather?: WeatherContext;
  schedule?: ScheduleContext;
  location?: ClientLocationContext;
  conversationIntent: ConversationIntent;
  requestedSongKeywords: string[];
}) {
  const compactHistory = input.history.slice(-6).map((item) => ({
    role: item.role,
    text: item.text
  }));
  const compactRecommendations = input.recommendation.recommendations.slice(0, 8).map((item) => ({
    title: item.title,
    artist: item.artist,
    fit_summary: item.fit_summary,
    playlist_name: item.playlist_name,
    source_order: item.source_hints.preferred_sources
  }));

  return JSON.stringify({
    trigger: input.trigger,
    conversation_intent: input.conversationIntent,
    response_style_hint: buildResponseStyleHint(input.conversationIntent),
    latest_message: input.message,
    requested_song_keywords: input.requestedSongKeywords,
    recent_history: compactHistory,
    mood: input.recommendation.moodProfile,
    weather: input.weather
      ? {
          location: input.weather.location,
          condition: input.weather.condition,
          temperature_c: input.weather.temperature_c
        }
      : undefined,
    schedule: input.schedule
      ? {
          summary: input.schedule.summary,
          next_event: input.schedule.next_event
        }
      : undefined,
    location: input.location
      ? {
          label: input.location.label,
          timezone: input.location.timezone
        }
      : undefined,
    queued_tracks: compactRecommendations
  });
}

export async function generateChatTurn(input: {
  message: string;
  trigger: ChatTrigger;
  history: ChatHistoryMessage[];
  recommendation: RecommendResponse;
  weather?: WeatherContext;
  schedule?: ScheduleContext;
  location?: ClientLocationContext;
}) {
  const config = getOpenAiChatConfig();
  const observedContext = buildObservedContext(input);

  if (!config) {
    logError("AI host chat is unavailable: missing model config.", {
      trigger: input.trigger,
      observed_context: observedContext
    });
    throw new Error("HOST_CHAT_OFFLINE: missing AI model configuration");
  }

  const conversationIntent = detectConversationIntent(input.message);
  const requestedSongKeywords = extractRequestedSongKeywords(input.message);

  try {
    const response = await requestOpenAiChatCompletion({
      temperature: 0.68,
      maxTokens: input.trigger === "user_message" ? 220 : 140,
      messages: [
        {
          role: "system",
          content: loadHostPersonaTemplateSnippet()
        },
        {
          role: "system",
          content: buildHostPersonaPrompt({
            moodProfile: input.recommendation.moodProfile,
            weather: input.weather,
            schedule: input.schedule,
            location: input.location,
            trigger: input.trigger,
            conversationIntent,
            requestedSongKeywords
          })
        },
        {
          role: "user",
          content: buildChatPrompt({
            ...input,
            conversationIntent,
            requestedSongKeywords
          })
        }
      ]
    });

    const replyText = response.content.trim();

    if (!replyText) {
      throw new Error("empty chat content from provider");
    }

    return {
      reply_text: replyText,
      reply_tone: input.recommendation.radioScript.tone || "主持陪伴",
      mode: "openai_compatible" as const,
      provider_label: response.config.providerLabel,
      observed_context: observedContext
    };
  } catch (error) {
    logError("AI host chat request failed.", {
      trigger: input.trigger,
      observed_context: observedContext,
      detail: error instanceof Error ? error.message : String(error)
    });
    throw new Error(
      `HOST_CHAT_OFFLINE: ${error instanceof Error ? error.message : "unknown provider error"}`
    );
  }
}
