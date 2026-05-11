import type { ContextWindow, DayPlan, PlayerTrack, PlanBlock } from "./types.js";

function blockFromTracks(
  id: string,
  title: string,
  window: string,
  summary: string,
  tracks: PlayerTrack[],
  actions: string[]
): PlanBlock {
  return {
    id,
    title,
    window,
    summary,
    actions,
    tracks: tracks.slice(0, 5).map((track) => ({
      track_id: track.track_id,
      title: track.title,
      artist: track.artist
    }))
  };
}

function inferWeatherStyle(context: ContextWindow) {
  const condition = context.weather.condition;
  const temperature = context.weather.temperature_c;

  if (/[雨雪雷雾]/.test(condition)) {
    return {
      mood: "细腻和稳定",
      energy: "中低",
      description: `外面是${condition}，更适合连贯、颗粒感柔和的编排。`
    };
  }

  if (temperature >= 30) {
    return {
      mood: "清爽和节律",
      energy: "中",
      description: `当前温度 ${temperature}°C，优先轻快但不躁的节奏。`
    };
  }

  if (temperature <= 8) {
    return {
      mood: "温暖和包裹感",
      energy: "中低",
      description: `当前温度 ${temperature}°C，优先暖色氛围和低刺激过渡。`
    };
  }

  return {
    mood: "平衡",
    energy: "中",
    description: `当前天气 ${condition}，适合均衡推进的一日编排。`
  };
}

export function buildDayPlan(context: ContextWindow, queue: PlayerTrack[]): DayPlan {
  const morning = queue.slice(0, 5);
  const daytime = queue.slice(5, 10).length > 0 ? queue.slice(5, 10) : queue.slice(0, 5);
  const evening = queue.slice(10, 15).length > 0 ? queue.slice(10, 15) : queue.slice(0, 5);

  const weatherStyle = inferWeatherStyle(context);
  const location = context.weather.location;

  return {
    generated_at: new Date().toISOString(),
    weather: context.weather,
    schedule: context.schedule,
    blocks: [
      blockFromTracks(
        "morning",
        "晨间起势",
        "07:00-10:00",
        `${location} 早段先做低门槛唤醒，整体维持${weatherStyle.energy}能量；${weatherStyle.description}`,
        morning,
        ["say", "play", "segue"]
      ),
      blockFromTracks(
        "daytime",
        "白天专注",
        "10:00-18:00",
        `围绕${weatherStyle.mood}推进白天听感，压低打扰，按当前天气持续稳定输出。`,
        daytime,
        ["say", "play"]
      ),
      blockFromTracks(
        "evening",
        "夜间回落",
        "18:00-23:30",
        `结合${location}晚间体感做情绪收束，逐步从中能量切到放松沉浸，保持顺滑衔接。`,
        evening,
        ["say", "play", "segue"]
      )
    ]
  };
}
