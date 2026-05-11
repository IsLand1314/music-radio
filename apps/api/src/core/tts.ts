import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { AppConfig } from "./config.js";

export type TtsResult = {
  available: boolean;
  file_name?: string;
  file_url?: string;
  provider: string;
  note: string;
};

export async function synthesizeSpeech(
  config: AppConfig,
  runtimeDir: string,
  text: string
): Promise<TtsResult> {
  const enabled = (process.env.TTS_ADAPTER_MODE ?? "disabled") === "configured";

  if (!enabled || !config.ttsApiKey) {
    return {
      available: false,
      provider: config.ttsProvider,
      note: "TTS adapter disabled"
    };
  }

  const hash = crypto.createHash("sha1").update(text).digest("hex");
  const ttsDir = path.join(runtimeDir, "tts");
  fs.mkdirSync(ttsDir, { recursive: true });

  const fileName = `${hash}.mp3`;
  const filePath = path.join(ttsDir, fileName);

  if (fs.existsSync(filePath)) {
    return {
      available: true,
      provider: config.ttsProvider,
      file_name: fileName,
      file_url: `/api/tts/file?name=${encodeURIComponent(fileName)}`,
      note: "cache hit"
    };
  }

  try {
    const endpoint = new URL("/v1/tts", config.ttsBaseUrl);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.ttsApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: config.ttsModel,
        text,
        format: "mp3"
      })
    });

    if (!response.ok) {
      return {
        available: false,
        provider: config.ttsProvider,
        note: `tts request failed (${response.status})`
      };
    }

    const audio = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(filePath, audio);

    return {
      available: true,
      provider: config.ttsProvider,
      file_name: fileName,
      file_url: `/api/tts/file?name=${encodeURIComponent(fileName)}`,
      note: "generated"
    };
  } catch {
    return {
      available: false,
      provider: config.ttsProvider,
      note: "tts unavailable"
    };
  }
}

export function createTtsFileStream(runtimeDir: string, name: string) {
  const ttsDir = path.join(runtimeDir, "tts");
  const filePath = path.resolve(ttsDir, name);

  if (!filePath.startsWith(ttsDir)) {
    throw new Error("invalid tts file path");
  }

  const stat = fs.statSync(filePath);

  return {
    stream: fs.createReadStream(filePath),
    contentLength: stat.size,
    contentType: "audio/mpeg"
  };
}
