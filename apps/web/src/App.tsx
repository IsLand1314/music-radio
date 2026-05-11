import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

type ApiHealth = {
  name: string;
  status: "configured" | "mock" | "disabled";
  note: string;
};

type BootstrapResponse = {
  app_name: string;
  tagline: string;
  api_health: ApiHealth[];
  architecture: {
    player: string;
    server: string;
    apis: string[];
  };
};

type PlayerTrack = {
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

type PlayerState = {
  queue: PlayerTrack[];
  current_index: number;
  is_playing: boolean;
  updated_at: string;
  last_message: string;
};

type DayPlan = {
  generated_at: string;
  weather: {
    condition: string;
    temperature_c: number;
    location: string;
    provider: string;
  };
  schedule: {
    summary: string;
    next_event?: string;
  };
  blocks: Array<{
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
  }>;
};

type ChatResponse = {
  provider_label: string;
  reply: string;
  state: PlayerState;
  plan: DayPlan;
};

type ChatLine = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

type BrowserLocation = {
  latitude: number;
  longitude: number;
  label?: string;
};

async function parseJson<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as T & { message?: string };

  if (!response.ok) {
    throw new Error(payload.message ?? "request failed");
  }

  return payload;
}

async function fetchBootstrap() {
  return parseJson<BootstrapResponse>(await fetch("/api/bootstrap"));
}

async function fetchPlayerState() {
  return parseJson<PlayerState>(await fetch("/api/player/state"));
}

async function resolveCurrentTrack() {
  return parseJson<PlayerTrack | { message: string }>(await fetch("/api/player/current/resolve"));
}

function getBrowserLocation(): Promise<BrowserLocation | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: false,
        timeout: 4000,
        maximumAge: 5 * 60 * 1000
      }
    );
  });
}

async function fetchDayPlan(options?: { forceRefresh?: boolean; includeLocation?: boolean }) {
  const params = new URLSearchParams();
  if (options?.forceRefresh) {
    params.set("forceRefresh", "true");
  }

  if (options?.includeLocation) {
    const browserLocation = await getBrowserLocation();
    if (browserLocation) {
      params.set("lat", String(browserLocation.latitude));
      params.set("lon", String(browserLocation.longitude));
      if (browserLocation.label) {
        params.set("locationLabel", browserLocation.label);
      }
    }
  }

  const queryString = params.toString();
  const query = queryString ? `?${queryString}` : "";
  return parseJson<DayPlan>(await fetch(`/api/plan/today${query}`));
}

async function searchQueue(query: string) {
  return parseJson<{ query: string; queue: PlayerTrack[]; warning?: string }>(
    await fetch("/api/player/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ query })
    })
  );
}

async function selectTrack(index: number) {
  return parseJson<PlayerState>(
    await fetch("/api/player/select", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ index })
    })
  );
}

async function nextTrack() {
  return parseJson<PlayerState>(
    await fetch("/api/player/next", {
      method: "POST"
    })
  );
}

async function pauseTrack() {
  return parseJson<PlayerState>(
    await fetch("/api/player/pause", {
      method: "POST"
    })
  );
}

async function chat(message: string) {
  return parseJson<ChatResponse>(
    await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message })
    })
  );
}

