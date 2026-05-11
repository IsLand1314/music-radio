import fs from "node:fs";
import path from "node:path";

import type { UserProfileContext } from "./types.js";

function readText(filePath: string, fallback: string) {
  try {
    return fs.readFileSync(filePath, "utf8").trim() || fallback;
  } catch {
    return fallback;
  }
}

export function loadUserProfile(apiRoot: string): UserProfileContext {
  const userDir = path.join(apiRoot, "user");
  const taste = readText(path.join(userDir, "taste.md"), "偏好中文流行与电子氛围。\n");
  const routines = readText(path.join(userDir, "routines.md"), "工作日白天专注，夜晚放松。\n");
  const moodRules = readText(path.join(userDir, "mood-rules.md"), "用户点歌优先。\n");

  let playlists: string[] = ["通勤提神", "专注工作", "深夜放松"];

  try {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(userDir, "playlists.json"), "utf8")
    ) as { seed_playlists?: string[] };

    if (Array.isArray(parsed.seed_playlists) && parsed.seed_playlists.length > 0) {
      playlists = parsed.seed_playlists.filter((item) => typeof item === "string" && item.trim().length > 0);
    }
  } catch {
    // Keep fallback playlists.
  }

  return {
    taste,
    routines,
    mood_rules: moodRules,
    playlists
  };
}
