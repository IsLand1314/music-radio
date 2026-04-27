import { spawn } from "node:child_process";

import {
  aiRecommendationPlanSchema,
  type ClientLocationContext,
  type MoodProfile,
  type MusicSearchResult,
  type RecommendationItem,
  type RecommenderStatus,
  type ScheduleContext,
  type WeatherContext
} from "@music-radio/domain";

import { type CatalogTrack, hasStrictPlayableSource, isVersionedTrackTitle } from "../data/catalog.js";
import { searchApiEnhancedTracksByQuery } from "./music-source.js";
import { requestOpenAiChatCompletion } from "./openai-compatible.js";
import { explainTracks, filterTracks, rankTracks, recallTracks } from "./recommendation.js";

type RecommendationRun = {
  recommendations: RecommendationItem[];
  recommender: RecommenderStatus;
  pipeline: {
    filteredCount: number;
    recalledCount: number;
    rankedCount: number;
  };
};

type RequestedMode = "auto" | "child_process" | "openai_compatible" | "rule_based";

type RecommendationContext = {
  weather?: WeatherContext;
  schedule?: ScheduleContext;
  location?: ClientLocationContext;
};

type RecommendationIntent = {
  texts: string[];
};
const recommendationQueueLimit = 30;

function normalizeText(input: string) {
  return input.replace(/[\s\-_,，。！？:：;；"'“”‘’()（）[\]【】{}<>\\/|]+/g, "").toLowerCase();
}

function dedupeByTrackIdentity(tracks: CatalogTrack[]): CatalogTrack[] {
  const seen = new Set<string>();
  const result: CatalogTrack[] = [];

  for (const track of tracks) {
    const key = `${normalizeText(track.title)}::${normalizeText(track.artist)}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(track);
  }

  return result;
}

function extractIntentKeywords(text: string): string[] {
  const keywords = new Set<string>();
  const trimmed = text.trim();

  if (!trimmed) {
    return [];
  }

  for (const match of trimmed.matchAll(/《([^《》]{1,40})》/g)) {
    const value = (match[1] ?? "").trim();

    if (value) {
      keywords.add(value);
    }
  }

  for (const match of trimmed.matchAll(/(?:给我|帮我|请|麻烦)?(?:播放|放|播|点歌|点播|来|听|想听)\s*(?:一下|一首|首|下)?\s*([^\s，。！？,.!?:：；;]+)/g)) {
    const value = (match[1] ?? "").trim();

    if (value) {
      keywords.add(value);
    }
  }

  for (const token of trimmed.split(/[\s，。！？,.!?:：；;、/\\|]+/)) {
    const value = token.trim();

    if (value.length >= 2) {
      keywords.add(value);
    }
  }

  return [...keywords];
}

function buildIntentFromTexts(texts: string[]): RecommendationIntent | null {
  const normalizedTexts = texts.map((item) => item.trim()).filter(Boolean);

  if (normalizedTexts.length === 0) {
    return null;
  }

  return {
    texts: normalizedTexts
  };
}

function findIntentTracks(catalog: CatalogTrack[], intent?: RecommendationIntent | null) {
  if (!intent || intent.texts.length === 0) {
    return {
      tracks: [] as CatalogTrack[],
      note: ""
    };
  }

  const normalizedTexts = intent.texts.map((text) => normalizeText(text)).filter((text) => text.length > 0);
  const rawKeywords = intent.texts.flatMap((text) => extractIntentKeywords(text));
  const normalizedKeywords = rawKeywords.map((item) => normalizeText(item)).filter((item) => item.length >= 2);

  if (normalizedTexts.length === 0 && normalizedKeywords.length === 0) {
    return {
      tracks: [] as CatalogTrack[],
      note: ""
    };
  }

  const scored = catalog
    .map((track) => {
      const normalizedTitle = normalizeText(track.title);
      const normalizedArtist = normalizeText(track.artist);
      const normalizedSearchKeyword = normalizeText(track.sourceHints.search_keyword);
      const normalizedLocalHint = normalizeText(track.sourceHints.local_file_hint ?? "");
      let score = 0;

      for (const text of normalizedTexts) {
        if (text.includes(normalizedTitle)) {
          score += 120;
        }

        if (text.includes(normalizedTitle) && text.includes(normalizedArtist)) {
          score += 50;
        }
      }

      for (const keyword of normalizedKeywords) {
        if (keyword === normalizedTitle) {
          score += 100;
          continue;
        }

        if (normalizedTitle.includes(keyword) || keyword.includes(normalizedTitle)) {
          score += 60;
          continue;
        }

        if (normalizedSearchKeyword.includes(keyword) || normalizedLocalHint.includes(keyword)) {
          score += 35;
        }
      }

      return {
        track,
        score
      };
    })
    .filter((item) => item.score >= 100)
    .sort((left, right) => right.score - left.score);

  const prioritizedTracks = dedupeByTrackIdentity(scored.map((item) => item.track)).slice(0, 5);

  if (prioritizedTracks.length === 0) {
    return {
      tracks: [] as CatalogTrack[],
      note: ""
    };
  }

  const titlePreview = prioritizedTracks.map((track) => `《${track.title}》`).join("、");

  return {
    tracks: prioritizedTracks,
    note: `已按对话关键词优先命中 ${titlePreview}。`
  };
}

function buildMoodPlaylistQuery(mood: MoodProfile, context?: RecommendationContext) {
  const base =
    mood.mood_label === "calm"
      ? "华语 放松 治愈 夜晚"
      : mood.mood_label === "energized"
        ? "华语 通勤 提神 动感"
        : "华语 专注 工作 学习";
  const weatherTag = context?.weather?.condition
    ? /雨|雪|雷|雾/.test(context.weather.condition)
      ? "雨天"
      : /晴|阳/.test(context.weather.condition)
        ? "晴天"
        : ""
    : "";
  const scheduleTag = context?.schedule?.next_event?.slice(0, 8) ?? "";

  return [base, weatherTag, scheduleTag].filter(Boolean).join(" ");
}

function mapExternalTrackToCatalogTrack(input: {
  track: MusicSearchResult;
  mood: MoodProfile;
}): CatalogTrack {
  const subMoodTags = input.mood.sub_moods.slice(0, 2);

  return {
    id: `netease-${input.track.track_id}`,
    title: input.track.title,
    artist: input.track.artist,
    album: input.track.album,
    moods: [...new Set([input.mood.mood_label, ...subMoodTags])],
    energy: input.mood.energy_expectation,
    tags: ["api-enhanced", "mood-playlist", input.mood.mood_label],
    talkingPoints: `来自 api-enhanced 的实时候选，按当前氛围补充歌单：${input.track.title} - ${input.track.artist}。`,
    playlistName: "api-enhanced 氛围歌单",
    sourceHints: {
      search_keyword: `${input.track.title} ${input.track.artist}`.trim(),
      preferred_sources: ["netease"],
      netease_song_id: input.track.track_id,
      netease_song_id_status: "verified"
    }
  };
}

async function enrichCatalogWithApiEnhanced(
  catalog: CatalogTrack[],
  mood: MoodProfile,
  context?: RecommendationContext,
  intent?: RecommendationIntent | null
) {
  const mode = (process.env.EXTERNAL_MUSIC_MODE ?? "").trim().toLowerCase();

  if (mode !== "api_enhanced_search") {
    return {
      catalog,
      externalAdded: 0,
      intentExternalAdded: 0
    };
  }

  const moodQuery = buildMoodPlaylistQuery(mood, context);
  const intentQueries: string[] = [];
  const seenIntentQueries = new Set<string>();

  for (const text of intent?.texts ?? []) {
    for (const keyword of extractIntentKeywords(text)) {
      const trimmed = keyword.trim();

      if (trimmed.length < 2 || trimmed.length > 40) {
        continue;
      }

      const normalized = normalizeText(trimmed);

      if (normalized.length < 2 || seenIntentQueries.has(normalized)) {
        continue;
      }

      seenIntentQueries.add(normalized);
      intentQueries.push(trimmed);

      if (intentQueries.length >= 5) {
        break;
      }
    }

    if (intentQueries.length >= 5) {
      break;
    }
  }
  const queryItems = [
    {
      query: moodQuery,
      isIntent: false
    },
    ...intentQueries.map((query) => ({
      query,
      isIntent: true
    }))
  ]
    .filter((item) => item.query.trim().length > 0)
    .filter((item, index, all) => {
      const normalized = normalizeText(item.query);

      return (
        normalized.length > 0 &&
        all.findIndex((candidate) => normalizeText(candidate.query) === normalized) === index
      );
    });

  try {
    const queryResults = await Promise.all(
      queryItems.map(async (item) => ({
        ...item,
        results: await searchApiEnhancedTracksByQuery({
          query: item.query,
          limit: recommendationQueueLimit
        })
      }))
    );
    const externalResults = queryResults.flatMap((item) => item.results);

    if (externalResults.length === 0) {
      return {
        catalog,
        externalAdded: 0,
        intentExternalAdded: 0
      };
    }

    const existingKeys = new Set(catalog.map((track) => `${normalizeText(track.title)}::${normalizeText(track.artist)}`));
    const appended: CatalogTrack[] = [];
    let intentExternalAdded = 0;

    for (const bucket of queryResults) {
      for (const item of bucket.results) {
        const key = `${normalizeText(item.title)}::${normalizeText(item.artist)}`;

        if (existingKeys.has(key) || isVersionedTrackTitle(item.title)) {
          continue;
        }

        existingKeys.add(key);
        appended.push(
          mapExternalTrackToCatalogTrack({
            track: item,
            mood
          })
        );

        if (bucket.isIntent) {
          intentExternalAdded += 1;
        }
      }
    }

    return {
      catalog: appended.length > 0 ? [...catalog, ...appended] : catalog,
      externalAdded: appended.length,
      intentExternalAdded
    };
  } catch {
    return {
      catalog,
      externalAdded: 0,
      intentExternalAdded: 0
    };
  }
}

function getRequestedMode(): RequestedMode {
  const value = process.env.AI_RECOMMENDER_MODE;

  if (
    value === "child_process" ||
    value === "openai_compatible" ||
    value === "rule_based" ||
    value === "auto"
  ) {
    return value;
  }

  return "auto";
}

function buildPipelineBase(
  catalog: CatalogTrack[],
  mood: MoodProfile,
  options?: {
    intentTracks?: CatalogTrack[];
  }
) {
  const intentTracks = (options?.intentTracks ?? []).filter(hasStrictPlayableSource);
  const intentTrackIds = new Set(intentTracks.map((track) => track.id));
  const filtered = filterTracks(catalog, mood).filter(hasStrictPlayableSource);
  const recalled = recallTracks(filtered, mood).filter(hasStrictPlayableSource);
  const rankingInput = recalled.length > 0 ? recalled : filtered;
  const mergedRankingInput = [
    ...intentTracks,
    ...rankingInput.filter((track) => !intentTrackIds.has(track.id))
  ];
  const ranked = rankTracks(mergedRankingInput, mood)
    .filter((track) => !isVersionedTrackTitle(track.title) && hasStrictPlayableSource(track))
    .sort((left, right) => {
      const leftIntent = intentTrackIds.has(left.id) ? 1 : 0;
      const rightIntent = intentTrackIds.has(right.id) ? 1 : 0;

      if (leftIntent !== rightIntent) {
        return rightIntent - leftIntent;
      }

      return right.score - left.score;
    });

  return {
    filtered,
    recalled,
    ranked,
    pipeline: {
      filteredCount: filtered.length,
      recalledCount: recalled.length,
      rankedCount: ranked.length
    }
  };
}

function createRuleBasedRecommendation(
  catalog: CatalogTrack[],
  mood: MoodProfile,
  options?: {
    requestedMode?: RequestedMode;
    fallbackUsed?: boolean;
    note?: string;
    intentTracks?: CatalogTrack[];
  }
): RecommendationRun {
  const base = buildPipelineBase(catalog, mood, {
    intentTracks: options?.intentTracks
  });
  const recommendations = ensureIntentTrackFirst({
    recommendations: explainTracks(base.ranked, mood),
    mood,
    intentTracks: options?.intentTracks ?? []
  });

  return {
    recommendations,
    recommender: {
      requested_mode: options?.requestedMode ?? getRequestedMode(),
      active_mode: "rule_based",
      fallback_used: options?.fallbackUsed ?? false,
      provider_label: "内置规则编排",
      note: options?.note ?? "当前没有可用模型配置，已回退到内置规则推荐。"
    },
    pipeline: base.pipeline
  };
}

function buildPlannerPrompt(
  mood: MoodProfile,
  candidates: CatalogTrack[],
  context?: RecommendationContext
): string {
  return [
    "You are the music-radio recommendation planner.",
    "Return JSON only.",
    "You must choose original full songs from the provided catalog candidates.",
    "Never choose snippets, DJ versions, cover versions, piano versions, or same-title different-artist tracks.",
    "Use the listener context when it is available: city, weather, schedule, and time zone should influence the fit of the choice.",
    "Prefer songs that can really be played now.",
    "You can return up to 30 selected_track_ids.",
    "Schema:",
    '{"selected_track_ids":["id1","id2","..."],"planner_summary":"...", "confidence":0.0}',
    `Mood profile: ${JSON.stringify(mood)}`,
    `Listener context: ${JSON.stringify({
      weather: context?.weather
        ? {
            location: context.weather.location,
            condition: context.weather.condition,
            temperature_c: context.weather.temperature_c,
            provider: context.weather.provider
          }
        : undefined,
      schedule: context?.schedule
        ? {
            summary: context.schedule.summary,
            next_event: context.schedule.next_event,
            entry_count: context.schedule.entry_count
          }
        : undefined,
      location: context?.location
        ? {
            label: context.location.label,
            timezone: context.location.timezone,
            source: context.location.source
          }
        : undefined
    })}`,
    `Candidates: ${JSON.stringify(
      candidates.map((track) => ({
        track_id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        playlist_name: track.playlistName,
        tags: track.tags,
        talking_points: track.talkingPoints,
        has_verified_netease_id: track.sourceHints.netease_song_id_status === "verified",
        has_local_hint: Boolean(track.sourceHints.local_file_hint)
      }))
    )}`
  ].join("\n");
}

function parsePlannerPlanFromContent(rawContent: string) {
  const trimmed = rawContent.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const content = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return aiRecommendationPlanSchema.parse(JSON.parse(content));
  } catch {
    const objectMatch = content.match(/\{[\s\S]*\}/);

    if (!objectMatch) {
      throw new Error("AI 编排输出不是合法 JSON。");
    }

    return aiRecommendationPlanSchema.parse(JSON.parse(objectMatch[0]));
  }
}

async function runChildProcessPlanner(
  mood: MoodProfile,
  candidates: CatalogTrack[],
  context?: RecommendationContext
): Promise<ReturnType<typeof aiRecommendationPlanSchema.parse>> {
  const command = process.env.AI_RECOMMENDER_COMMAND?.trim();

  if (!command) {
    throw new Error("AI_RECOMMENDER_COMMAND 尚未配置");
  }

  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      cwd: process.cwd(),
      shell: true,
      stdio: ["pipe", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });

    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });

    child.on("error", (error) => {
      reject(error);
    });

    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `child process exited with code ${code}`));
        return;
      }

      try {
        resolve(aiRecommendationPlanSchema.parse(JSON.parse(stdout.trim())));
      } catch (error) {
        reject(error);
      }
    });

    child.stdin.write(buildPlannerPrompt(mood, candidates, context));
    child.stdin.end();
  });
}

async function runOpenAiCompatiblePlanner(
  mood: MoodProfile,
  candidates: CatalogTrack[],
  context?: RecommendationContext
): Promise<{
  plan: ReturnType<typeof aiRecommendationPlanSchema.parse>;
  providerLabel: string;
}> {
  const { config, content } = await requestOpenAiChatCompletion({
    temperature: 0.2,
    maxTokens: 420,
    responseFormat: {
      type: "json_object"
    },
    messages: [
      {
        role: "system",
        content:
          "You are the music-radio recommendation planner. Output JSON only and follow the provided schema exactly."
      },
      {
        role: "user",
        content: buildPlannerPrompt(mood, candidates, context)
      }
    ]
  });

  return {
    plan: parsePlannerPlanFromContent(content),
    providerLabel: config.providerLabel
  };
}

function hydratePlanSelections(
  baseCatalog: CatalogTrack[],
  mood: MoodProfile,
  selectedTrackIds: string[]
): RecommendationItem[] {
  const selectedTracks = selectedTrackIds
    .map((trackId) => baseCatalog.find((item) => item.id === trackId))
    .filter((item): item is CatalogTrack => Boolean(item));

  const selectedRecommendations = explainTracks(
    rankTracks(selectedTracks, mood).filter((track) => hasStrictPlayableSource(track)),
    mood
  );
  const fallbackRecommendations = explainTracks(
    rankTracks(baseCatalog, mood).filter((track) => hasStrictPlayableSource(track)),
    mood
  );
  const merged: RecommendationItem[] = [];
  const seen = new Set<string>();

  for (const item of [...selectedRecommendations, ...fallbackRecommendations]) {
    if (seen.has(item.track_id)) {
      continue;
    }

    seen.add(item.track_id);
    merged.push(item);
  }

  return merged.slice(0, recommendationQueueLimit);
}

function ensureIntentTrackFirst(input: {
  recommendations: RecommendationItem[];
  mood: MoodProfile;
  intentTracks: CatalogTrack[];
}) {
  if (input.intentTracks.length === 0 || input.recommendations.length === 0) {
    return input.recommendations;
  }

  const intentTop = explainTracks(rankTracks(input.intentTracks, input.mood), input.mood)[0];

  if (!intentTop) {
    return input.recommendations;
  }

  if (input.recommendations[0]?.track_id === intentTop.track_id) {
    return input.recommendations;
  }

  const rest = input.recommendations.filter((item) => item.track_id !== intentTop.track_id);

  return [intentTop, ...rest].slice(0, recommendationQueueLimit);
}

export async function runRecommendationEngine(
  catalog: CatalogTrack[],
  mood: MoodProfile,
  options?: {
    context?: RecommendationContext;
    intentTexts?: string[];
  }
): Promise<RecommendationRun> {
  const requestedMode = getRequestedMode();
  const context = options?.context;
  const intent = buildIntentFromTexts(options?.intentTexts ?? []);
  const enrichment = await enrichCatalogWithApiEnhanced(catalog, mood, context, intent);
  const enrichedCatalog = enrichment.catalog;
  const intentMatches = findIntentTracks(enrichedCatalog, intent);
  const intentEnrichmentNote =
    enrichment.intentExternalAdded > 0
      ? `已按点歌关键词从 api-enhanced 补充 ${enrichment.intentExternalAdded} 首。`
      : "";
  const enrichmentNote =
    enrichment.externalAdded > 0
      ? `已按当前氛围补充 api-enhanced 候选 ${enrichment.externalAdded} 首。`
      : "";
  const base = buildPipelineBase(enrichedCatalog, mood, {
    intentTracks: intentMatches.tracks
  });
  const plannerCandidates = base.ranked.slice(0, recommendationQueueLimit);
  const contextualNote = [intentMatches.note, intentEnrichmentNote, enrichmentNote].filter(Boolean).join(" ");

  if (plannerCandidates.length === 0) {
    return createRuleBasedRecommendation(enrichedCatalog, mood, {
      requestedMode,
      fallbackUsed: requestedMode !== "rule_based",
      note: ["候选歌单为空，已回退到规则模式。", contextualNote].filter(Boolean).join(" "),
      intentTracks: intentMatches.tracks
    });
  }

  const attemptChildProcess = requestedMode === "auto" || requestedMode === "child_process";
  const attemptOpenAi = requestedMode === "auto" || requestedMode === "openai_compatible";

  try {
    if (attemptChildProcess) {
      const plan = await runChildProcessPlanner(mood, plannerCandidates, context);
      const recommendations = ensureIntentTrackFirst({
        recommendations: hydratePlanSelections(plannerCandidates, mood, plan.selected_track_ids),
        mood,
        intentTracks: intentMatches.tracks
      });

      if (recommendations.length > 0) {
        return {
          recommendations,
          recommender: {
            requested_mode: requestedMode,
            active_mode: "child_process",
            fallback_used: requestedMode !== "child_process",
            provider_label: "子进程编排器",
            note: [plan.planner_summary, contextualNote].filter(Boolean).join(" ")
          },
          pipeline: base.pipeline
        };
      }
    }
  } catch (error) {
    if (requestedMode === "child_process") {
      return createRuleBasedRecommendation(enrichedCatalog, mood, {
        requestedMode,
        fallbackUsed: true,
        note: [error instanceof Error ? error.message : "子进程编排失败", contextualNote]
          .filter(Boolean)
          .join(" "),
        intentTracks: intentMatches.tracks
      });
    }
  }

  try {
    if (attemptOpenAi) {
      const aiResult = await runOpenAiCompatiblePlanner(mood, plannerCandidates, context);
      const recommendations = ensureIntentTrackFirst({
        recommendations: hydratePlanSelections(plannerCandidates, mood, aiResult.plan.selected_track_ids),
        mood,
        intentTracks: intentMatches.tracks
      });

      if (recommendations.length > 0) {
        return {
          recommendations,
          recommender: {
            requested_mode: requestedMode,
            active_mode: "openai_compatible",
            fallback_used: requestedMode !== "openai_compatible",
            provider_label: aiResult.providerLabel,
            note: [aiResult.plan.planner_summary, contextualNote].filter(Boolean).join(" ")
          },
          pipeline: base.pipeline
        };
      }
    }
  } catch (error) {
    if (requestedMode === "openai_compatible") {
      return createRuleBasedRecommendation(enrichedCatalog, mood, {
        requestedMode,
        fallbackUsed: true,
        note: [error instanceof Error ? error.message : "OpenAI 兼容编排失败", contextualNote]
          .filter(Boolean)
          .join(" "),
        intentTracks: intentMatches.tracks
      });
    }
  }

  return createRuleBasedRecommendation(enrichedCatalog, mood, {
    requestedMode,
    fallbackUsed: requestedMode !== "rule_based",
    note:
      requestedMode === "auto"
        ? [
            "优先尝试子进程编排，其次尝试 OpenAI 兼容模式；当前没有可用模型配置，所以自动回退到规则模式。",
            contextualNote
          ]
            .filter(Boolean)
            .join(" ")
        : ["当前所选模型模式尚未完成配置，所以自动回退到规则模式。", contextualNote]
            .filter(Boolean)
            .join(" "),
    intentTracks: intentMatches.tracks
  });
}
