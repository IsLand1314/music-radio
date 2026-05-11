import type { ScheduleContext } from "./types.js";

export async function fetchScheduleContext(): Promise<ScheduleContext> {
  const now = new Date();
  const hour = now.getHours();

  let summary = "今天暂无外部日程，按听歌状态自适应编排";
  let nextEvent: string | undefined;

  if (hour < 9) {
    summary = "早间通勤时段，优先提神与节奏稳定的歌单";
    nextEvent = "09:00 工作进入专注模式";
  } else if (hour < 18) {
    summary = "白天工作时段，优先专注与低干扰播放";
    nextEvent = "18:30 下班通勤切换能量曲目";
  } else {
    summary = "夜间放松时段，优先舒缓与沉浸感";
    nextEvent = "22:30 建议进入深夜轻声主持";
  }

  return {
    summary,
    next_event: nextEvent,
    provider: "local_scheduler",
    updated_at: now.toISOString()
  };
}
