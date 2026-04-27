import type { MoodProfile, RecommendationItem } from "@music-radio/domain";

import type { CatalogTrack } from "../data/catalog.js";

type RankedTrack = CatalogTrack & {
  score: number;
};
const recommendationQueueLimit = 30;

function normalizeTag(input: string) {
  return input.trim().toLowerCase();
}

function buildMoodSignals(mood: MoodProfile) {
  return new Set([mood.mood_label, ...mood.sub_moods].map((item) => normalizeTag(item)));
}

function hasMoodSignal(track: CatalogTrack, moodSignals: Set<string>) {
  return [...track.moods, ...track.tags].some((item) => moodSignals.has(normalizeTag(item)));
}

export function filterTracks(catalog: CatalogTrack[], mood: MoodProfile): CatalogTrack[] {
  return catalog.filter((track) => {
    if (mood.energy_expectation === "low") {
      return track.energy !== "high";
    }

    if (mood.energy_expectation === "high") {
      return track.energy !== "low" || track.moods.includes("energized");
    }

    return true;
  });
}

export function recallTracks(catalog: CatalogTrack[], mood: MoodProfile): CatalogTrack[] {
  const moodSignals = buildMoodSignals(mood);

  return catalog
    .filter((track) => hasMoodSignal(track, moodSignals))
    .slice(0, 5);
}

export function rankTracks(catalog: CatalogTrack[], mood: MoodProfile): RankedTrack[] {
  const moodSignals = buildMoodSignals(mood);

  return [...catalog]
    .map((track) => {
      let score = 70;

      if (hasMoodSignal(track, moodSignals)) {
        score += 18;
      }

      for (const signal of moodSignals) {
        if (track.moods.some((item) => normalizeTag(item) === signal)) {
          score += 5;
        }
      }

      if (track.energy === mood.energy_expectation) {
        score += 9;
      }

      if (track.tags.includes("coding") && mood.mood_label === "focused") {
        score += 6;
      }

      if (track.tags.includes("commute") && mood.mood_label === "energized") {
        score += 6;
      }

      if (track.tags.includes("soft") && mood.mood_label === "calm") {
        score += 6;
      }

      return {
        ...track,
        score
      };
    })
    .sort((left, right) => right.score - left.score);
}

function buildReasonTags(track: CatalogTrack, mood: MoodProfile): string[] {
  const tags = new Set<string>();

  tags.add(`mood:${mood.mood_label}`);
  tags.add(`energy:${track.energy}`);

  if (track.tags.includes("coding")) {
    tags.add("scene:work");
  }

  if (track.tags.includes("commute")) {
    tags.add("scene:move");
  }

  if (track.tags.includes("soft")) {
    tags.add("texture:soft");
  }

  return [...tags];
}

function buildSummary(track: CatalogTrack, mood: MoodProfile): string {
  const opening =
    mood.mood_label === "calm"
      ? "这首更偏柔和低压，适合把节奏放慢。"
      : mood.mood_label === "energized"
        ? "这首有更明显的推进感，适合通勤或出门前提气。"
        : "这首节奏稳定、颗粒清晰，适合进入持续专注。";

  return `${opening} 来自歌单「${track.playlistName}」。${track.talkingPoints}`;
}

export function explainTracks(rankedTracks: RankedTrack[], mood: MoodProfile): RecommendationItem[] {
  return rankedTracks.slice(0, recommendationQueueLimit).map((track) => ({
    track_id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    playlist_name: track.playlistName,
    rank_score: track.score,
    reason_tags: buildReasonTags(track, mood),
    fit_summary: buildSummary(track, mood),
    source_hints: track.sourceHints
  }));
}

export function runRecommendationPipeline(catalog: CatalogTrack[], mood: MoodProfile) {
  const filtered = filterTracks(catalog, mood);
  const recalled = recallTracks(filtered, mood);
  const rankingInput = recalled.length > 0 ? recalled : filtered;
  const ranked = rankTracks(rankingInput, mood);
  const recommendations = explainTracks(ranked, mood);

  return {
    recommendations,
    pipeline: {
      filteredCount: filtered.length,
      recalledCount: recalled.length,
      rankedCount: ranked.length
    }
  };
}
