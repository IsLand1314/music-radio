# AI_RECOMMENDER_COMMAND Example

Use the child-process recommender route with:

```powershell
$env:AI_RECOMMENDER_MODE = "child_process"
$env:AI_RECOMMENDER_COMMAND = "node apps/api/examples/ai-recommender-child-example.mjs"
npm.cmd run dev:api
```

Contract:

1. The API writes the planner prompt to `stdin`.
2. The child process must print JSON to `stdout` only.
3. The JSON shape must be:

```json
{
  "selected_track_ids": ["track-id-1", "track-id-2"],
  "planner_summary": "why these tracks were selected",
  "confidence": 0.82
}
```

Replace the example command with your real local model or subscription-backed subprocess once the wiring is confirmed.
