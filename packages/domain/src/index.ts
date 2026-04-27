import { z } from "zod";

export const musicSourceKindSchema = z.enum(["netease", "local"]);
export type MusicSourceKind = z.infer<typeof musicSourceKindSchema>;

export const musicResolutionStatusSchema = z.enum(["playlist_seed", "live_search", "local_file"]);
export type MusicResolutionStatus = z.infer<typeof musicResolutionStatusSchema>;

export const trackSourceHintSchema = z.object({
  search_keyword: z.string(),
  preferred_sources: z.array(musicSourceKindSchema).min(1),
  netease_song_id: z.string().optional(),
  netease_song_id_status: z.enum(["template_seed", "verified"]).optional(),
  local_file_hint: z.string().optional()
});

export type TrackSourceHint = z.infer<typeof trackSourceHintSchema>;

export const moodProfileSchema = z.object({
  mood_label: z.string(),
  sub_moods: z.array(z.string()).default([]),
  intensity: z.number().min(0).max(1),
  energy_expectation: z.enum(["low", "medium", "high"]),
  language_preference: z.enum(["zh-CN", "mixed"]).default("zh-CN"),
  confidence: z.number().min(0).max(1),
  source: z.enum(["preset", "free_text", "mixed"])
});

export type MoodProfile = z.infer<typeof moodProfileSchema>;

export const moodPresetSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string(),
  mood_label: z.string(),
  intensity: z.number().min(0).max(1),
  energy_expectation: z.enum(["low", "medium", "high"]),
  tone_hint: z.string()
});

export type MoodPreset = z.infer<typeof moodPresetSchema>;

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

export type RecommendationItem = z.infer<typeof recommendationItemSchema>;

export const recommenderModeSchema = z.enum(["child_process", "openai_compatible", "rule_based"]);
export type RecommenderMode = z.infer<typeof recommenderModeSchema>;

export const aiRecommendationPlanSchema = z.object({
  selected_track_ids: z.array(z.string()).min(1).max(30),
  planner_summary: z.string().min(1).max(240),
  confidence: z.number().min(0).max(1).default(0.5)
});

export type AiRecommendationPlan = z.infer<typeof aiRecommendationPlanSchema>;

export const recommenderStatusSchema = z.object({
  requested_mode: z.enum(["auto", "child_process", "openai_compatible", "rule_based"]),
  active_mode: recommenderModeSchema,
  fallback_used: z.boolean(),
  provider_label: z.string(),
  note: z.string().optional()
});

export type RecommenderStatus = z.infer<typeof recommenderStatusSchema>;

export const radioScriptSchema = z.object({
  script_text: z.string(),
  tone: z.string(),
  estimated_duration_sec: z.number().min(0),
  mentions_weather: z.boolean(),
  mentions_travel: z.boolean()
});

export type RadioScript = z.infer<typeof radioScriptSchema>;

export const recommendRequestSchema = z.object({
  moodId: z.string().optional(),
  freeText: z.string().trim().max(120).optional()
});

export type RecommendRequest = z.infer<typeof recommendRequestSchema>;

export const contextDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export type ContextDate = z.infer<typeof contextDateSchema>;

export const contextTimeSchema = z.string().regex(/^\d{2}:\d{2}$/);
export type ContextTime = z.infer<typeof contextTimeSchema>;

const optionalFiniteNumberSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  return value;
}, z.coerce.number().finite().optional());

export const stationContextRequestSchema = recommendRequestSchema.extend({
  latitude: optionalFiniteNumberSchema,
  longitude: optionalFiniteNumberSchema,
  timezone: z.string().trim().min(1).max(120).optional()
});

export type StationContextRequest = z.infer<typeof stationContextRequestSchema>;

export const bootstrapResponseSchema = z.object({
  appName: z.string(),
  tagline: z.string(),
  moodPresets: z.array(moodPresetSchema)
});

export type BootstrapResponse = z.infer<typeof bootstrapResponseSchema>;

export const weatherProviderAttemptSchema = z.object({
  provider: z.string(),
  ok: z.boolean(),
  detail: z.string().optional()
});

export type WeatherProviderAttempt = z.infer<typeof weatherProviderAttemptSchema>;

export const weatherContextSchema = z.object({
  mode: z.enum(["disabled", "mock", "configured"]),
  condition: z.string(),
  temperature_c: z.number(),
  location: z.string(),
  provider: z.string().optional(),
  note: z.string().optional()
});

