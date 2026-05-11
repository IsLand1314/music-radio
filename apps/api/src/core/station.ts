import path from "node:path";

import type { AppConfig } from "./config.js";
import { buildContextWindow } from "./context.js";
import { computeHostDecision } from "./claude.js";
import {
  buildDailyRecommendedQueue,
  createLocalAudioStream,
  resolveTrackStream,
  searchTracks,
  listLocalTracks
} from "./music.js";
import { routeIntent } from "./router.js";
import { buildDayPlan } from "./scheduler.js";
import { StateStore } from "./state.js";
import { createTtsFileStream, synthesizeSpeech } from "./tts.js";
import type { BootstrapResponse, ChatResponse, ClientLocation, PlayerState, PlayerTrack } from "./types.js";

function fallbackQueue(config: AppConfig): PlayerTrack[] {
  if (!config.musicUseLocalLibrary) {
    return [];
  }
  return listLocalTracks(config).slice(0, 12);
}

function withPlaybackUrls(queue: PlayerTrack[]): PlayerTrack[] {
  return queue.map((track) => {
    if (track.source === "local" && track.local_file_path) {
      return {
        ...track,
        stream_url: `/api/player/audio/file?path=${encodeURIComponent(track.local_file_path)}`,
        playable: true
      };
    }

    return track;
  });
}

export class LocalStationHub {
  private readonly config: AppConfig;
  private readonly runtimeDir: string;
  private readonly state: StateStore;
  private queueInitPromise: Promise<void> | null = null;

  constructor(config: AppConfig) {
    this.config = config;
    this.runtimeDir = path.join(config.apiRoot, "runtime");
    this.state = new StateStore(this.runtimeDir);
  }

  private getPlayerSnapshot(): PlayerState {
    return this.state.getSnapshot().player;
  }

  private async ensureBootstrapQueue() {
    if (this.state.getSnapshot().player.queue.length > 0) {
      return;
    }

    if (!this.queueInitPromise) {
      this.queueInitPromise = (async () => {
        if (this.config.defaultPlaylistUseDailyRecommend) {
          const dailyQueue = await buildDailyRecommendedQueue(this.config, 20);
          if (dailyQueue.length > 0) {
            this.state.setQueue(dailyQueue, "bootstrap daily recommend");
            return;
          }
        }

        const fallback = fallbackQueue(this.config);
        this.state.setQueue(
          fallback,
          fallback.length > 0 ? "bootstrap local fallback queue" : "bootstrap queue empty"
        );
      })().finally(() => {
        this.queueInitPromise = null;
      });
    }

    await this.queueInitPromise;
  }

  async getBootstrap(): Promise<BootstrapResponse> {
    await this.ensureBootstrapQueue();

    return {
      app_name: "Claudio",
      tagline: "PWA player + local Node hub + multi API adapters",
      architecture: {
        player: "Web App / PWA",
        server: "Node.js Local Server",
        apis: ["Claude-compatible", "Netease", "Fish Audio", "OpenWeather", "Feishu", "UPnP"]
      },
      api_health: [
        {
          name: "claude",
          status: this.config.openaiApiKey ? "configured" : "mock",
          note: this.config.openaiModel
        },
        {
          name: "netease",
          status: "configured",
          note: this.config.neteaseBaseUrl
        },
        {
          name: "weather",
          status: this.config.openWeatherApiKey || this.config.amapApiKey ? "configured" : "mock",
          note: this.config.weatherLocationLabel
        },
        {
          name: "fishaudio",
          status: this.config.ttsApiKey ? "configured" : "disabled",
          note: this.config.ttsProvider
        },
        {
          name: "feishu",
          status: "mock",
          note: "adapter reserved"
        },
        {
          name: "upnp",
          status: "mock",
          note: "adapter reserved"
        }
      ]
    };
  }

  async getPlayerState() {
    await this.ensureBootstrapQueue();
    return this.getPlayerSnapshot();
  }

