import fs from "node:fs";
import path from "node:path";

import type { DayPlan, PlayerState } from "./types.js";
import type { PlayerTrack } from "./types.js";

export type StateDb = {
  updated_at: string;
  messages: Array<{
    role: "user" | "assistant";
    text: string;
    timestamp: string;
  }>;
  player: PlayerState;
  plan?: DayPlan;
  prefs: {
    last_query: string;
  };
};

const defaultState: StateDb = {
  updated_at: new Date(0).toISOString(),
  messages: [],
  player: {
    queue: [],
    current_index: 0,
    is_playing: false,
    updated_at: new Date(0).toISOString(),
    last_message: ""
  },
  prefs: {
    last_query: ""
  }
};

export class StateStore {
  private statePath: string;
  private state: StateDb;

  constructor(runtimeDir: string) {
    fs.mkdirSync(runtimeDir, { recursive: true });
    this.statePath = path.join(runtimeDir, "state.db.json");
    this.state = this.read();
  }

  private read(): StateDb {
    if (!fs.existsSync(this.statePath)) {
      return { ...defaultState };
    }

    try {
      const raw = fs.readFileSync(this.statePath, "utf8");
      const parsed = JSON.parse(raw) as StateDb;
      return {
        ...defaultState,
        ...parsed,
        player: {
          ...defaultState.player,
          ...(parsed.player ?? {})
        },
        prefs: {
          ...defaultState.prefs,
          ...(parsed.prefs ?? {})
        }
      };
    } catch {
      return { ...defaultState };
    }
  }

  private save() {
    this.state.updated_at = new Date().toISOString();
    fs.writeFileSync(this.statePath, JSON.stringify(this.state, null, 2), "utf8");
  }

  getSnapshot(): StateDb {
    return JSON.parse(JSON.stringify(this.state)) as StateDb;
  }

  appendMessage(role: "user" | "assistant", text: string) {
    this.state.messages.push({
      role,
      text,
      timestamp: new Date().toISOString()
    });
    this.state.messages = this.state.messages.slice(-30);
    this.save();
  }

  setQueue(queue: PlayerTrack[], reason: string) {
    this.state.player.queue = queue;
    this.state.player.current_index = 0;
    this.state.player.is_playing = queue.length > 0;
    this.state.player.updated_at = new Date().toISOString();
    this.state.player.last_message = reason;
    this.save();
  }

  setPlayback(isPlaying: boolean) {
    this.state.player.is_playing = isPlaying;
    this.state.player.updated_at = new Date().toISOString();
    this.save();
  }

  setCurrentIndex(index: number) {
    const queueLength = this.state.player.queue.length;
    if (queueLength === 0) {
      this.state.player.current_index = 0;
      this.state.player.is_playing = false;
      this.save();
      return;
    }

    const safe = Math.max(0, Math.min(index, queueLength - 1));
    this.state.player.current_index = safe;
    this.state.player.is_playing = true;
    this.state.player.updated_at = new Date().toISOString();
    this.save();
  }

  nextTrack() {
    if (this.state.player.queue.length === 0) {
      return;
    }

    const next = (this.state.player.current_index + 1) % this.state.player.queue.length;
    this.setCurrentIndex(next);
  }

  setPlan(plan: DayPlan) {
    this.state.plan = plan;
    this.save();
  }

  setLastQuery(query: string) {
    this.state.prefs.last_query = query;
    this.save();
  }
}
