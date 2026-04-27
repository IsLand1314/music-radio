import "./lib/env.js";

import Fastify from "fastify";
import cors from "@fastify/cors";
import {
  chatTurnRequestSchema,
  chatTurnResponseSchema,
  stationPlanResponseSchema,
  stationRuntimeResponseSchema,
  stationContextRequestSchema,
  weatherDebugResponseSchema,
  bootstrapResponseSchema,
  journalEntryMutationSchema,
  journalResponseSchema,
  localMusicFileRequestSchema,
  moodPresets,
  musicPlaybackRequestSchema,
  musicPlaybackResponseSchema,
  musicProviderStatusSchema,
  musicSearchRequestSchema,
  musicSearchResponseSchema,
  neteaseAuthStatusSchema,
  neteasePlaylistImportRequestSchema,
  neteasePlaylistImportResponseSchema,
  neteasePlaylistListResponseSchema,
  neteaseQrLoginCheckRequestSchema,
  neteaseQrLoginCheckResponseSchema,
  neteaseQrLoginStartResponseSchema,
  recommendResponseSchema,
  resolveMoodProfile,
  type ClientLocationContext,
  type StationContextRequest
} from "@music-radio/domain";

import { loadCatalog } from "./data/catalog.js";
import {
  createLocalMusicFileStream,
  getMusicProviderStatus,
  resolveMusicPlayback,
  searchMusicSources
} from "./lib/music-source.js";
import {
  checkNeteaseQrLogin,
  clearNeteaseSession,
  getNeteaseAuthStatus,
  importNeteasePlaylist,
  listNeteaseUserPlaylists,
  startNeteaseQrLogin
} from "./lib/netease-account.js";
import { runRecommendationEngine } from "./lib/ai-recommender.js";
import {
  createJournalEntry,
  deleteJournalEntry,
  listJournalEntries,
  updateJournalEntry
} from "./lib/personal-journal.js";
import { buildStationPlan } from "./lib/station-planner.js";
import { buildStationRuntime } from "./lib/host-runtime.js";
import { generateChatTurn } from "./lib/chat-host.js";
import { generateRadioScript } from "./lib/script.js";
import { getStationAdapterBundle, getWeatherDebugInfo } from "./lib/station-adapters.js";
import { createTtsFileStream } from "./lib/tts-adapter.js";
import { logError, logInfo } from "./lib/runtime-log.js";

const app = Fastify({
  logger: true
});

await app.register(cors, {
  origin: true
});

app.setErrorHandler((error, request, reply) => {
  const normalizedError = error instanceof Error ? error : new Error(String(error));

  logError("Unhandled API error.", {
    method: request.method,
    url: request.url,
    message: normalizedError.message,
    stack: normalizedError.stack
  });

  reply.code(500).send({
    message: "Internal server error"
  });
});

app.get("/api/health", async () => ({
  ok: true,
  service: "music-radio-api"
}));

app.get("/api/bootstrap", async () => {
  return bootstrapResponseSchema.parse({
    appName: "music-radio",
    tagline:
      "Local AI radio host for mood-driven playlists, radio talk breaks, and local-first playback.",
    moodPresets
  });
});

function toRequestContext(input: StationContextRequest) {
  return {
    latitude: input.latitude,
    longitude: input.longitude,
    timezone: input.timezone
  };
}

function buildLocationContext(
  input: StationContextRequest,
  label?: string
): ClientLocationContext | undefined {
  if (
    typeof input.latitude !== "number" &&
    typeof input.longitude !== "number" &&
    !input.timezone &&
    !label
  ) {
    return undefined;
  }

  return {
    source:
      typeof input.latitude === "number" && typeof input.longitude === "number"
        ? "browser_geolocation"
        : input.timezone
          ? "timezone_only"
          : "none",
    latitude: input.latitude,
    longitude: input.longitude,
    timezone: input.timezone,
    label
  };
}

