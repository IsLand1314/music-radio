import {
  stationPlanResponseSchema,
  type HostAction,
  type MoodProfile,
  type RecommendationItem,
  type StationContextRequest,
  type StationPlanBlock
} from "@music-radio/domain";

import { getStationAdapterBundle } from "./station-adapters.js";
import { generateRadioScript } from "./script.js";

function formatTrackLabel(item?: RecommendationItem): string {
  return item ? `${item.title} - ${item.artist}` : "等待新的曲目编排";
}

function buildSpeechAction(input: {
  kind: "say" | "segue" | "announce";
  summary: string;
  scriptText: string;
  tone: string;
  estimatedDurationSec: number;
}): HostAction {
  return {
    kind: input.kind,
    summary: input.summary,
    script_text: input.scriptText,
    tone: input.tone,
    estimated_duration_sec: input.estimatedDurationSec
  };
}

function buildPlayAction(input: {
  recommendationIndex: number;
  recommendation?: RecommendationItem;
  summaryPrefix?: string;
}): HostAction {
  return {
    kind: "play",
    summary: `${input.summaryPrefix ?? "按顺序播放"} ${formatTrackLabel(input.recommendation)}。`,
    recommendation_index: input.recommendationIndex,
    track_label: formatTrackLabel(input.recommendation)
  };
}

function buildQueueIndexes(total: number, start: number, count: number): number[] {
  if (total <= 0 || count <= 0) {
    return [];
  }

  const resolvedCount = Math.min(total, count);
  const indexes: number[] = [];

  for (let offset = 0; offset < resolvedCount; offset += 1) {
    indexes.push((start + offset) % total);
  }

  return [...new Set(indexes)];
}

function createBlock(input: {
  slot: string;
  title: string;
  summary: string;
  moodLabel: string;
  intro: string;
  introTone: string;
  introDuration: number;
  outro: string;
  outroTone: string;
  outroDuration: number;
  recommendations: RecommendationItem[];
  indexes: number[];
  includeAnnouncement?: boolean;
  announcementText?: string;
}): StationPlanBlock {
  const tracks = input.indexes.map((index) => formatTrackLabel(input.recommendations[index]));
  const hostActions: HostAction[] = [];

  if (input.includeAnnouncement && input.announcementText) {
    hostActions.push(
      buildSpeechAction({
        kind: "announce",
        summary: `主持人先播报 ${input.title} 的电台提示。`,
        scriptText: input.announcementText,
        tone: input.introTone,
        estimatedDurationSec: Math.max(6, Math.min(12, Math.round(input.announcementText.length / 6)))
      })
    );
  }

  hostActions.push(
    buildSpeechAction({
      kind: "say",
      summary: `主持人口播 ${input.title} 这一段的氛围和安排。`,
      scriptText: input.intro,
      tone: input.introTone,
      estimatedDurationSec: input.introDuration
    })
  );

  hostActions.push(
    ...input.indexes.map((index, offset) =>
      buildPlayAction({
        recommendationIndex: index,
        recommendation: input.recommendations[index],
        summaryPrefix: offset === 0 ? "优先播放" : "随后接入"
      })
    )
  );

  hostActions.push(
    buildSpeechAction({
      kind: "segue",
      summary: `主持人在 ${input.title} 尾声衔接到下一段。`,
      scriptText: input.outro,
      tone: input.outroTone,
      estimatedDurationSec: input.outroDuration
    })
  );

  return {
    slot: input.slot,
    title: input.title,
    summary: input.summary,
    mood_label: input.moodLabel,
    tracks,
    host_actions: hostActions
  };
}

