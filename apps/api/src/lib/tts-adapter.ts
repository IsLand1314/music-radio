import "./env.js";

import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { access, mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AdapterStatus } from "@music-radio/domain";

import { logError, logInfo, logWarn } from "./runtime-log.js";

type AdapterMode = "disabled" | "mock" | "configured";
type TtsSynthesisResult = {
  delivery: "text" | "tts";
  status: "ready" | "fallback" | "unavailable";
  provider?: string;
  voiceLabel?: string;
  audioUrl?: string;
  audioMimeType?: string;
  note: string;
};

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const ttsOutputDir = path.resolve(moduleDir, "..", "..", "runtime", "tts");

mkdirSync(ttsOutputDir, {
  recursive: true
});

function normalizeMode(value: string | undefined): AdapterMode {
  const normalized = value?.trim().toLowerCase();

  if (normalized === "configured" || normalized === "disabled" || normalized === "mock") {
    return normalized;
  }

  return "mock";
}

function getTtsProvider() {
  return (process.env.TTS_PROVIDER?.trim().toLowerCase() || "fishaudio") as "fishaudio" | string;
}

function getFishAudioBaseUrl() {
  return (process.env.TTS_BASE_URL?.trim() || "https://api.fish.audio").replace(/\/+$/, "");
}

function getFishAudioVoiceId() {
  return process.env.TTS_FISHAUDIO_VOICE_ID?.trim() || process.env.TTS_VOICE?.trim() || undefined;
}

function getAudioExtension(audioMimeType: string | null, fallbackFormat: string) {
  if (audioMimeType?.includes("mpeg")) {
    return "mp3";
  }

  if (audioMimeType?.includes("wav")) {
    return "wav";
  }

  return fallbackFormat.toLowerCase() === "wav" ? "wav" : "mp3";
}

function buildTtsFileName(input: {
  provider: string;
  model: string;
  voiceId?: string;
  format: string;
  text: string;
}) {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(input));
  return `tts-${hash.digest("hex").slice(0, 24)}.${input.format.toLowerCase()}`;
}

function resolveTtsFilePath(fileName: string) {
  const safeName = path.basename(fileName);
  return path.join(ttsOutputDir, safeName);
}

async function ensureTtsFile(fileName: string, body: Buffer) {
  await mkdir(ttsOutputDir, {
    recursive: true
  });

  const outputPath = resolveTtsFilePath(fileName);

  if (!existsSync(outputPath)) {
    await writeFile(outputPath, body);
  }

  return outputPath;
}