function collectIntentTexts(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const trimmed = (value ?? "").trim();

    if (!trimmed || seen.has(trimmed)) {
      continue;
    }

    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}

async function buildRecommendationState(
  input: StationContextRequest,
  options?: {
    intentTexts?: string[];
  }
) {
  const requestContext = toRequestContext(input);
  const moodProfile = resolveMoodProfile(input);
  const adapterBundle = await getStationAdapterBundle({
    requestContext
  });
  const intentTexts = collectIntentTexts(options?.intentTexts ?? [input.freeText]);
  const result = await runRecommendationEngine(loadCatalog(), moodProfile, {
    context: {
      weather: adapterBundle.weather,
      schedule: adapterBundle.schedule,
      location: buildLocationContext(input, adapterBundle.weather.location)
    },
    intentTexts
  });

  return {
    adapterBundle,
    moodProfile,
    requestContext,
    result
  };
}

function buildRecommendResponseFromState(state: Awaited<ReturnType<typeof buildRecommendationState>>) {
  const topRecommendation = state.result.recommendations[0];

  if (!topRecommendation) {
    return null;
  }

  return recommendResponseSchema.parse({
    moodProfile: state.moodProfile,
    recommendations: state.result.recommendations,
    radioScript: generateRadioScript(topRecommendation, state.moodProfile),
    recommender: state.result.recommender,
    pipeline: state.result.pipeline
  });
}

app.get("/api/music/provider/status", async () => {
  return musicProviderStatusSchema.parse(await getMusicProviderStatus());
});

app.get("/api/music/netease/account", async () => {
  return neteaseAuthStatusSchema.parse(await getNeteaseAuthStatus());
});

app.post("/api/music/netease/login/qr/start", async () => {
  return neteaseQrLoginStartResponseSchema.parse(await startNeteaseQrLogin());
});

app.get("/api/music/netease/login/qr/check", async (request, reply) => {
  const parsedQuery = neteaseQrLoginCheckRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid QR login query",
      issues: parsedQuery.error.issues
    };
  }

  return neteaseQrLoginCheckResponseSchema.parse(await checkNeteaseQrLogin(parsedQuery.data.key));
});

app.post("/api/music/netease/logout", async () => {
  clearNeteaseSession();
  return neteaseAuthStatusSchema.parse(await getNeteaseAuthStatus());
});

app.get("/api/music/netease/playlists", async () => {
  return neteasePlaylistListResponseSchema.parse(await listNeteaseUserPlaylists());
});

app.post("/api/music/netease/playlists/import", async (request, reply) => {
  const parsedBody = neteasePlaylistImportRequestSchema.safeParse(request.body);

  if (!parsedBody.success) {
    reply.code(400);
    return {
      message: "Invalid Netease playlist import body",
      issues: parsedBody.error.issues
    };
  }

  try {
    return neteasePlaylistImportResponseSchema.parse(
      await importNeteasePlaylist(parsedBody.data.playlist_id)
    );
  } catch (error) {
    reply.code(400);
    return {
      message: error instanceof Error ? error.message : "Netease playlist import failed"
    };
  }
});

app.get("/api/station/weather/debug", async (request, reply) => {
  const rawQuery = request.query as Record<string, unknown>;
  const parsedQuery = stationContextRequestSchema.safeParse(rawQuery);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid weather debug query",
      issues: parsedQuery.error.issues
    };
  }
  const forceRefreshRaw = String(rawQuery.refresh ?? "").trim().toLowerCase();
  const forceRefresh =
    forceRefreshRaw === "1" ||
    forceRefreshRaw === "true" ||
    forceRefreshRaw === "yes" ||
    forceRefreshRaw === "refresh";

  const { latitude, longitude, timezone } = parsedQuery.data;
  return weatherDebugResponseSchema.parse(
    await getWeatherDebugInfo({
      forceRefresh,
      requestContext: {
        latitude,
        longitude,
        timezone
      }
    })
  );
});

