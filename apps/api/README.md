# API 配置说明

## API key 配置文件在哪

本地开发时，所有后端相关的 API key 都统一放在：

- [apps/api/.env.local](/g:/code/music-radio/apps/api/.env.local)

仓库里只保留模板文件：

- [apps/api/.env.example](/g:/code/music-radio/apps/api/.env.example)

使用方式：

1. 复制 `apps/api/.env.example` 为 `apps/api/.env.local`
2. 把真实 key 填进 `apps/api/.env.local`
3. 启动 `@music-radio/api`

注意：

- 真实 key 不要写回仓库
- `.gitignore` 已忽略 `apps/api/.env.local`
- `.gitignore` 已忽略根目录 `config.json`
- API 启动时会自动读取 `apps/api/.env.local`
- 如果你使用 `config.json`，请从 [config.example.json](/g:/code/music-radio/config.example.json) 复制一份再改

## 天气 adapter 接入点在哪

天气 adapter 的主入口在：

- [apps/api/src/lib/station-adapters.ts](/g:/code/music-radio/apps/api/src/lib/station-adapters.ts)

`WEATHER_API_URL`、高德天气、OpenWeather、provider 降级链、浏览器定位上下文和调试信息都写在这里。

本地环境变量加载入口在：

- [apps/api/src/lib/env.ts](/g:/code/music-radio/apps/api/src/lib/env.ts)
- [apps/api/src/index.ts](/g:/code/music-radio/apps/api/src/index.ts)

## 当前默认策略

当前默认顺序是：

```env
WEATHER_PROVIDER_ORDER=amap,openweather
```

## AI 推荐器配置

当前推荐入口支持：

- `child_process`
- `openai_compatible`
- `rule_based`

如果要接入你自己的 OpenAI 兼容接口，请把下面这些值写进本地 [apps/api/.env.local](/g:/code/music-radio/apps/api/.env.local)：

```env
AI_RECOMMENDER_MODE=openai_compatible
OPENAI_BASE_URL=https://api-inference.modelscope.cn/v1/
OPENAI_MODEL=deepseek-ai/DeepSeek-V3.2
OPENAI_API_KEY=your_real_key
AI_REQUEST_TIMEOUT_MS=45000
```

如果你和现在一样，远端 API 可能不稳定，同时本地已经部署了 Ollama，可以加上：

```env
OLLAMA_FALLBACK_ENABLED=1
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=deepseek-r1:1.5b
```

说明：

- AI 配置优先级：根目录 `config.json` > `apps/api/.env.local`
- `config.json` 现在支持两种格式：
  - 旧格式：`Providers + Router`
  - 简化格式：`openai_compatible.base_url + api_key + model`（更接近 `module.py`）
- `OPENAI_BASE_URL` 可以只写站点根地址，当前实现会自动兼容补到 `/v1/chat/completions`
- 当主配置（`config.json` / `OPENAI_*`）请求失败时，会自动按顺序回退到 `OLLAMA_*`
- 如果你没写 `OLLAMA_MODEL`，但主 provider 已配置，系统会使用隐式默认模型 `deepseek-r1:1.5b` 回退（可用 `OLLAMA_IMPLICIT_MODEL` 覆盖）
- `OLLAMA_REQUEST_TIMEOUT_MS` 可单独控制回退请求超时（默认 8000ms）
- OpenAI 兼容端点如果不支持 `response_format=json_object`，后端会自动重试一次普通 JSON 约束模式
- 默认超时现在是 45 秒，避免冷启动模型频繁超时
- 推荐 prompt 现在会读取当前天气、当前位置、时区和前端写入的个人日程上下文
- `POST /api/chat` 也会复用同一套 OpenAI 兼容配置，给聊天面板返回真正的主播回复
- 真实 key 仍然只放在 `apps/api/.env.local`，不要写回仓库

## AI 电台人设模板位置

人设模板代码在：

- [apps/api/src/lib/host-persona.ts](/g:/code/music-radio/apps/api/src/lib/host-persona.ts)

你可以直接调整：

- `radioHostPersonaTemplate.roleDescription`：角色设定
- `radioHostPersonaTemplate.coreRules`：强约束规则
- `radioHostPersonaTemplate.outputRules`：输出格式约束
- `radioHostPersonaTemplate.fewShotStyle`：风格示例

这份模板会在 `POST /api/chat` 的 system prompt 中动态注入天气、日程、时段和心情上下文，统一聊天主播口吻。

## 前端个人日程 / 日志文件

前端现在可以直接通过 API 读写个人日程与日志，后端会把它们落到：

- [apps/api/logs/station-journal.json](/g:/code/music-radio/apps/api/logs/station-journal.json)

