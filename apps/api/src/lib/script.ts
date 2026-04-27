import type { MoodProfile, RadioScript, RecommendationItem } from "@music-radio/domain";

const toneMap: Record<string, string> = {
  calm: "温柔低压",
  energized: "明亮利落",
  focused: "稳定清醒"
};

const radioSegueTemplate = {
  targetLength: {
    min: 30,
    max: 60
  },
  personaHint: "像电台主持人，不像客服，不解释系统。"
} as const;

function estimateDuration(text: string): number {
  return Math.max(8, Math.min(15, Math.round(text.length / 4)));
}

export function generateRadioScript(track: RecommendationItem, mood: MoodProfile): RadioScript {
  const tone = toneMap[mood.mood_label] ?? "自然陪伴";

  let scriptText =
    mood.mood_label === "calm"
      ? `先把节奏放轻一点，接下来这首《${track.title}》会陪你把呼吸慢慢放稳。`
      : mood.mood_label === "energized"
        ? `如果你正准备出发，这首《${track.title}》会给你一个更干净的起步速度。`
        : `现在把注意力收回来，接下来这首《${track.title}》节奏稳定，刚好进入状态。`;

  // 串词保持简短，避免超过 TTS 时长窗口。
  if (scriptText.length < radioSegueTemplate.targetLength.min) {
    scriptText = `${scriptText} ${track.artist} 的这首歌，正好接住这一刻。`;
  }

  let estimated = estimateDuration(scriptText);

  if (scriptText.length > radioSegueTemplate.targetLength.max || estimated > 15) {
    scriptText = `接下来是《${track.title}》，让节奏把你带回更合适的状态。`;
    estimated = estimateDuration(scriptText);
  }

  return {
    script_text: scriptText,
    tone,
    estimated_duration_sec: estimated,
    mentions_weather: false,
    mentions_travel: false
  };
}