export type WeatherContext = z.infer<typeof weatherContextSchema>;

export const clientLocationContextSchema = z.object({
  source: z.enum(["browser_geolocation", "timezone_only", "env_fallback", "none"]),
  latitude: z.number().finite().optional(),
  longitude: z.number().finite().optional(),
  timezone: z.string().optional(),
  label: z.string().optional(),
  note: z.string().optional()
});

export type ClientLocationContext = z.infer<typeof clientLocationContextSchema>;

export const weatherDebugResponseSchema = z.object({
  generated_at: z.string(),
  weather: weatherContextSchema,
  attempts: z.array(weatherProviderAttemptSchema),
  request_context: clientLocationContextSchema.optional(),
  log_file: z.string().optional()
});

export type WeatherDebugResponse = z.infer<typeof weatherDebugResponseSchema>;

export const scheduleContextSchema = z.object({
  mode: z.enum(["disabled", "mock", "configured"]),
  summary: z.string(),
  next_event: z.string().optional(),
  note: z.string().optional(),
  log_file: z.string().optional(),
  entry_count: z.number().int().nonnegative().optional()
});

export type ScheduleContext = z.infer<typeof scheduleContextSchema>;

export const journalEntryKindSchema = z.enum(["schedule", "note"]);
export type JournalEntryKind = z.infer<typeof journalEntryKindSchema>;

const journalEntryFieldsSchema = z.object({
  kind: journalEntryKindSchema,
  title: z.string().trim().min(1).max(120),
  date: contextDateSchema,
  start_time: contextTimeSchema.optional(),
  end_time: contextTimeSchema.optional(),
  content: z.string().trim().max(4000).default(""),
  mood_hint: z.string().trim().max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).default([])
});

function validateJournalEntryTimes(
  value: z.infer<typeof journalEntryFieldsSchema>,
  context: z.RefinementCtx
) {
  if (value.end_time && !value.start_time) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["start_time"],
      message: "start_time is required when end_time is provided"
    });
  }

  if (value.start_time && value.end_time && value.end_time < value.start_time) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["end_time"],
      message: "end_time must be after start_time"
    });
  }
}

export const journalEntryMutationSchema = journalEntryFieldsSchema.superRefine((value, context) => {
  validateJournalEntryTimes(value, context);
});

export type JournalEntryMutation = z.infer<typeof journalEntryMutationSchema>;

export const journalEntrySchema = journalEntryFieldsSchema
  .extend({
    id: z.string().min(1),
    created_at: z.string(),
    updated_at: z.string()
  })
  .superRefine((value, context) => {
    validateJournalEntryTimes(value, context);
  });

export type JournalEntry = z.infer<typeof journalEntrySchema>;

export const journalStoreSchema = z.object({
  version: z.literal(1),
  updated_at: z.string(),
  entries: z.array(journalEntrySchema)
});

export type JournalStore = z.infer<typeof journalStoreSchema>;

export const journalResponseSchema = z.object({
  updated_at: z.string(),
  log_file: z.string(),
  entries: z.array(journalEntrySchema)
});

export type JournalResponse = z.infer<typeof journalResponseSchema>;

export const adapterStatusSchema = z.object({
  adapter: z.enum(["weather", "schedule", "tts", "device"]),
  mode: z.enum(["disabled", "mock", "configured"]),
  available: z.boolean(),
  note: z.string()
});

export type AdapterStatus = z.infer<typeof adapterStatusSchema>;

export const hostActionSchema = z.object({
  kind: z.enum(["say", "play", "segue", "announce"]),
  summary: z.string(),
  script_text: z.string().optional(),
  tone: z.string().optional(),
  estimated_duration_sec: z.number().min(0).optional(),
  recommendation_index: z.number().int().nonnegative().optional(),
  track_label: z.string().optional()
});

export type HostAction = z.infer<typeof hostActionSchema>;

export const stationPlanBlockSchema = z.object({
  slot: z.string(),
  title: z.string(),
  summary: z.string(),
  mood_label: z.string(),
  tracks: z.array(z.string()),
  host_actions: z.array(hostActionSchema)
});

export type StationPlanBlock = z.infer<typeof stationPlanBlockSchema>;

export const stationPlanResponseSchema = z.object({
  generated_at: z.string(),
  mood: moodProfileSchema,
  weather: weatherContextSchema,
  schedule: scheduleContextSchema,
  adapters: z.array(adapterStatusSchema),
  blocks: z.array(stationPlanBlockSchema).min(1)
});

