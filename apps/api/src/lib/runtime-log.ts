import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.resolve(moduleDir, "..", "..", "logs");
const logFilePath = path.join(logsDir, "runtime.log");

mkdirSync(logsDir, {
  recursive: true
});

writeFileSync(
  logFilePath,
  `[INFO] ${new Date().toISOString()} music-radio API runtime log initialized\n`,
  "utf8"
);

function serializeDetail(detail?: unknown) {
  if (detail === undefined) {
    return "";
  }

  if (detail instanceof Error) {
    return `${detail.message}\n${detail.stack ?? ""}`.trim();
  }

  if (typeof detail === "string") {
    return detail;
  }

  try {
    return JSON.stringify(detail, null, 2);
  } catch {
    return String(detail);
  }
}

function append(level: "INFO" | "WARN" | "ERROR", message: string, detail?: unknown) {
  const body = serializeDetail(detail);
  const lines = [`[${level}] ${new Date().toISOString()} ${message}`];

  if (body) {
    lines.push(body);
  }

  appendFileSync(logFilePath, `${lines.join("\n")}\n`, "utf8");
}

export function logInfo(message: string, detail?: unknown) {
  append("INFO", message, detail);
}

export function logWarn(message: string, detail?: unknown) {
  append("WARN", message, detail);
}

export function logError(message: string, detail?: unknown) {
  append("ERROR", `!!! ${message}`, detail);
}

export function getRuntimeLogFilePath() {
  return logFilePath;
}
