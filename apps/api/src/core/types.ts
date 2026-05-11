export type ApiStatusKind = "configured" | "mock" | "disabled";

export type ApiHealth = {
  name: "claude" | "netease" | "weather" | "fishaudio" | "feishu" | "upnp";
  status: ApiStatusKind;
  note: string;
};

export type WeatherContext = {
  condition: string;
  temperature_c: number;
  location: string;
  provider: string;
  updated_at: string;
};

export type ScheduleContext = {
  summary: string;
  next_event?: string;
  provider: string;
  updated_at: string;
};

export type UserProfileContext = {
  taste: string;
  routines: string;
  playlists: string[];
  mood_rules: string;
};

export type ContextWindow = {
  timestamp: string;
  user: UserProfileContext;
  weather: WeatherContext;
  schedule: ScheduleContext;
};

export type ClientLocation = {
  latitude: number;
  longitude: number;
  label?: string;
};

export type PlayerTrack = {
  track_id: string;
  title: string;
  artist: string;
  album?: string;
  source: "local" | "netease";
  cover_url?: string;
  duration_sec?: number;
  local_file_path?: string;
  stream_url?: string;
  playable: boolean;
};

export type PlayerState = {
  queue: PlayerTrack[];
  current_index: number;
  is_playing: boolean;
  updated_at: string;
  last_message: string;
};

export type IntentType = "play" | "pause" | "next" | "plan" | "chat";

export type IntentResult = {
  intent: IntentType;
  play_query?: string;
};

export type PlanBlock = {
  id: string;
  title: string;
  window: string;
  summary: string;
  actions: string[];
  tracks: Array<{
    track_id: string;
    title: string;
    artist: string;
  }>;
};

export type DayPlan = {
  generated_at: string;
  weather: WeatherContext;
  schedule: ScheduleContext;
  blocks: PlanBlock[];
};

export type ChatResponse = {
  provider_label: string;
  reply: string;
  intent: IntentResult;
  context: ContextWindow;
  state: PlayerState;
  plan: DayPlan;
};

export type BootstrapResponse = {
  app_name: string;
  tagline: string;
  api_health: ApiHealth[];
  architecture: {
    player: string;
    server: string;
    apis: string[];
  };
};