export type StationPlanResponse = z.infer<typeof stationPlanResponseSchema>;

export const stationRuntimeDeliverySchema = z.enum(["text", "tts", "audio", "device"]);
export type StationRuntimeDelivery = z.infer<typeof stationRuntimeDeliverySchema>;

export const stationRuntimeActionStatusSchema = z.enum(["ready", "fallback", "unavailable"]);
export type StationRuntimeActionStatus = z.infer<typeof stationRuntimeActionStatusSchema>;

export const stationRuntimeTrackSchema = z.object({
  title: z.string(),
  artist: z.string(),
  album: z.string().optional(),
  source: musicSourceKindSchema.optional(),
  track_id: z.string().optional(),
  local_file_path: z.string().optional(),
  playable: z.boolean().default(false),
  stream_url: z.string().optional(),
  display_url: z.string().optional(),
  note: z.string().optional()
});

export type StationRuntimeTrack = z.infer<typeof stationRuntimeTrackSchema>;

export const stationRuntimeActionSchema = z.object({
  action_id: z.string(),
  block_slot: z.string(),
  block_title: z.string(),
  kind: z.enum(["say", "play", "segue", "announce"]),
  summary: z.string(),
  delivery: stationRuntimeDeliverySchema,
  status: stationRuntimeActionStatusSchema,
  script_text: z.string().optional(),
  tone: z.string().optional(),
  estimated_duration_sec: z.number().min(0).optional(),
  provider: z.string().optional(),
  voice_label: z.string().optional(),
  audio_url: z.string().optional(),
  audio_mime_type: z.string().optional(),
  track: stationRuntimeTrackSchema.optional(),
  note: z.string().optional()
});

export type StationRuntimeAction = z.infer<typeof stationRuntimeActionSchema>;

export const stationRuntimeResponseSchema = z.object({
  generated_at: z.string(),
  plan_generated_at: z.string(),
  mood: moodProfileSchema,
  weather: weatherContextSchema,
  schedule: scheduleContextSchema,
  adapters: z.array(adapterStatusSchema),
  actions: z.array(stationRuntimeActionSchema).min(1)
});

export type StationRuntimeResponse = z.infer<typeof stationRuntimeResponseSchema>;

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

export type RecommendResponse = z.infer<typeof recommendResponseSchema>;

export const chatHistoryMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(500)
});

export type ChatHistoryMessage = z.infer<typeof chatHistoryMessageSchema>;

export const chatTriggerSchema = z.enum(["user_message", "journal_updated", "weather_changed"]);
export type ChatTrigger = z.infer<typeof chatTriggerSchema>;

export const chatObservedContextSchema = z.enum([
  "message",
  "history",
  "weather",
  "schedule",
  "location",
  "recommendations"
]);
export type ChatObservedContext = z.infer<typeof chatObservedContextSchema>;

export const chatTurnRequestSchema = stationContextRequestSchema.extend({
  message: z.string().trim().min(1).max(300),
  trigger: chatTriggerSchema.default("user_message"),
  history: z.array(chatHistoryMessageSchema).max(12).default([])
});

export type ChatTurnRequest = z.infer<typeof chatTurnRequestSchema>;

export const chatTurnResponseSchema = z.object({
  reply_text: z.string(),
  reply_tone: z.string(),
  mode: z.enum(["openai_compatible", "rule_based"]),
  provider_label: z.string(),
  observed_context: z.array(chatObservedContextSchema).default([]),
  recommendation: recommendResponseSchema
});

export type ChatTurnResponse = z.infer<typeof chatTurnResponseSchema>;

export const musicSearchRequestSchema = z
  .object({
    query: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1).optional(),
    artist: z.string().trim().min(1).optional()
  })
  .refine((value) => Boolean(value.query || value.title), {
    message: "query or title is required"
  });

export type MusicSearchRequest = z.infer<typeof musicSearchRequestSchema>;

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

export type MusicSearchResult = z.infer<typeof musicSearchResultSchema>;

export const musicPlaybackRequestSchema = z
  .object({
    source: musicSourceKindSchema,
    track_id: z.string().trim().min(1),
    local_file_path: z.string().trim().min(1).optional()
  })
  .superRefine((value, context) => {
    if (value.source === "local" && !value.local_file_path) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["local_file_path"],
        message: "local_file_path is required for local playback"
      });
    }
  });