function lineId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [state, setState] = useState<PlayerState | null>(null);
  const [resolvedTrack, setResolvedTrack] = useState<PlayerTrack | null>(null);
  const [plan, setPlan] = useState<DayPlan | null>(null);
  const [chatLines, setChatLines] = useState<ChatLine[]>([]);
  const [chatProvider, setChatProvider] = useState("Local Rule Brain");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [busy, setBusy] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const queue = state?.queue ?? [];
  const currentTrack = useMemo(() => {
    if (!state) {
      return null;
    }

    return queue[state.current_index] ?? null;
  }, [queue, state]);

  async function refreshStateAndResolve() {
    const latestState = await fetchPlayerState();
    setState(latestState);

    const resolved = await resolveCurrentTrack();

    if ("track_id" in resolved) {
      setResolvedTrack(resolved);
    } else {
      setResolvedTrack(null);
    }
  }

  useEffect(() => {
    let active = true;

    async function boot() {
      setLoading(true);
      setError("");

      try {
        const [bootInfo, dayPlan] = await Promise.all([
          fetchBootstrap(),
          fetchDayPlan({
            forceRefresh: true,
            includeLocation: true
          })
        ]);

        if (!active) {
          return;
        }

        setBootstrap(bootInfo);
        setPlan(dayPlan);

        await refreshStateAndResolve();

        setChatLines([
          {
            id: lineId(),
            role: "assistant",
            text: "我是 Claudio，本地电台已上线。你可以直接点歌，比如：播放 九九八十一。"
          }
        ]);
      } catch (requestError) {
        if (!active) {
          return;
        }

        setError(requestError instanceof Error ? requestError.message : "启动失败");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void boot();

    return () => {
      active = false;
    };
  }, []);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = searchQuery.trim();

    if (!query || busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await searchQueue(query);
      await refreshStateAndResolve();
      setPlan(
        await fetchDayPlan({
          includeLocation: true
        })
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "搜索失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleSelect(index: number) {
    if (busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      const latestState = await selectTrack(index);
      setState(latestState);

      const resolved = await resolveCurrentTrack();
      if ("track_id" in resolved) {
        setResolvedTrack(resolved);
      }

      if (audioRef.current) {
        void audioRef.current.play().catch(() => {
          // Browser gesture policy can block autoplay.
        });
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "切歌失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleNext() {
    if (busy) {
      return;
    }

    setBusy(true);

    try {
      setState(await nextTrack());
      const resolved = await resolveCurrentTrack();
      if ("track_id" in resolved) {
        setResolvedTrack(resolved);
      }
      if (audioRef.current) {
        void audioRef.current.play().catch(() => {
          // Browser gesture policy can block autoplay.
        });
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "下一首失败");
    } finally {
      setBusy(false);
    }
  }

  async function handlePause() {
    if (busy) {
      return;
    }

    setBusy(true);

    try {
      setState(await pauseTrack());
      audioRef.current?.pause();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "暂停失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = chatInput.trim();

    if (!message || busy) {
      return;
    }

    setBusy(true);
    setError("");

    setChatLines((current) => [
      ...current,
      {
        id: lineId(),
        role: "user",
        text: message
      }
    ]);

    setChatInput("");

    try {
      const response = await chat(message);

      setState(response.state);
      setPlan(response.plan);
      setChatProvider(response.provider_label);
      setChatLines((current) => [
        ...current,
        {
          id: lineId(),
          role: "assistant",
          text: response.reply
        }
      ]);

      const resolved = await resolveCurrentTrack();
      if ("track_id" in resolved) {
        setResolvedTrack(resolved);
      }

      if (audioRef.current) {
        void audioRef.current.play().catch(() => {
          // Browser gesture policy can block autoplay.
        });
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "对话失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshPlan() {
    if (busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      setPlan(
        await fetchDayPlan({
          forceRefresh: true,
          includeLocation: true
        })
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "刷新计划失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="player-shell">
      <header className="topbar">
        <h1>{bootstrap?.app_name ?? "Claudio"}</h1>
        <form className="search-bar" onSubmit={handleSearch}>
          <input
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="搜索你感兴趣的内容，比如：九九八十一"
            value={searchQuery}
          />
          <button disabled={busy} type="submit">
            搜索
          </button>
        </form>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">播放器界面</p>
          <h2>{bootstrap?.tagline ?? "a player"}</h2>
          <p className="meta">
            {bootstrap?.architecture.player} · {bootstrap?.architecture.server}
          </p>
          <p className="meta">AI: {chatProvider}</p>
        </div>
        <div className="api-pills">
          {(bootstrap?.api_health ?? []).map((item) => (
            <span className={`pill ${item.status}`} key={item.name}>
              {item.name}
            </span>
          ))}
        </div>
      </section>

      <section className="grid">
        <article className="panel now-playing">
          <p className="eyebrow">Now Playing</p>
          <h3>{resolvedTrack?.title ?? currentTrack?.title ?? "等待播放"}</h3>
          <p className="track-artist">{resolvedTrack?.artist ?? currentTrack?.artist ?? "--"}</p>
          <p className="meta">来源: {resolvedTrack?.source ?? currentTrack?.source ?? "--"}</p>

          {resolvedTrack?.playable && resolvedTrack.stream_url ? (
            <audio
              controls
              onEnded={() => {
                void handleNext();
              }}
              preload="metadata"
              ref={audioRef}
              src={resolvedTrack.stream_url}
            />
          ) : (
            <p className="empty">当前歌曲暂无可播放地址</p>
          )}

          <div className="controls">
            <button disabled={busy} onClick={() => void handlePause()} type="button">
              暂停
            </button>
            <button disabled={busy} onClick={() => void handleNext()} type="button">
              下一首
            </button>
          </div>
        </article>

        <article className="panel queue-panel">
          <p className="eyebrow">Queue</p>
          <h3>播放队列</h3>
          <div className="queue-list">
            {queue.map((track, index) => (
              <button
                className={index === state?.current_index ? "queue-item active" : "queue-item"}
                key={track.track_id}
                onClick={() => void handleSelect(index)}
                type="button"
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{track.title}</strong>
                  <p>{track.artist}</p>
                </div>
              </button>
            ))}
          </div>
        </article>

        <article className="panel chat-panel">
          <p className="eyebrow">Host Chat</p>
          <h3>和主持人说句话</h3>
          <div className="chat-log">
            {chatLines.map((line) => (
              <div className={`chat-line ${line.role}`} key={line.id}>
                <p>{line.text}</p>
              </div>
            ))}
          </div>

          <form className="chat-form" onSubmit={handleChat}>
            <input
              onChange={(event) => setChatInput(event.target.value)}
              placeholder="比如：播放 九九八十一，或者晚上想听更放松一点"
              value={chatInput}
            />
            <button disabled={busy} type="submit">
              发送
            </button>
          </form>
        </article>
      </section>

      <section className="panel plan-panel">
        <p className="eyebrow">本地服务器计划</p>
        <h3>今日编排</h3>
        <div className="controls">
          <button disabled={busy} onClick={() => void handleRefreshPlan()} type="button">
            强制刷新天气与计划
          </button>
        </div>
        <p className="meta">
          {plan?.weather.location} · {plan?.weather.condition} · {plan?.weather.temperature_c}°C
        </p>
        <p className="meta">{plan?.schedule.summary}</p>

        <div className="plan-list">
          {(plan?.blocks ?? []).map((block) => (
            <div className="plan-item" key={block.id}>
              <strong>{block.title}</strong>
              <p>{block.window}</p>
              <p>{block.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {(loading || error) && (
        <section className="status-layer">
          {loading ? <p>正在启动本地播放器与中枢...</p> : null}
          {error ? <p className="error">{error}</p> : null}
        </section>
      )}
    </main>
  );
}