对应接口：

- `GET /api/station/journal`
- `POST /api/station/journal/entries`
- `PUT /api/station/journal/entries/:entryId`
- `DELETE /api/station/journal/entries/:entryId`

行为说明：

- 前端写入的 `schedule` 项会被 `schedule adapter` 直接读取
- `GET /api/station/plan/today` 和 `GET /api/station/runtime/today` 会把这些内容汇总成当天的 schedule 上下文
- 这个文件属于本地个人数据，已经加入 `.gitignore`

## 本地歌库元数据

除了直接扫描 `music-library/` 里的音频文件，后端现在还会读取：

- [music-library/local-library.json](/g:/code/music-radio/music-library/local-library.json)

作用：

- 给每首本地歌补齐场景、氛围和主播说明
- 让 AI 推荐直接读取这些描述
- 让新加进来的本地歌曲即使暂时没写说明，也先能被识别到
- `moods` 现在支持自由扩展（不仅限于 `focused/calm/energized`）

当前默认策略：

1. AI catalog 默认优先来自 `local-library.json`（不再依赖 `playlists.json` 静态种子）
2. `api-enhanced` 会按当前氛围补充外部候选，和本地歌库一起进入推荐编排
3. 本地没有命中时，搜索和播放会继续退到 `api-enhanced`
4. 网易云扫码登录只用于导入歌单，不是播放前置条件
5. 如果你要临时启用静态 `playlists.json` 种子，可在本地设置：
   `CATALOG_INCLUDE_STATIC_PLAYLIST_SEEDS=1`

## 网易云登录与歌单导入

当前本地后端新增了 NeteaseCloudMusicApi 账号与导入接口：

- `GET /api/music/netease/account`
- `POST /api/music/netease/login/qr/start`
- `GET /api/music/netease/login/qr/check?key=...`
- `POST /api/music/netease/logout`
- `GET /api/music/netease/playlists`
- `POST /api/music/netease/playlists/import`

本地持久化文件：

- 登录 cookie：`apps/api/runtime/netease-session.json`
- 导入歌单种子：[music-library/playlists/user-imported-playlists.json](/g:/code/music-radio/music-library/playlists/user-imported-playlists.json)

说明：

- 二维码登录成功后，会把 cookie 只保存在本地运行目录，不写进仓库
- 导入后的歌单会被并入当前推荐 catalog
- 导入曲目会带 `verified` 的 `netease_song_id`，因此可以直接进入 AI 推荐与播放候选链路
- 即使不登录，当前系统也能继续走“本地优先 + api-enhanced 兜底”的音乐获取路径

行为顺序：

1. 如果配置了 `WEATHER_API_URL`，先请求它
2. 如果失败，再按 `WEATHER_PROVIDER_ORDER` 继续降级
3. 如果前端传来了浏览器定位坐标，优先按当前位置查天气
4. 默认是高德优先，OpenWeather 兜底
5. 全部失败时，天气 adapter 会降级回 mock

## 高德天气配置

推荐配置：

```env
WEATHER_ADAPTER_MODE=configured
WEATHER_PROVIDER_ORDER=amap,openweather
WEATHER_AMAP_API_KEY=你的高德 key
WEATHER_AMAP_CITY=310000
WEATHER_LOCATION_LABEL=上海市
```

说明：

- `WEATHER_AMAP_CITY` 建议直接用城市 adcode，例如上海 `310000`
- 当前前端会优先把浏览器经纬度传给后端；只有拿不到浏览器定位时，才会退回 `WEATHER_AMAP_CITY`
- 高德控制台里的 key 名称，例如 `audio`，只是控制台里的应用名，不需要写进代码

## OpenWeather 配置

用于高德失败后的兜底：

```env
WEATHER_OPENWEATHER_API_KEY=你的 OpenWeather key
WEATHER_OPENWEATHER_LOCATION=Shanghai,CN
```

也可以使用经纬度：

```env
WEATHER_OPENWEATHER_LAT=31.2304
WEATHER_OPENWEATHER_LON=121.4737
```

## 天气调试接口

当前已新增天气调试接口：

- `GET /api/station/weather/debug`

这个接口会直接返回：

- 本次最终命中的天气 provider
- 前序哪些 provider 失败了
- 失败原因
- 本次请求到底是用浏览器定位，还是退回默认城市
- 当前后端日志文件路径

前端当前会直接读取这个接口，并把地点、provider 与尝试链显示在 day plan / runtime 面板中。

## 日志文件在哪

后端运行日志会写到：

- [apps/api/logs/runtime.log](/g:/code/music-radio/apps/api/logs/runtime.log)