async function synthesizeWithFishAudio(input: {
  text: string;
  tone?: string;
  actionKind: "say" | "segue" | "announce";
}): Promise<TtsSynthesisResult> {
  const apiKey = process.env.TTS_API_KEY?.trim();

  if (!apiKey) {
    return {
      delivery: "text",
      status: "fallback",
      provider: "fishaudio",
      note: "FishAudio 已选为 TTS provider，但 `apps/api/.env.local` 里缺少 `TTS_API_KEY`。"
    };
  }

  const baseUrl = getFishAudioBaseUrl();
  const format = process.env.TTS_AUDIO_FORMAT?.trim() || "mp3";
  const model = process.env.TTS_FISHAUDIO_MODEL?.trim() || "s2-pro";
  const voiceId = getFishAudioVoiceId();
  const body: Record<string, unknown> = {
    text: input.text,
    format
  };

  if (voiceId) {
    body.reference_id = voiceId;
  }

  const requestLabel = {
    provider: "fishaudio",
    model,
    voiceId,
    tone: input.tone,
    actionKind: input.actionKind
  };

  try {
    const response = await fetch(`${baseUrl}/v1/tts`, {
      method: "POST",
      signal: AbortSignal.timeout(Number(process.env.TTS_TIMEOUT_MS ?? 20000)),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        model
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const responseText = (await response.text()).trim();
      const shortBody = responseText.slice(0, 240);
      const maybeQuotaHint =
        response.status === 402 ? "FishAudio 返回 HTTP 402，当前账号可能暂无可用配额或订阅能力。" : undefined;

      logWarn("FishAudio synthesis request failed.", {
        ...requestLabel,
        status: response.status,
        responseText: shortBody
      });

      return {
        delivery: "text",
        status: "fallback",
        provider: "fishaudio",
        voiceLabel: voiceId,
        note: [maybeQuotaHint, `FishAudio 合成失败，已退回文本播报。HTTP ${response.status}`]
          .filter(Boolean)
          .join(" ")
      };
    }

    const audioMimeType = response.headers.get("content-type") || "audio/mpeg";
    const formatFromResponse = getAudioExtension(audioMimeType, format);
    const fileName = buildTtsFileName({
      provider: "fishaudio",
      model,
      voiceId,
      format: formatFromResponse,
      text: input.text
    });
    const bodyBuffer = Buffer.from(await response.arrayBuffer());

    await ensureTtsFile(fileName, bodyBuffer);

    logInfo("FishAudio synthesis request succeeded.", {
      ...requestLabel,
      fileName,
      audioMimeType
    });

    return {
      delivery: "tts",
      status: "ready",
      provider: "fishaudio",
      voiceLabel: voiceId,
      audioUrl: `/api/station/tts/file?path=${encodeURIComponent(fileName)}`,
      audioMimeType,
      note: voiceId
        ? `FishAudio 语音已生成，当前 voice：${voiceId}。`
        : "FishAudio 语音已生成，当前使用默认 voice。"
    };
  } catch (error) {
    logError("FishAudio synthesis request crashed.", {
      ...requestLabel,
      detail: error instanceof Error ? error.message : String(error)
    });

    return {
      delivery: "text",
      status: "fallback",
      provider: "fishaudio",
      voiceLabel: voiceId,
      note: `FishAudio 请求异常，已退回文本播报。${
        error instanceof Error ? error.message : "unknown error"
      }`
    };
  }
}

export function getTtsAdapterStatus(): AdapterStatus {
  const mode = normalizeMode(process.env.TTS_ADAPTER_MODE);
  const provider = getTtsProvider();
  const voiceId = getFishAudioVoiceId();

  return {
    adapter: "tts",
    mode,
    available: mode !== "disabled",
    note:
      mode === "configured"
        ? provider === "fishaudio"
          ? voiceId
            ? `TTS adapter 已配置 FishAudio，当前 voice：${voiceId}。`
            : "TTS adapter 已配置 FishAudio，当前会优先尝试默认 voice。"
          : `TTS adapter 已配置，但当前 provider ${provider} 尚未实现。`
        : mode === "disabled"
          ? "TTS adapter 已关闭，当前仅返回文本串词。"
          : "当前保留 TTS adapter 骨架，使用 mock 状态。"
  };
}

export async function synthesizeHostSpeech(input: {
  text: string;
  tone?: string;
  actionKind: "say" | "segue" | "announce";
}): Promise<TtsSynthesisResult> {
  const mode = normalizeMode(process.env.TTS_ADAPTER_MODE);

  if (!input.text.trim()) {
    return {
      delivery: "text",
      status: "unavailable",
      note: "当前没有可合成的主持文本。"
    };
  }

  if (mode === "disabled") {
    return {
      delivery: "text",
      status: "fallback",
      note: "TTS adapter 已关闭，当前退回文本播报。"
    };
  }

  if (mode === "mock") {
    return {
      delivery: "text",
      status: "fallback",
      note: "TTS adapter 仍在 mock 模式，当前退回文本播报。"
    };
  }

  const provider = getTtsProvider();

  if (provider !== "fishaudio") {
    return {
      delivery: "text",
      status: "fallback",
      provider,
      note: `当前只实现了 FishAudio TTS provider，尚未支持 ${provider}。`
    };
  }

  return synthesizeWithFishAudio(input);
}

export async function createTtsFileStream(input: { name: string }) {
  const filePath = resolveTtsFilePath(input.name);

  await access(filePath);
  const fileStat = await stat(filePath);
  const extension = path.extname(filePath).toLowerCase();
  const contentType = extension === ".wav" ? "audio/wav" : "audio/mpeg";

  return {
    stream: createReadStream(filePath),
    contentLength: fileStat.size,
    contentType
  };
}

export function getTtsOutputDir() {
  return ttsOutputDir;
}