app.get("/api/station/journal", async () => {
  return journalResponseSchema.parse(listJournalEntries());
});

app.post("/api/station/journal/entries", async (request, reply) => {
  const parsedBody = journalEntryMutationSchema.safeParse(request.body);

  if (!parsedBody.success) {
    reply.code(400);
    return {
      message: "Invalid journal entry body",
      issues: parsedBody.error.issues
    };
  }

  return journalResponseSchema.parse(createJournalEntry(parsedBody.data));
});

app.put("/api/station/journal/entries/:entryId", async (request, reply) => {
  const entryId = String((request.params as { entryId?: string })?.entryId ?? "").trim();
  const parsedBody = journalEntryMutationSchema.safeParse(request.body);

  if (!entryId) {
    reply.code(400);
    return {
      message: "Missing journal entry id"
    };
  }

  if (!parsedBody.success) {
    reply.code(400);
    return {
      message: "Invalid journal entry body",
      issues: parsedBody.error.issues
    };
  }

  try {
    return journalResponseSchema.parse(updateJournalEntry(entryId, parsedBody.data));
  } catch (error) {
    reply.code(404);
    return {
      message: error instanceof Error ? error.message : "journal entry not found"
    };
  }
});

app.delete("/api/station/journal/entries/:entryId", async (request, reply) => {
  const entryId = String((request.params as { entryId?: string })?.entryId ?? "").trim();

  if (!entryId) {
    reply.code(400);
    return {
      message: "Missing journal entry id"
    };
  }

  try {
    return journalResponseSchema.parse(deleteJournalEntry(entryId));
  } catch (error) {
    reply.code(404);
    return {
      message: error instanceof Error ? error.message : "journal entry not found"
    };
  }
});

app.get("/api/station/plan/today", async (request, reply) => {
  const parsedQuery = stationContextRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid station plan query",
      issues: parsedQuery.error.issues
    };
  }

  const state = await buildRecommendationState(parsedQuery.data);

  return stationPlanResponseSchema.parse(
    await buildStationPlan({
      mood: state.moodProfile,
      recommendations: state.result.recommendations,
      adapterBundle: state.adapterBundle,
      requestContext: state.requestContext
    })
  );
});

app.get("/api/station/runtime/today", async (request, reply) => {
  const parsedQuery = stationContextRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid station runtime query",
      issues: parsedQuery.error.issues
    };
  }

  const state = await buildRecommendationState(parsedQuery.data);
  const plan = await buildStationPlan({
    mood: state.moodProfile,
    recommendations: state.result.recommendations,
    adapterBundle: state.adapterBundle,
    requestContext: state.requestContext
  });

  return stationRuntimeResponseSchema.parse(
    await buildStationRuntime({
      plan,
      recommendations: state.result.recommendations
    })
  );
});

app.get("/api/music/search", async (request, reply) => {
  const parsedQuery = musicSearchRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid query",
      issues: parsedQuery.error.issues
    };
  }

  const searchResult = await searchMusicSources(parsedQuery.data);
  return musicSearchResponseSchema.parse(searchResult);
});

app.get("/api/music/playback/resolve", async (request, reply) => {
  const parsedQuery = musicPlaybackRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid playback query",
      issues: parsedQuery.error.issues
    };
  }

  return musicPlaybackResponseSchema.parse(await resolveMusicPlayback(parsedQuery.data));
});

app.get("/api/station/tts/file", async (request, reply) => {
  const parsedQuery = localMusicFileRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid TTS file query",
      issues: parsedQuery.error.issues
    };
  }

  try {
    const fileResponse = await createTtsFileStream({
      name: parsedQuery.data.path
    });

    reply
      .code(200)
      .header("Cache-Control", "no-cache")
      .header("Content-Length", String(fileResponse.contentLength))
      .type(fileResponse.contentType);

    return reply.send(fileResponse.stream);
  } catch (error) {
    reply.code(404);
    return {
      message: "TTS audio file unavailable",
      detail: error instanceof Error ? error.message : "unknown error"
    };
  }
});

