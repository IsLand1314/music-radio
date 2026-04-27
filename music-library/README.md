# 本地音乐目录

把以后下载好的本地音乐放在这里，API 会把这里当作本地音乐兜底来源。

建议命名格式：
- `歌手 - 歌名.mp3`
- `歌手 - 歌名.flac`
- `歌手-歌名.mp3`
- `歌手-歌名.flac`

当前实现同时兼容带空格和不带空格的连字符命名。

当前搜索逻辑会递归扫描以下扩展名：
- `.mp3`
- `.flac`
- `.wav`
- `.m4a`
- `.aac`
- `.ogg`

## 本地歌库说明文件

现在除了扫描音频文件，系统还会读取：

- [music-library/local-library.json](/g:/code/music-radio/music-library/local-library.json)

这个文件用来告诉 AI：

- 歌名和歌手是谁
- 适合什么场景
- 氛围更偏什么
- 本地优先还是需要外部兜底

运行时行为：

1. 先扫描 `music-library/` 里的实际音频文件
2. 再用 `local-library.json` 里的说明覆盖细节
3. 如果你新加了一首歌但还没写说明，系统也会先识别到，只是会显示通用描述

## 后续新增本地歌曲怎么写

1. 先把音频文件放进 `music-library/`
2. 尽量保持文件名接近 `歌手-歌名.mp3`
3. 在 `music-library/local-library.json` 的 `tracks` 里新增一条
4. 至少补这些字段：
   `file_path`、`title`、`artist`、`moods`、`energy`、`tags`、`description`
5. 如果你知道可用的网易云 song id，再补 `netease_song_id`

可以直接参考现有条目复制一份，再改成新歌的信息。

字段建议：

- `moods`：支持自由扩展；建议至少保留一个基础情绪（如 `focused` / `calm` / `energized`），再叠加你自己的标签（如 `late-night`、`nostalgic`、`healing`）。
- `energy`：只填 `low`、`medium`、`high`
- `tags`：写 3 到 6 个最能描述场景的关键词
- `description`：直接写“适合什么时候听、氛围如何”
- `talking_points`：可选，想让主播更会说这首歌时再补
