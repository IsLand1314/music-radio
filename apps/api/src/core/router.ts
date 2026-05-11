import type { IntentResult } from "./types.js";

const playPrefixes = ["播放", "来一首", "点歌", "play", "听"];

function trimPrefix(input: string, prefix: string) {
  if (input.toLowerCase().startsWith(prefix.toLowerCase())) {
    return input.slice(prefix.length).trim();
  }

  return input;
}

export function routeIntent(message: string): IntentResult {
  const text = message.trim();
  const lower = text.toLowerCase();

  if (!text) {
    return {
      intent: "chat"
    };
  }

  if (lower.includes("下一首") || lower === "next") {
    return { intent: "next" };
  }

  if (lower.includes("暂停") || lower === "pause") {
    return { intent: "pause" };
  }

  if (lower.includes("计划") || lower.includes("编排") || lower.includes("plan")) {
    return { intent: "plan" };
  }

  const matched = playPrefixes.find((prefix) => lower.startsWith(prefix.toLowerCase()));

  if (matched) {
    const query = trimPrefix(text, matched).replace(/[《》"“”]/g, "").trim();
    return {
      intent: "play",
      play_query: query || text
    };
  }

  return {
    intent: "chat"
  };
}