app.get("/api/music/playback/file", async (request, reply) => {
  const parsedQuery = localMusicFileRequestSchema.safeParse(request.query);

  if (!parsedQuery.success) {
    reply.code(400);
    return {
      message: "Invalid local file query",
      issues: parsedQuery.error.issues
    };
  }

  try {
    const fileResponse = await createLocalMusicFileStream({
      relativePath: parsedQuery.data.path,
      rangeHeader: request.headers.range
    });

    reply
      .code(fileResponse.statusCode)
      .header("Accept-Ranges", "bytes")
      .header("Cache-Control", "no-cache")
      .header("Content-Length", String(fileResponse.contentLength))
      .type(fileResponse.contentType);

    if (fileResponse.contentRange) {
      reply.header("Content-Range", fileResponse.contentRange);
    }

    return reply.send(fileResponse.stream);
  } catch (error) {
    reply.code(404);
    return {
      message: "Local audio file unavailable",
      detail: error instanceof Error ? error.message : "unknown error"
    };
  }
});

app.post("/api/chat", async (request, reply) => {
  const parsedBody = chatTurnRequestSchema.safeParse(request.body);

  if (!parsedBody.success) {
    reply.code(400);
    return {
      message: "Invalid chat request body",
      issues: parsedBody.error.issues
    };
  }

  const recommendationInput = {
    ...parsedBody.data,
    freeText: parsedBody.data.freeText ?? parsedBody.data.message
  };
  const state = await buildRecommendationState(recommendationInput, {
    intentTexts: collectIntentTexts([
      parsedBody.data.message,
      recommendationInput.freeText,
      ...parsedBody.data.history
        .filter((item) => item.role === "user")
        .map((item) => item.text)
    ])
  });
  const recommendation = buildRecommendResponseFromState(state);

  if (!recommendation) {
    reply.code(404);
    return {
      message: "No recommendation available"
    };
  }

  try {
    return chatTurnResponseSchema.parse({
      ...(await generateChatTurn({
        message: parsedBody.data.message,
        trigger: parsedBody.data.trigger,
        history: parsedBody.data.history,
        recommendation,
        weather: state.adapterBundle.weather,
        schedule: state.adapterBundle.schedule,
        location: buildLocationContext(recommendationInput, state.adapterBundle.weather.location)
      })),
      recommendation
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const isHostOffline = detail.includes("HOST_CHAT_OFFLINE");

    logError("Chat endpoint failed.", {
      trigger: parsedBody.data.trigger,
      message_preview: parsedBody.data.message.slice(0, 80),
      detail
    });

    reply.code(isHostOffline ? 503 : 500);
    return {
      message: isHostOffline
        ? "主持人已下线，当前无法回复。请先重新配置 AI（apps/api/.env.local 或 config.json）后重试。"
        : "AI 主播暂时不可用，请稍后重试。"
    };
  }
});

app.post("/api/recommend", async (request, reply) => {
  const parsedBody = stationContextRequestSchema.safeParse(request.body);

  if (!parsedBody.success) {
    reply.code(400);
    return {
      message: "Invalid request body",
      issues: parsedBody.error.issues
    };
  }

  const state = await buildRecommendationState(parsedBody.data);
  const response = buildRecommendResponseFromState(state);

  if (!response) {
    reply.code(404);
    return {
      message: "No recommendation available"
    };
  }

  return response;
});

const port = Number(process.env.PORT ?? 3001);

logInfo("Starting music-radio API.", {
  port
});

app.listen({
  host: "0.0.0.0",
  port
}).catch((error) => {
  logError("API startup failed.", error);
  app.log.error(error);
  process.exit(1);
});
