import "./lib/env.js";

import Fastify from "fastify";
import cors from "@fastify/cors";

import { readConfig } from "./core/config.js";
import { LocalStationHub } from "./core/station.js";

const config = readConfig();
const station = new LocalStationHub(config);

const app = Fastify({
  logger: true
});

await app.register(cors, {
  origin: true
});

app.setErrorHandler((error, _request, reply) => {
  const message = error instanceof Error ? error.message : "internal server error";
  reply.code(500).send({
    message
  });
});

app.get("/api/health", async () => ({
  ok: true,
  service: "claudio-local-hub",
  timestamp: new Date().toISOString()
}));

app.get("/api/bootstrap", async () => station.getBootstrap());

app.get("/api/player/state", async () => station.getPlayerState());

app.post("/api/player/search", async (request, reply) => {
  const body = request.body as { query?: string } | undefined;
  const query = String(body?.query ?? "").trim();

  if (!query) {
    reply.code(400);
    return {
      message: "query is required"
    };
  }

  return station.rebuildQueue(query);
});

app.post("/api/player/select", async (request, reply) => {
  const body = request.body as { index?: number } | undefined;
  const index = Number(body?.index);

  if (!Number.isInteger(index)) {
    reply.code(400);
    return {
      message: "index must be an integer"
    };
  }

  return station.setCurrentIndex(index);
});

app.post("/api/player/next", async () => station.nextTrack());

app.post("/api/player/pause", async () => station.pause());

app.get("/api/player/current/resolve", async () => {
  const track = await station.resolveCurrentTrack();

  if (!track) {
    return {
      message: "queue is empty"
    };
  }

  return track;
});

app.get("/api/player/audio/file", async (request, reply) => {
  const pathParam = String((request.query as { path?: string })?.path ?? "").trim();

  if (!pathParam) {
    reply.code(400);
    return {
      message: "path is required"
    };
  }

  try {
    const file = station.openLocalAudio(pathParam, request.headers.range);

    reply
      .code(file.statusCode)
      .header("Accept-Ranges", "bytes")
      .header("Cache-Control", "no-cache")
      .header("Content-Length", String(file.contentLength))
      .type(file.contentType);

    if (file.contentRange) {
      reply.header("Content-Range", file.contentRange);
    }

    return reply.send(file.stream);
  } catch (error) {
    reply.code(404);
    return {
      message: "audio file unavailable",
      detail: error instanceof Error ? error.message : "unknown"
    };
  }
});

app.post("/api/chat", async (request, reply) => {
  const body = request.body as { message?: string } | undefined;
  const message = String(body?.message ?? "").trim();

  if (!message) {
    reply.code(400);
    return {
      message: "message is required"
    };
  }

  return station.handleChat(message);
});

app.get("/api/plan/today", async (request) => {
  const query = request.query as {
    forceRefresh?: string;
    lat?: string;
    lon?: string;
    locationLabel?: string;
  };

  const forceRefresh = ["1", "true", "yes", "on"].includes(String(query.forceRefresh ?? "").toLowerCase());
  const lat = Number(query.lat);
  const lon = Number(query.lon);
  const hasLocation = Number.isFinite(lat) && Number.isFinite(lon);

  return station.getTodayPlan({
    forceRefresh,
    location: hasLocation
      ? {
          latitude: lat,
          longitude: lon,
          label: query.locationLabel?.trim()
        }
      : undefined
  });
});

app.get("/api/tts/file", async (request, reply) => {
  const name = String((request.query as { name?: string })?.name ?? "").trim();

  if (!name) {
    reply.code(400);
    return {
      message: "name is required"
    };
  }

  try {
    const file = station.openTtsAudio(name);

    reply
      .code(200)
      .header("Cache-Control", "no-cache")
      .header("Content-Length", String(file.contentLength))
      .type(file.contentType);

    return reply.send(file.stream);
  } catch (error) {
    reply.code(404);
    return {
      message: "tts file unavailable",
      detail: error instanceof Error ? error.message : "unknown"
    };
  }
});

app.listen({
  host: "0.0.0.0",
  port: config.port
}).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
