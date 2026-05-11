# Claudio Local Hub (apps/api)

本服务是播放器的本地 Node.js 中枢，核心职责：
- 意图路由（play / pause / next / plan / chat）
- 上下文窗口组装（user + weather + schedule）
- AI 主持人决策（OpenAI-compatible + fallback）
- 队列与播放状态记忆（state.db.json）
- 本地优先音乐检索与播放解析
- 今日编排生成
- 可选 TTS 语音缓存

## 配置文件
真实配置统一放在：
- `apps/api/.env.local`

模板文件：
- `apps/api/.env.example`

## 关键接口
- `GET /api/bootstrap`
- `GET /api/player/state`
- `POST /api/player/search`
- `POST /api/player/select`
- `POST /api/player/next`
- `POST /api/player/pause`
- `GET /api/player/current/resolve`
- `GET /api/player/audio/file`
- `POST /api/chat`
- `GET /api/plan/today`
- `GET /api/tts/file`

## 运行
```powershell
npm run dev --workspace @music-radio/api
```

## 说明
- 真实 key 不要写回仓库。
- TTS 默认可降级，不阻塞主播放链路。
- 本地音频文件位于 `music-library/`，优先于外部搜索。