export async function buildStationPlan(input: {
  mood: MoodProfile;
  recommendations: RecommendationItem[];
  adapterBundle?: Awaited<ReturnType<typeof getStationAdapterBundle>>;
  requestContext?: Pick<StationContextRequest, "latitude" | "longitude" | "timezone">;
}) {
  const adapterBundle =
    input.adapterBundle ??
    (await getStationAdapterBundle({
      requestContext: input.requestContext
    }));
  const topTrack = input.recommendations[0];
  const topScript = topTrack ? generateRadioScript(topTrack, input.mood) : null;

  const weatherHint =
    adapterBundle.weather.mode === "disabled"
      ? "今天先不读取天气，只按你的心情和曲库推进。"
      : `现在外面是${adapterBundle.weather.condition}，大概 ${adapterBundle.weather.temperature_c} 度。`;
  const scheduleHint =
    adapterBundle.schedule.mode === "disabled"
      ? "今天的日程暂时不接入，电台会保持更松的节奏。"
      : `今天整体节奏是 ${adapterBundle.schedule.summary}${
          adapterBundle.schedule.next_event ? `，下一段重点是 ${adapterBundle.schedule.next_event}` : ""
        }。`;

  const blocks: StationPlanBlock[] = [
    createBlock({
      slot: "07:30-09:00",
      title: "晨间唤醒",
      summary: `${weatherHint} 先用轻一点的主持和完整原曲把状态慢慢拉起来。`,
      moodLabel: "gentle_open",
      intro: `${weatherHint} 我们先不急着堆信息，先用两首完整的原唱把今天的耳朵打开。`,
      introTone: "清爽陪伴",
      introDuration: 11,
      outro: "这一段先把身体和注意力叫醒，接下来会把节奏收得更稳一些。",
      outroTone: "平稳转场",
      outroDuration: 10,
      recommendations: input.recommendations,
      indexes: buildQueueIndexes(input.recommendations.length, 0, 2),
      includeAnnouncement: true,
      announcementText: `这里是今天的本地 AI 电台。${weatherHint}`
    }),
    createBlock({
      slot: "09:00-12:00",
      title: "深度工作",
      summary: `${scheduleHint} 这一段优先完整原曲、稳定节奏和低打扰播放。`,
      moodLabel: "focused",
      intro:
        topScript?.script_text ??
        "现在切到更适合专注的时段，音乐会尽量保持完整、稳定，不打断当前工作流。",
      introTone: topScript?.tone ?? "稳定清醒",
      introDuration: topScript?.estimated_duration_sec ?? 12,
      outro: "这一段的工作节奏已经稳住了，午后我们会把能量轻轻往上推一点。",
      outroTone: "平静总结",
      outroDuration: 10,
      recommendations: input.recommendations,
      indexes: buildQueueIndexes(input.recommendations.length, 2, 2),
      includeAnnouncement: false
    }),
    createBlock({
      slot: "14:00-18:00",
      title: "下午续航",
      summary: "根据午后状态继续调节能量密度，避免切得太碎，也避免版本混杂。",
      moodLabel: input.mood.mood_label,
      intro: "下午这段不追求太炸，而是让你在不出戏的前提下继续往前推进。",
      introTone: "利落推进",
      introDuration: 10,
      outro: "先把下午的电量稳住，晚一点我们会把聊天和音乐都慢慢收下来。",
      outroTone: "顺滑衔接",
      outroDuration: 9,
      recommendations: input.recommendations,
      indexes: buildQueueIndexes(input.recommendations.length, 4, 2),
      includeAnnouncement: false
    }),
    createBlock({
      slot: "20:00-23:00",
      title: "夜间收束",
      summary: "把聊天、主持和歌单都收得更慢一点，保留夜晚电台的陪伴感。",
      moodLabel: "night",
      intro: "夜里这段会更轻一点，让音乐把白天留下的噪声慢慢收回去。",
      introTone: "温柔低压",
      introDuration: 10,
      outro: "今晚这一轮先播到这里，后面会继续按你的状态接着编排。",
      outroTone: "夜间收尾",
      outroDuration: 9,
      recommendations: input.recommendations,
      indexes: buildQueueIndexes(input.recommendations.length, 6, 2),
      includeAnnouncement: false
    })
  ];

  return stationPlanResponseSchema.parse({
    generated_at: new Date().toISOString(),
    mood: input.mood,
    weather: adapterBundle.weather,
    schedule: adapterBundle.schedule,
    adapters: adapterBundle.adapters,
    blocks
  });
}