export type MusicPlaybackRequest = z.infer<typeof musicPlaybackRequestSchema>;

export const localMusicFileRequestSchema = z.object({
  path: z.string().trim().min(1)
});

export type LocalMusicFileRequest = z.infer<typeof localMusicFileRequestSchema>;

export const musicPlaybackResponseSchema = z.object({
  playable: z.boolean(),
  source: musicSourceKindSchema,
  track_id: z.string(),
  stream_url: z.string().optional(),
  display_url: z.string().optional(),
  note: z.string().optional()
});

export type MusicPlaybackResponse = z.infer<typeof musicPlaybackResponseSchema>;

export const musicProviderStatusSchema = z.object({
  provider: z.enum(["api-enhanced", "disabled"]),
  mode: z.enum(["external_service", "disabled"]),
  base_url: z.string(),
  reachable: z.boolean(),
  startup_command: z.string(),
  note: z.string().optional()
});

export type MusicProviderStatus = z.infer<typeof musicProviderStatusSchema>;

export const musicSearchResponseSchema = z.object({
  query: z.string(),
  attempted_sources: z.array(musicSourceKindSchema),
  warnings: z.array(z.string()),
  provider_status: musicProviderStatusSchema,
  results: z.array(musicSearchResultSchema)
});

export type MusicSearchResponse = z.infer<typeof musicSearchResponseSchema>;

export const neteaseAuthSourceSchema = z.enum(["env", "file", "none"]);
export type NeteaseAuthSource = z.infer<typeof neteaseAuthSourceSchema>;

export const neteaseAuthStatusSchema = z.object({
  logged_in: z.boolean(),
  source: neteaseAuthSourceSchema,
  base_url: z.string(),
  cookie_persisted: z.boolean(),
  user_id: z.number().int().optional(),
  nickname: z.string().optional(),
  avatar_url: z.string().optional(),
  note: z.string().optional()
});

export type NeteaseAuthStatus = z.infer<typeof neteaseAuthStatusSchema>;

export const neteaseQrLoginStartResponseSchema = z.object({
  key: z.string(),
  qr_url: z.string().optional(),
  qr_image: z.string().optional(),
  expires_in_ms: z.number().int().positive(),
  base_url: z.string()
});

export type NeteaseQrLoginStartResponse = z.infer<typeof neteaseQrLoginStartResponseSchema>;

export const neteaseQrLoginCheckRequestSchema = z.object({
  key: z.string().trim().min(1)
});

export type NeteaseQrLoginCheckRequest = z.infer<typeof neteaseQrLoginCheckRequestSchema>;

export const neteaseQrLoginCheckResponseSchema = z.object({
  code: z.number().int(),
  state: z.enum(["waiting_scan", "waiting_confirm", "authorized", "expired", "unknown"]),
  message: z.string(),
  cookie_persisted: z.boolean(),
  account: neteaseAuthStatusSchema.optional()
});

export type NeteaseQrLoginCheckResponse = z.infer<typeof neteaseQrLoginCheckResponseSchema>;

export const neteasePlaylistSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  track_count: z.number().int().nonnegative(),
  imported: z.boolean(),
  creator_name: z.string().optional(),
  cover_img_url: z.string().optional(),
  description: z.string().optional(),
  update_time: z.string().optional()
});

export type NeteasePlaylistSummary = z.infer<typeof neteasePlaylistSummarySchema>;

export const neteasePlaylistListResponseSchema = z.object({
  account: neteaseAuthStatusSchema,
  import_file: z.string().optional(),
  playlists: z.array(neteasePlaylistSummarySchema)
});

export type NeteasePlaylistListResponse = z.infer<typeof neteasePlaylistListResponseSchema>;

export const neteasePlaylistImportRequestSchema = z.object({
  playlist_id: z.string().trim().min(1)
});

export type NeteasePlaylistImportRequest = z.infer<typeof neteasePlaylistImportRequestSchema>;

export const neteasePlaylistImportResponseSchema = z.object({
  playlist_id: z.string(),
  playlist_name: z.string(),
  imported_count: z.number().int().nonnegative(),
  import_file: z.string(),
  note: z.string().optional()
});

export type NeteasePlaylistImportResponse = z.infer<typeof neteasePlaylistImportResponseSchema>;

