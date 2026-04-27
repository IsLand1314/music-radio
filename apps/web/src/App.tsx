import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type {
  BootstrapResponse,
  ChatTurnResponse,
  MoodPreset,
  MusicPlaybackResponse,
  MusicProviderStatus,
  MusicSearchResponse,
  MusicSearchResult,
  RecommendResponse,
  StationPlanResponse
} from "@music-radio/domain";

const defaultHint = "我想先听一个更贴近现在状态的歌单。";
const quickPrompts = [
  "给我播放 九九八十一",
  "我现在有点焦虑，来点稳一点的",
  "安排一组通勤路上听的",
  "先来适合夜晚的"
];

type ChatMessage = {
  id: string;
  role: "ai" | "user" | "system";
  text: string;
  status?: string;
  timestamp: string;
};

async function parseJsonOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  const data = (await response.json()) as T & {
    message?: string;
  };

  if (!response.ok) {
    throw new Error(data.message ?? fallbackMessage);
  }

  return data;
}

async function fetchBootstrap(): Promise<BootstrapResponse> {
  const response = await fetch("/api/bootstrap");
  return parseJsonOrThrow(response, "加载应用信息失败。");
}

async function fetchRecommendation(input: {
  moodId?: string;
  freeText?: string;
}): Promise<RecommendResponse> {
  const response = await fetch("/api/recommend", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      moodId: input.moodId,
      freeText: input.freeText
    })
  });

  return parseJsonOrThrow(response, "生成推荐失败。");
}

async function fetchChatTurn(input: {
  moodId?: string;
  message: string;
  trigger?: "user_message" | "journal_updated" | "weather_changed";
  freeText?: string;
  history: Array<{
    role: "user" | "assistant";
    text: string;
  }>;
}): Promise<ChatTurnResponse> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      moodId: input.moodId,
      freeText: input.freeText ?? input.message,
      message: input.message,
      trigger: input.trigger ?? "user_message",
      history: input.history
    })
  });

  return parseJsonOrThrow(response, "主持人暂时没有回应。");
}

async function fetchStationPlan(input: {
  moodId?: string;
  freeText?: string;
}): Promise<StationPlanResponse> {
  const searchParams = new URLSearchParams();

  if (input.moodId) {
    searchParams.set("moodId", input.moodId);
  }

  if (input.freeText) {
    searchParams.set("freeText", input.freeText);
  }

  const response = await fetch(`/api/station/plan/today?${searchParams.toString()}`);
  return parseJsonOrThrow(response, "获取今日编排失败。");
}

async function fetchMusicMatches(input: {
  title?: string;
  artist?: string;
  query?: string;
}): Promise<MusicSearchResponse> {
  const searchParams = new URLSearchParams();

  if (input.title) {
    searchParams.set("title", input.title);
  }

  if (input.artist) {
    searchParams.set("artist", input.artist);
  }

  if (input.query) {
    searchParams.set("query", input.query);
  }

  const response = await fetch(`/api/music/search?${searchParams.toString()}`);
  return parseJsonOrThrow(response, "搜索音乐源失败。");
}

async function fetchPlaybackSource(input: MusicSearchResult): Promise<MusicPlaybackResponse> {
  const searchParams = new URLSearchParams({
    source: input.source,
    track_id: input.track_id
  });

  if (input.local_file_path) {
    searchParams.set("local_file_path", input.local_file_path);
  }

  const response = await fetch(`/api/music/playback/resolve?${searchParams.toString()}`);
  return parseJsonOrThrow(response, "解析播放地址失败。");
}

async function fetchMusicProviderStatus(): Promise<MusicProviderStatus> {
  const response = await fetch("/api/music/provider/status");
  return parseJsonOrThrow(response, "读取音乐源状态失败。");
}

function createMessage(role: ChatMessage["role"], text: string, status?: string): ChatMessage {
  const now = new Date();

  return {
    id: `${role}-${now.getTime()}-${Math.random().toString(16).slice(2, 8)}`,
    role,
    text,
    status,
    timestamp: now.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit"
    })
  };
}

function pickBestSearchResult(results: MusicSearchResult[]): MusicSearchResult | null {
  if (results.length === 0) {
    return null;
  }

  const sourceWeight: Record<MusicSearchResult["source"], number> = {
    local: 3,
    netease: 2
  };

  return [...results].sort((left, right) => {
    const sourceDelta = sourceWeight[right.source] - sourceWeight[left.source];

    if (sourceDelta !== 0) {
      return sourceDelta;
    }

    const scoreDelta = right.match_score - left.match_score;

    if (scoreDelta !== 0) {
      return scoreDelta;
    }

    return (right.popularity_score ?? -1) - (left.popularity_score ?? -1);
  })[0];
}