规则：

- 每次 API 进程启动时都会覆盖重写这个文件
- warning 和 error 都会写进去
- error 会用 `!!!` 强调

目前已经写入日志的重点场景：

- 天气 provider 请求失败
- 高德降级到 OpenWeather
- 所有天气 provider 都失败，最终回退到 mock
- API 启动失败
- 未处理的后端异常

## 未来 adapter 的 key 也统一放这里

后续 `TTS / 设备 / 日程` 的真实 API key 也统一放到：

- [apps/api/.env.local](/g:/code/music-radio/apps/api/.env.local)

当前约定的占位字段在 [apps/api/.env.example](/g:/code/music-radio/apps/api/.env.example) 里已经预留：

- 日程：
  - `SCHEDULE_API_KEY`
  - `SCHEDULE_BASE_URL`
  - `SCHEDULE_CALENDAR_ID`
- TTS：
  - `TTS_PROVIDER`
  - `TTS_API_KEY`
  - `TTS_BASE_URL`
  - `TTS_FISHAUDIO_MODEL`
  - `TTS_VOICE`
- 设备：
  - `DEVICE_API_KEY`
  - `DEVICE_BASE_URL`
  - `DEVICE_TARGET`

即使现在这些 adapter 还没完全接通，也继续沿用同一套本地配置文件，不要把 key 分散到别的文件里。

## FishAudio TTS 接入点

TTS 执行层主入口在：

- [apps/api/src/lib/tts-adapter.ts](/g:/code/music-radio/apps/api/src/lib/tts-adapter.ts)
- [apps/api/src/lib/host-runtime.ts](/g:/code/music-radio/apps/api/src/lib/host-runtime.ts)
- [apps/api/src/index.ts](/g:/code/music-radio/apps/api/src/index.ts)

当前行为：

1. `say / segue / announce` 会在 runtime 构建阶段真正调用 TTS provider
2. 成功时会把音频落到本地运行目录，并通过 `GET /api/station/tts/file` 返回
3. 失败时不会卡住主链路，而是明确退回文本播报，并把错误写到 `runtime.log`

当前 FishAudio 相关 key 仍然统一放在：

- [apps/api/.env.local](/g:/code/music-radio/apps/api/.env.local)

推荐配置：

```env
TTS_ADAPTER_MODE=configured
TTS_PROVIDER=fishaudio
TTS_API_KEY=你的 FishAudio key
TTS_BASE_URL=https://api.fish.audio
TTS_FISHAUDIO_MODEL=s2-pro
# 可选
# TTS_VOICE=你的 FishAudio reference_id
```

说明：

- `TTS_VOICE` 不填时，当前实现会先尝试 FishAudio 默认 voice
- 如果你后面要固定某个 voice，直接在 `apps/api/.env.local` 改 `TTS_VOICE`
- Runtime 面板会显示当前 TTS provider，并在成功时给出可试听音频

## 这次实际联调结果

这次我用你提供的 key 做了临时联网验证，但没有把真实 key 写进仓库。

观测结果：

- 高德天气可正常返回，上海样本返回为 `多云`，温度 `22`
- OpenWeather 也可正常返回，上海样本返回为 `晴`，温度约 `23.92`
- FishAudio 的 `/model` 可正常返回公开中文 voice 列表
- FishAudio 的 `/v1/tts` 在本地探测时返回了 `HTTP 402`

从当前项目视角看：

- 高德更适合作为国内默认天气源
- OpenWeather 更适合作为国际化兜底源
- FishAudio 的接入链路已经落地，但你当前这个 key 是否具备可合成额度，还需要你本地再实际点一次 runtime 面板确认

所以当前代码默认就是：

```env
WEATHER_PROVIDER_ORDER=amap,openweather
```

## 官方音乐凭据透传（可选）

如果你有官方分配的 `AppID / AppSecret / PubKey / PrivateKey`，现在可以放在：

- `apps/api/.env.local`

示例：

```env
NETEASE_APP_ID=your_app_id
NETEASE_APP_SECRET=your_app_secret
NETEASE_PUB_KEY=your_pub_key
NETEASE_PRIVATE_KEY=your_private_key
```

后端会把这些值作为请求头透传给 `NETEASE_API_BASE_URL` 指向的服务，
用于你本地 `api-enhanced` 网关或自建网关做签名鉴权。仓库里不要提交真实密钥。

## 当前默认关闭 TTS

为了优先保证聊天和歌单链路，`.env.example` 已把 `TTS_ADAPTER_MODE` 默认改为 `disabled`。
如果后续要恢复语音播报，再改成 `configured` 即可。
