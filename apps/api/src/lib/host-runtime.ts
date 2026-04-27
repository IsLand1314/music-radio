import path from "node:path";

import {
  stationRuntimeResponseSchema,
  type AdapterStatus,
  type MoodProfile,
  type RecommendationItem,
  type StationPlanResponse,
  type StationRuntimeAction,
  type StationRuntimeResponse,
  type WeatherContext,
  type ScheduleContext
} from "@music-radio/domain";

import { resolveCatalogLocalFilePath } from "../data/catalog.js";
import { resolveMusicPlayback } from "./music-source.js";
import { synthesizeHostSpeech } from "./tts-adapter.js";

function toRelativeWorkspacePath(absolutePath: string): string {
  return path.relative(process.cwd(), absolutePath);
}

async function resolveRecommendationPlayback(
  item: RecommendationItem | undefined
): Promise<StationRuntimeAction["track"] | undefined> {
  if (!item) {
    return undefined;
  }

  const localFilePath = resolveCatalogLocalFilePath(item.source_hints.local_file_hint);

  if (localFilePath) {
    const relativePath = toRelativeWorkspacePath(localFilePath);
    const playback = await resolveMusicPlayback({
      source: "local",
      track_id: relativePath,
      local_file_path: relativePath
    });

    return {
      title: item.title,
      artist: item.artist,
      album: item.album,
      source: "local",
      track_id: relativePath,
      local_file_path: relativePath,
      playable: playback.playable,
      stream_url: playback.stream_url,
      display_url: playback.display_url,
      note: playback.note
    };
  }

  if (item.source_hints.netease_song_id) {
    const playback = await resolveMusicPlayback({
      source: "netease",
      track_id: item.source_hints.netease_song_id
    });

    return {
      title: item.title,
      artist: item.artist,
      album: item.album,
      source: "netease",
      track_id: item.source_hints.netease_song_id,
      playable: playback.playable,
      stream_url: playback.stream_url,
      display_url: playback.display_url,
      note: playback.note
    };
  }

  return {
    title: item.title,
    artist: item.artist,
    album: item.album,
    playable: false,
    note: "当前推荐没有可直接执行的本地文件或已验证外部 ID。"
  };
}

function getAdapterMode(adapters: AdapterStatus[], adapter: AdapterStatus["adapter"]) {
  return adapters.find((item) => item.adapter === adapter)?.mode ?? "disabled";
}

async function buildSpeechAction(input: {
  actionId: string;
  blockSlot: string;
  blockTitle: string;
  kind: "say" | "segue" | "announce";
  summary: string;
  scriptText?: string;
  tone?: string;
  estimatedDurationSec?: number;
  ttsMode: AdapterStatus["mode"];
}): Promise<StationRuntimeAction> {
  if (!input.scriptText) {
    return {
      action_id: input.actionId,
      block_slot: input.blockSlot,
      block_title: input.blockTitle,
      kind: input.kind,
      summary: input.summary,
      delivery: "text",
      status: "unavailable",
      note: "当前动作缺少 script_text，无法执行播报。"
    };
  }

  const ttsResult =
    input.ttsMode === "configured"
      ? await synthesizeHostSpeech({
          text: input.scriptText,
          tone: input.tone,
          actionKind: input.kind
        })
      : {
          delivery: "text" as const,
          status: "fallback" as const,
          note:
            input.ttsMode === "disabled"
              ? "TTS adapter 已关闭，当前退回文本播报。"
              : "TTS 未接入，当前退回文本播报。"
        };

  return {
    action_id: input.actionId,
    block_slot: input.blockSlot,
    block_title: input.blockTitle,
    kind: input.kind,
    summary: input.summary,
    delivery: ttsResult.delivery,
    status: ttsResult.status,
    script_text: input.scriptText,
    tone: input.tone,
    estimated_duration_sec: input.estimatedDurationSec,
    provider: ttsResult.provider,
    voice_label: ttsResult.voiceLabel,
    audio_url: ttsResult.audioUrl,
    audio_mime_type: ttsResult.audioMimeType,
    note: ttsResult.note
  };
}

async function buildPlayAction(input: {
  actionId: string;
  blockSlot: string;
  blockTitle: string;
  summary: string;
  recommendation?: RecommendationItem;
  deviceMode: AdapterStatus["mode"];
}): Promise<StationRuntimeAction> {
  const track = await resolveRecommendationPlayback(input.recommendation);

  if (!track) {
    return {
      action_id: input.actionId,
      block_slot: input.blockSlot,
      block_title: input.blockTitle,
      kind: "play",
      summary: input.summary,
      delivery: "audio",
      status: "unavailable",
      note: "当前动作没有关联到可解析的推荐歌曲。"
    };
  }

  const deviceReady = input.deviceMode === "configured";
  const status = track.playable ? (deviceReady ? "ready" : "fallback") : "unavailable";

  return {
    action_id: input.actionId,
    block_slot: input.blockSlot,
    block_title: input.blockTitle,
    kind: "play",
    summary: input.summary,
    delivery: deviceReady ? "device" : "audio",
    status,
    track,
    note: track.playable
      ? deviceReady
        ? "已准备交给设备输出 adapter 播放。"
        : "设备输出未接入，当前走本地或浏览器音频链路。"
      : track.note ?? "当前没有可用播放链路。"
  };
}

export async function buildStationRuntime(input: {
  plan: StationPlanResponse;
  recommendations: RecommendationItem[];
}): Promise<StationRuntimeResponse> {
  const ttsMode = getAdapterMode(input.plan.adapters, "tts");
  const deviceMode = getAdapterMode(input.plan.adapters, "device");
  const actions: StationRuntimeAction[] = [];

  for (const block of input.plan.blocks) {
    for (const [index, action] of block.host_actions.entries()) {
      const actionId = `${block.slot}-${action.kind}-${index}`;

      if (action.kind === "play") {
        actions.push(
          await buildPlayAction({
            actionId,
            blockSlot: block.slot,
            blockTitle: block.title,
            summary: action.summary,
            recommendation:
              typeof action.recommendation_index === "number"
                ? input.recommendations[action.recommendation_index]
                : undefined,
            deviceMode
          })
        );
        continue;
      }

      actions.push(
        await buildSpeechAction({
          actionId,
          blockSlot: block.slot,
          blockTitle: block.title,
          kind: action.kind,
          summary: action.summary,
          scriptText: action.script_text,
          tone: action.tone,
          estimatedDurationSec: action.estimated_duration_sec,
          ttsMode
        })
      );
    }
  }

  return stationRuntimeResponseSchema.parse({
    generated_at: new Date().toISOString(),
    plan_generated_at: input.plan.generated_at,
    mood: input.plan.mood,
    weather: input.plan.weather,
    schedule: input.plan.schedule,
    adapters: input.plan.adapters,
    actions
  });
}

export async function buildStationPlanAndRuntime(input: {
  mood: MoodProfile;
  weather: WeatherContext;
  schedule: ScheduleContext;
  adapters: AdapterStatus[];
  blocks: StationPlanResponse["blocks"];
  recommendations: RecommendationItem[];
}): Promise<StationRuntimeResponse> {
  return buildStationRuntime({
    plan: {
      generated_at: new Date().toISOString(),
      mood: input.mood,
      weather: input.weather,
      schedule: input.schedule,
      adapters: input.adapters,
      blocks: input.blocks
    },
    recommendations: input.recommendations
  });
}