const moodTagSchema = z.string().trim().min(1).max(40).transform((value) => value.toLowerCase());
const moodTagsSchema = z.array(moodTagSchema).min(1).transform((items) => [...new Set(items)]);

export const localMusicMetadataTrackSchema = z.object({
  file_path: z.string().trim().min(1),
  title: z.string().trim().min(1),
  artist: z.string().trim().min(1),
  album: z.string().trim().min(1).optional(),
  moods: moodTagsSchema,
  energy: z.enum(["low", "medium", "high"]),
  tags: z.array(z.string().trim().min(1).max(30)).min(1),
  description: z.string().trim().min(1).max(400),
  talking_points: z.string().trim().min(1).max(400).optional(),
  playlist_name: z.string().trim().min(1).max(80).optional(),
  search_keyword: z.string().trim().min(1).max(120).optional(),
  preferred_sources: z.array(musicSourceKindSchema).min(1).optional(),
  netease_song_id: z.string().trim().min(1).optional(),
  netease_song_id_status: z.enum(["template_seed", "verified"]).optional()
});

export type LocalMusicMetadataTrack = z.infer<typeof localMusicMetadataTrackSchema>;

export const localMusicLibrarySchema = z.object({
  version: z.literal(1),
  generated_at: z.string(),
  note: z.string().optional(),
  tracks: z.array(localMusicMetadataTrackSchema)
});

export type LocalMusicLibrary = z.infer<typeof localMusicLibrarySchema>;

export const playlistSongSeedSchema = z.object({
  title: z.string(),
  artist: z.string(),
  album: z.string().optional(),
  duration: z.number().int().positive().optional(),
  bpm: z.number().int().positive().optional(),
  genre: z.string(),
  moods: moodTagsSchema,
  energy: z.enum(["low", "medium", "high"]),
  tags: z.array(z.string()).min(1),
  talking_points: z.string(),
  source_hints: trackSourceHintSchema
});

export type PlaylistSongSeed = z.infer<typeof playlistSongSeedSchema>;

export const playlistSeedSchema = z.object({
  key: z.string(),
  name: z.string(),
  time_slot: z.string(),
  summary: z.string(),
  moods: moodTagsSchema,
  songs: z.array(playlistSongSeedSchema).min(1)
});

export type PlaylistSeed = z.infer<typeof playlistSeedSchema>;

export const playlistLibrarySchema = z.object({
  version: z.number().int().positive(),
  source_defaults: z.object({
    preferred_sources: z.array(musicSourceKindSchema).min(1),
    local_music_dir: z.string()
  }),
  playlists: z.array(playlistSeedSchema).min(1)
});

export type PlaylistLibrary = z.infer<typeof playlistLibrarySchema>;

export const moodPresets: MoodPreset[] = [
  {
    id: "focus",
    label: "专注工作",
    description: "适合进入稳定、清醒、不被打扰的工作节奏。",
    mood_label: "focused",
    intensity: 0.62,
    energy_expectation: "medium",
    tone_hint: "稳定、清爽，带一点推进感"
  },
  {
    id: "calm",
    label: "慢慢放松",
    description: "希望声音更轻一点，把情绪慢慢放下来。",
    mood_label: "calm",
    intensity: 0.35,
    energy_expectation: "low",
    tone_hint: "温柔、低压，像深夜主播"
  },
  {
    id: "boost",
    label: "提神上路",
    description: "需要一点动能，适合通勤或准备出门。",
    mood_label: "energized",
    intensity: 0.78,
    energy_expectation: "high",
    tone_hint: "利落、明亮，带一点鼓励"
  }
];

export function resolveMoodProfile(input: {
  moodId?: string;
  freeText?: string;
}): MoodProfile {
  const preset = moodPresets.find((item) => item.id === input.moodId);
  const rawText = (input.freeText ?? "").trim();
  const text = rawText.toLowerCase();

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

  if (rawText.includes("放松") || text.includes("calm") || text.includes("chill")) {
    return moodProfileSchema.parse({
      mood_label: "calm",
      sub_moods: ["soft", "night"],
      intensity: 0.32,
      energy_expectation: "low",
      confidence: 0.84,
      source: preset ? "mixed" : "free_text"
    });
  }

  if (
    rawText.includes("赶路") ||
    rawText.includes("通勤") ||
    rawText.includes("提神") ||
    rawText.includes("出门") ||
    text.includes("boost")
  ) {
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
