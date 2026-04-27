import { z } from "zod";
export const musicSourceKindSchema = z.enum(["netease", "local"]);
export const musicResolutionStatusSchema = z.enum(["playlist_seed", "live_search", "local_file"]);
export const trackSourceHintSchema = z.object({
    search_keyword: z.string(),
    preferred_sources: z.array(musicSourceKindSchema).min(1),
    netease_song_id: z.string().optional(),
    netease_song_id_status: z.enum(["template_seed", "verified"]).optional(),
    local_file_hint: z.string().optional()
});
export const moodProfileSchema = z.object({
    mood_label: z.string(),
    sub_moods: z.array(z.string()).default([]),
    intensity: z.number().min(0).max(1),
    energy_expectation: z.enum(["low", "medium", "high"]),
    language_preference: z.enum(["zh-CN", "mixed"]).default("zh-CN"),
    confidence: z.number().min(0).max(1),
    source: z.enum(["preset", "free_text", "mixed"])
});
export const moodPresetSchema = z.object({
    id: z.string(),
    label: z.string(),
    description: z.string(),
    mood_label: z.string(),
    intensity: z.number().min(0).max(1),
    energy_expectation: z.enum(["low", "medium", "high"]),
    tone_hint: z.string()
});
export const recommendationItemSchema = z.object({
    track_id: z.string(),
    title: z.string(),
    artist: z.string(),
    album: z.string().optional(),
    playlist_name: z.string(),
    reason_tags: z.array(z.string()),
    rank_score: z.number(),
    fit_summary: z.string(),
    source_hints: trackSourceHintSchema
});
export const recommenderModeSchema = z.enum(["child_process", "openai_compatible", "rule_based"]);
export const aiRecommendationPlanSchema = z.object({
    selected_track_ids: z.array(z.string()).min(1).max(3),
    planner_summary: z.string().min(1).max(240),
    confidence: z.number().min(0).max(1).default(0.5)
});
export const recommenderStatusSchema = z.object({
    requested_mode: z.enum(["auto", "child_process", "openai_compatible", "rule_based"]),
    active_mode: recommenderModeSchema,
    fallback_used: z.boolean(),
    provider_label: z.string(),
    note: z.string().optional()
});
export const radioScriptSchema = z.object({
    script_text: z.string(),
    tone: z.string(),
    estimated_duration_sec: z.number().min(0),
    mentions_weather: z.boolean(),
    mentions_travel: z.boolean()
});
export const recommendRequestSchema = z.object({
    moodId: z.string().optional(),
    freeText: z.string().trim().max(120).optional()
});
export const bootstrapResponseSchema = z.object({
    appName: z.string(),
    tagline: z.string(),
    moodPresets: z.array(moodPresetSchema)
});
export const recommendResponseSchema = z.object({
    moodProfile: moodProfileSchema,
    recommendations: z.array(recommendationItemSchema),
    radioScript: radioScriptSchema,
    recommender: recommenderStatusSchema,
    pipeline: z.object({
        filteredCount: z.number().int().nonnegative(),
        recalledCount: z.number().int().nonnegative(),
        rankedCount: z.number().int().nonnegative()
    })
});
export const musicSearchRequestSchema = z.object({
    query: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1).optional(),
    artist: z.string().trim().min(1).optional()
}).refine((value) => Boolean(value.query || value.title), {
    message: "query or title is required"
});
export const musicSearchResultSchema = z.object({
    source: musicSourceKindSchema,
    resolution_status: musicResolutionStatusSchema,
    track_id: z.string(),
    title: z.string(),
    artist: z.string(),
    album: z.string().optional(),
    match_score: z.number(),
    popularity_score: z.number().optional(),
    external_url: z.string().optional(),
    local_file_path: z.string().optional(),
    note: z.string().optional()
});
export const musicPlaybackRequestSchema = z.object({
    source: musicSourceKindSchema,
    track_id: z.string().trim().min(1),
    local_file_path: z.string().trim().min(1).optional()
}).superRefine((value, context) => {
    if (value.source === "local" && !value.local_file_path) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["local_file_path"],
            message: "local_file_path is required for local playback"
        });
    }
});
export const localMusicFileRequestSchema = z.object({
    path: z.string().trim().min(1)
});
export const musicPlaybackResponseSchema = z.object({
    playable: z.boolean(),
    source: musicSourceKindSchema,
    track_id: z.string(),
    stream_url: z.string().optional(),
    display_url: z.string().optional(),
    note: z.string().optional()
});
export const musicProviderStatusSchema = z.object({
    provider: z.literal("api-enhanced"),
    mode: z.enum(["external_service"]),
    base_url: z.string(),
    reachable: z.boolean(),
    startup_command: z.string(),
    note: z.string().optional()
});
export const musicSearchResponseSchema = z.object({
    query: z.string(),
    attempted_sources: z.array(musicSourceKindSchema),
    warnings: z.array(z.string()),
    provider_status: musicProviderStatusSchema,
    results: z.array(musicSearchResultSchema)
});
export const playlistSongSeedSchema = z.object({
    title: z.string(),
    artist: z.string(),
    album: z.string().optional(),
    duration: z.number().int().positive().optional(),
    bpm: z.number().int().positive().optional(),
    genre: z.string(),
    moods: z.array(z.enum(["focused", "calm", "energized"])).min(1),
    energy: z.enum(["low", "medium", "high"]),
    tags: z.array(z.string()).min(1),
    talking_points: z.string(),
    source_hints: trackSourceHintSchema
});
export const playlistSeedSchema = z.object({
    key: z.string(),
    name: z.string(),
    time_slot: z.string(),
    summary: z.string(),
    moods: z.array(z.enum(["focused", "calm", "energized"])).min(1),
    songs: z.array(playlistSongSeedSchema).min(1)
});
export const playlistLibrarySchema = z.object({
    version: z.number().int().positive(),
    source_defaults: z.object({
        preferred_sources: z.array(musicSourceKindSchema).min(1),
        local_music_dir: z.string()
    }),
    playlists: z.array(playlistSeedSchema).min(1)
});
export const moodPresets = [
    {
        id: "focus",
        label: "专注工作",
        description: "想进入稳定、清醒、不被打扰的节奏。",
        mood_label: "focused",
        intensity: 0.62,
        energy_expectation: "medium",
        tone_hint: "稳、清晰、带一点推进感"
    },
    {
        id: "calm",
        label: "慢慢放松",
        description: "希望声音更轻一些，把情绪慢慢放下来。",
        mood_label: "calm",
        intensity: 0.35,
        energy_expectation: "low",
        tone_hint: "温柔、低压、像深夜主播"
    },
    {
        id: "boost",
        label: "提神上路",
        description: "需要一点动能，适合通勤或准备出门。",
        mood_label: "energized",
        intensity: 0.78,
        energy_expectation: "high",
        tone_hint: "利落、明亮、带一点鼓励"
    }
];
export function resolveMoodProfile(input) {
    const preset = moodPresets.find((item) => item.id === input.moodId);
    const text = (input.freeText ?? "").trim().toLowerCase();
    if (preset && text.length === 0) {
        return moodProfileSchema.parse({
            mood_label: preset.mood_label,
            sub_moods: [preset.id],
            intensity: preset.intensity,
            energy_expectation: preset.energy_expectation,
            confidence: 0.92,
            source: "preset"
        });
    }
    if (text.includes("放松") || text.includes("calm") || text.includes("chill")) {
        return moodProfileSchema.parse({
            mood_label: "calm",
            sub_moods: ["soft", "night"],
            intensity: 0.32,
            energy_expectation: "low",
            confidence: 0.84,
            source: preset ? "mixed" : "free_text"
        });
    }
    if (text.includes("赶路") ||
        text.includes("通勤") ||
        text.includes("提神") ||
        text.includes("冲") ||
        text.includes("boost")) {
        return moodProfileSchema.parse({
            mood_label: "energized",
            sub_moods: ["drive", "momentum"],
            intensity: 0.8,
            energy_expectation: "high",
            confidence: 0.86,
            source: preset ? "mixed" : "free_text"
        });
    }
    if (preset) {
        return moodProfileSchema.parse({
            mood_label: preset.mood_label,
            sub_moods: [preset.id],
            intensity: preset.intensity,
            energy_expectation: preset.energy_expectation,
            confidence: 0.88,
            source: "mixed"
        });
    }
    return moodProfileSchema.parse({
        mood_label: "focused",
        sub_moods: ["default"],
        intensity: 0.58,
        energy_expectation: "medium",
        confidence: 0.7,
        source: "free_text"
    });
}