  async rebuildQueue(query: string) {
    const search = await searchTracks(this.config, query);
    const base = search.results;

    if (base.length === 0) {
      const fallback = fallbackQueue(this.config);
      this.state.setQueue(fallback, `query miss: ${query}`);
      return {
        query,
        queue: withPlaybackUrls(fallback),
        warning: this.config.musicUseLocalLibrary
          ? "query miss, fallback to local default queue"
          : "query miss, API source returned no playable tracks"
      };
    }

    if (this.config.musicUseLocalLibrary) {
      const localPool = listLocalTracks(this.config);
      const idSet = new Set(base.map((item) => item.track_id));

      for (const track of localPool) {
        if (base.length >= 20) {
          break;
        }
        if (!idSet.has(track.track_id)) {
          base.push(track);
          idSet.add(track.track_id);
        }
      }
    }

    this.state.setQueue(base, `queue rebuilt by query: ${query}`);

    return {
      query,
      queue: withPlaybackUrls(base)
    };
  }

  async resolveCurrentTrack() {
    const state = this.getPlayerSnapshot();
    const current = state.queue[state.current_index];

    if (!current) {
      return null;
    }

    const resolved = await resolveTrackStream(this.config, current);
    const nextQueue = [...state.queue];
    nextQueue[state.current_index] = resolved;
    this.state.setQueue(nextQueue, state.last_message || "resolved current track stream");
    this.state.setCurrentIndex(state.current_index);

    return resolved;
  }

  setCurrentIndex(index: number) {
    this.state.setCurrentIndex(index);
    return this.getPlayerSnapshot();
  }

  nextTrack() {
    this.state.nextTrack();
    return this.getPlayerSnapshot();
  }

  pause() {
    this.state.setPlayback(false);
    return this.getPlayerSnapshot();
  }

  async getTodayPlan(options?: { forceRefresh?: boolean; location?: ClientLocation }) {
    await this.ensureBootstrapQueue();

    const context = await buildContextWindow(this.config, {
      forceRefresh: options?.forceRefresh ?? false,
      location: options?.location
    });
    const plan = buildDayPlan(context, this.getPlayerSnapshot().queue);
    this.state.setPlan(plan);
    return plan;
  }

  async handleChat(message: string): Promise<ChatResponse> {
    await this.ensureBootstrapQueue();

    const trimmed = message.trim();
    const intent = routeIntent(trimmed);

    this.state.appendMessage("user", trimmed);
    this.state.setLastQuery(trimmed);

    if (intent.intent === "next") {
      this.state.nextTrack();
    }

    if (intent.intent === "pause") {
      this.state.setPlayback(false);
    }

    const context = await buildContextWindow(this.config, {
      forceRefresh: intent.intent === "plan"
    });

    if (intent.intent === "play" && intent.play_query) {
      await this.rebuildQueue(intent.play_query);
    }

    const { provider_label, decision } = await computeHostDecision({
      config: this.config,
      message: trimmed,
      intent,
      context,
      queue: this.getPlayerSnapshot().queue
    });

    const aiPlayQuery = decision.play_query?.trim();
    const shouldApplyAiPlayQuery =
      intent.intent !== "play" && typeof aiPlayQuery === "string" && aiPlayQuery.length > 0;

    if (shouldApplyAiPlayQuery) {
      await this.rebuildQueue(aiPlayQuery);
    }

    const latestState = this.getPlayerSnapshot();
    const plan = buildDayPlan(context, latestState.queue);
    this.state.setPlan(plan);

    this.state.appendMessage("assistant", decision.reply);

    const tts = await synthesizeSpeech(this.config, this.runtimeDir, decision.reply);

    return {
      provider_label,
      reply: tts.available && tts.file_url ? `${decision.reply}\n\n(语音: ${tts.file_url})` : decision.reply,
      intent,
      context,
      plan,
      state: this.getPlayerSnapshot()
    };
  }

  openLocalAudio(relativePath: string, rangeHeader?: string) {
    return createLocalAudioStream(this.config, relativePath, rangeHeader);
  }

  openTtsAudio(name: string) {
    return createTtsFileStream(this.runtimeDir, name);
  }
}