function trimChatHistory(
  messages: ChatMessage[]
): Array<{
  role: "user" | "assistant";
  text: string;
}> {
  return messages
    .filter((item) => item.role === "user" || item.role === "ai")
    .slice(-12)
    .map((item) => ({
      role: item.role === "user" ? ("user" as const) : ("assistant" as const),
      text: item.text
    }));
}

function formatTrackLabel(track?: { title: string; artist: string }) {
  if (!track) {
    return "等待队列更新";
  }

  return `${track.title} - ${track.artist}`;
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [selectedMood, setSelectedMood] = useState("focus");
  const [freeText, setFreeText] = useState(defaultHint);
  const [djInput, setDjInput] = useState("");
  const [result, setResult] = useState<RecommendResponse | null>(null);
  const [stationPlan, setStationPlan] = useState<StationPlanResponse | null>(null);
  const [providerStatus, setProviderStatus] = useState<MusicProviderStatus | null>(null);
  const [selectedRecommendationId, setSelectedRecommendationId] = useState("");
  const [musicSearch, setMusicSearch] = useState<MusicSearchResponse | null>(null);
  const [musicSearchLoading, setMusicSearchLoading] = useState(false);
  const [musicSearchError, setMusicSearchError] = useState("");
  const [playback, setPlayback] = useState<MusicPlaybackResponse | null>(null);
  const [resolvedSource, setResolvedSource] = useState<MusicSearchResult | null>(null);
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [chatProviderLabel, setChatProviderLabel] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showDebugSources, setShowDebugSources] = useState(false);
  const [shouldAutoplay, setShouldAutoplay] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (!chatLogRef.current) {
      return;
    }

    chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
  }, [messages]);

  const activeRecommendation = useMemo(() => {
    if (!result?.recommendations.length) {
      return undefined;
    }

    return (
      result.recommendations.find((item) => item.track_id === selectedRecommendationId) ??
      result.recommendations[0]
    );
  }, [result, selectedRecommendationId]);

  async function refreshStationPlan(moodId?: string, overrideText?: string) {
    try {
      const nextPlan = await fetchStationPlan({
        moodId,
        freeText: overrideText ?? freeText
      });
      setStationPlan(nextPlan);
    } catch {
      // station plan is optional for the chat-first UI
    }
  }

  function applyRecommendationState(recommendation: RecommendResponse) {
    setResult(recommendation);
    setSelectedRecommendationId(recommendation.recommendations[0]?.track_id ?? "");
  }

  async function handleGenerate(moodId: string, overrideFreeText?: string) {
    const nextFreeText = overrideFreeText ?? freeText;

    setSelectedMood(moodId);
    setFreeText(nextFreeText);
    setLoading(true);
    setError("");

    try {
      const [recommendation, provider] = await Promise.all([
        fetchRecommendation({
          moodId,
          freeText: nextFreeText
        }),
        fetchMusicProviderStatus()
      ]);

      applyRecommendationState(recommendation);
      setProviderStatus(provider);
      await refreshStationPlan(moodId, nextFreeText);

      const topTrack = recommendation.recommendations[0];

      setMessages((current) => {
        if (current.length > 0) {
          return current;
        }

        return [
          createMessage(
            "ai",
            topTrack
              ? `今晚我们先从《${topTrack.title}》开始，再按你的反馈动态调整整个队列。`
              : "节目准备好了，你说一句，我就开始编排。",
            "ON AIR"
          )
        ];
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      setLoading(true);
      setError("");

      try {
        const boot = await fetchBootstrap();

        if (cancelled) {
          return;
        }

        setBootstrap(boot);

        const defaultMood = boot.moodPresets.find((item) => item.id === "focus")?.id ??
          boot.moodPresets[0]?.id ??
          "focus";

        await handleGenerate(defaultMood, defaultHint);
      } catch (requestError) {
        if (cancelled) {
          return;
        }

        setError(requestError instanceof Error ? requestError.message : "启动失败");
        setLoading(false);
      }
    }

    void loadInitial();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const recommendation = activeRecommendation;

    if (!recommendation) {
      return;
    }
    const resolvedRecommendation = recommendation;

    let cancelled = false;

    async function resolvePlayback() {
      setMusicSearchLoading(true);
      setPlaybackLoading(true);
      setMusicSearchError("");
      setPlaybackError("");

      try {
        const search = await fetchMusicMatches({
          title: resolvedRecommendation.title,
          artist: resolvedRecommendation.artist,
          query: resolvedRecommendation.source_hints.search_keyword
        });

        if (cancelled) {
          return;
        }

        setMusicSearch(search);

        const best = pickBestSearchResult(search.results);

        if (!best) {
          setResolvedSource(null);
          setPlayback(null);
          setPlaybackError("没有找到可播放音源。");
          return;
        }

        const playbackSource = await fetchPlaybackSource(best);

        if (cancelled) {
          return;
        }

        setResolvedSource(best);
        setPlayback(playbackSource);
      } catch (requestError) {
        if (cancelled) {
          return;
        }

        const message = requestError instanceof Error ? requestError.message : "解析播放失败";

        setResolvedSource(null);
        setPlayback(null);
        setMusicSearchError(message);
        setPlaybackError(message);
      } finally {
        if (!cancelled) {
          setMusicSearchLoading(false);
          setPlaybackLoading(false);
        }
      }
    }

    void resolvePlayback();

    return () => {
      cancelled = true;
    };
  }, [activeRecommendation]);

  useEffect(() => {
    if (!shouldAutoplay || !playback?.playable || !playback.stream_url || !audioRef.current) {
      return;
    }

    void audioRef.current.play().catch(() => {
      // autoplay may be blocked by browser gesture policy
    });

    setShouldAutoplay(false);
  }, [playback?.playable, playback?.stream_url, shouldAutoplay]);

  function handlePlayNext() {
    if (!result?.recommendations.length || !activeRecommendation) {
      return;
    }

    const currentIndex = result.recommendations.findIndex(
      (item) => item.track_id === activeRecommendation.track_id
    );

    if (currentIndex < 0) {
      return;
    }

    const nextIndex = (currentIndex + 1) % result.recommendations.length;
    setSelectedRecommendationId(result.recommendations[nextIndex]?.track_id ?? "");
    setShouldAutoplay(true);
  }

  async function handleDjPrompt(rawText: string) {
    const message = rawText.trim();

    if (!message || chatLoading) {
      return;
    }

    setDjInput("");
    setChatError("");

    const userMessage = createMessage("user", message);
    const nextMessages = [...messagesRef.current, userMessage];

    setMessages(nextMessages);
    setChatLoading(true);

    try {
      const chatTurn = await fetchChatTurn({
        moodId: selectedMood,
        message,
        freeText: message,
        history: trimChatHistory(nextMessages)
      });

      applyRecommendationState(chatTurn.recommendation);
      setChatProviderLabel(chatTurn.provider_label);
      setFreeText(message);
      setShouldAutoplay(true);
      await refreshStationPlan(selectedMood, message);

      setMessages((current) => [
        ...current,
        createMessage("ai", chatTurn.reply_text, chatTurn.mode === "rule_based" ? "FALLBACK" : "ON AIR")
      ]);
    } catch (requestError) {
      const detail = requestError instanceof Error ? requestError.message : "主持人回复失败";
      const offline = /HOST_CHAT_OFFLINE|主持人已下线|503/i.test(detail);

      setChatError(detail);
      setMessages((current) => [...current, createMessage("ai", detail, offline ? "OFFLINE" : "ERROR")]);
    } finally {
      setChatLoading(false);
    }
  }

  function onChatSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void handleDjPrompt(djInput);
  }

  const presets = bootstrap?.moodPresets ?? [];
  const queue = result?.recommendations ?? [];

  return (
    <main className="radio-shell">
      <header className="hero-card">
        <p className="eyebrow">LOCAL AI RADIO</p>
        <h1>聊天驱动歌单</h1>
        <p className="hero-copy">
          你一句话点歌或描述心情，AI 会把命中的歌曲放到队列前面，再补齐整组可连续播放的 30 首候选。
        </p>
        <div className="hero-meta">
          <span>{providerStatus?.provider === "disabled" ? "本地优先" : "本地 + 外部补搜"}</span>
          <span>{chatProviderLabel || "等待对话"}</span>
          <span>{formatTrackLabel(activeRecommendation)}</span>
        </div>
      </header>

      <section className="main-grid">
        <article className="panel player-panel">
          <div className="panel-head">
            <p className="eyebrow">Now Playing</p>
            <h2>{activeRecommendation?.title ?? "等待播放"}</h2>
          </div>

          <p className="sub-copy">{activeRecommendation?.artist ?? "还没有选中歌曲"}</p>
          <p className="sub-copy">{activeRecommendation?.fit_summary ?? "发送一句话后会自动更新。"}</p>

          <div className="playback-meta" data-testid="resolved-source-card">
            {resolvedSource
              ? `${resolvedSource.source} / ${resolvedSource.resolution_status}`
              : "等待解析播放源"}
          </div>

          {playback?.playable && playback.stream_url ? (
            <audio
              controls
              onEnded={handlePlayNext}
              preload="metadata"
              ref={audioRef}
              src={playback.stream_url}
            />
          ) : (
            <div className="placeholder">{playback?.note ?? (playbackError || "暂无可播放地址")}</div>
          )}

          {(musicSearchLoading || playbackLoading) && <p className="status-line">正在解析音源...</p>}
          {musicSearchError && <p className="status-line error">{musicSearchError}</p>}

          <div className="mood-row">
            {presets.map((preset: MoodPreset) => (
              <button
                className={preset.id === selectedMood ? "mood-chip active" : "mood-chip"}
                key={preset.id}
                onClick={() => void handleGenerate(preset.id)}
                type="button"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </article>

        <article className="panel queue-panel">
          <div className="panel-head">
            <p className="eyebrow">Queue</p>
            <h2>播放队列</h2>
          </div>

          <p className="sub-copy">默认从队列最上面开始，播完自动顺序往后。</p>

          <div className="queue-list">
            {queue.length > 0 ? (
              queue.map((item, index) => (
                <button
                  className={item.track_id === activeRecommendation?.track_id ? "queue-item active" : "queue-item"}
                  key={item.track_id}
                  onClick={() => {
                    setSelectedRecommendationId(item.track_id);
                    setShouldAutoplay(true);
                  }}
                  type="button"
                >
                  <span className="queue-index">{String(index + 1).padStart(2, "0")}</span>
                  <span className="queue-copy">
                    <strong>{item.title}</strong>
                    <span>{item.artist}</span>
                  </span>
                </button>
              ))
            ) : (
              <p className="status-line">还没有推荐队列。</p>
            )}
          </div>

          <label className="debug-toggle">
            <input
              checked={showDebugSources}
              data-testid="debug-sources-toggle"
              onChange={(event) => setShowDebugSources(event.target.checked)}
              type="checkbox"
            />
            <span>显示调试用来源候选列表</span>
          </label>

          {showDebugSources ? (
            <div className="debug-list" data-testid="debug-source-list">
              {(musicSearch?.results ?? []).map((item) => (
                <div
                  className="debug-item"
                  data-testid="debug-source-item"
                  key={`${item.source}-${item.track_id}`}
                >
                  <p>
                    {item.source} / {item.resolution_status}
                  </p>
                  <strong>{item.title}</strong>
                  <span>{item.artist}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>

        <article className="panel chat-panel">
          <div className="panel-head">
            <p className="eyebrow">Host Chat</p>
            <h2>和主持人说句话</h2>
          </div>

          <div className="chat-log" ref={chatLogRef}>
            {messages.map((message) => (
              <div className={`chat-bubble ${message.role}`} key={message.id}>
                <div className="chat-meta">
                  <span>{message.role === "ai" ? "Claudio" : message.role === "user" ? "你" : "系统"}</span>
                  <span>{message.timestamp}</span>
                </div>
                <p>{message.text}</p>
                {message.status ? <span className="chat-status">{message.status}</span> : null}
              </div>
            ))}
          </div>

          {chatLoading ? <p className="status-line">主持人正在编排中...</p> : null}
          {chatError ? <p className="status-line error">{chatError}</p> : null}

          <form className="chat-composer" onSubmit={onChatSubmit}>
            <input
              disabled={chatLoading}
              onChange={(event) => setDjInput(event.target.value)}
              placeholder="给主持人一句指令，比如：今晚想听更松一点。"
              value={djInput}
            />
            <button className="send-button" disabled={chatLoading} type="submit">
              {chatLoading ? "回应中" : "发送"}
            </button>
          </form>

          <div className="quick-prompts">
            {quickPrompts.map((prompt) => (
              <button
                className="ghost-button"
                disabled={chatLoading}
                key={prompt}
                onClick={() => void handleDjPrompt(prompt)}
                type="button"
              >
                {prompt}
              </button>
            ))}
          </div>
        </article>
      </section>

      <section className="secondary-grid">
        <article className="panel plan-panel">
          <div className="panel-head">
            <p className="eyebrow">Station Plan</p>
            <h2>后端编排草案</h2>
          </div>
          <p className="sub-copy">这里展示后端编排的时段块。天气和地理位置暂时不作为前端强依赖。</p>

          <div className="plan-list">
            {stationPlan?.blocks.map((block) => (
              <div className="plan-item" key={block.slot}>
                <p className="slot">{block.slot}</p>
                <div>
                  <strong>{block.title}</strong>
                  <p>{block.summary}</p>
                </div>
              </div>
            )) ?? <p className="status-line">等待后端返回编排。</p>}
          </div>
        </article>

        <article className="panel status-panel">
          <div className="panel-head">
            <p className="eyebrow">Status</p>
            <h2>当前状态</h2>
          </div>

          <p>推荐模式：{result?.recommender.active_mode ?? "--"}</p>
          <p>推荐提供方：{result?.recommender.provider_label ?? "--"}</p>
          <p>音源状态：{providerStatus?.note ?? "--"}</p>
          <p>当前提示词：{freeText}</p>
        </article>
      </section>

      {(loading || error) && (
        <section className="overlay-panel">
          {loading ? <p>正在启动本地电台...</p> : null}
          {error ? <p className="status-line error">{error}</p> : null}
        </section>
      )}
    </main>
  );
}
