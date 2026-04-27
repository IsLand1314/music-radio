process.stdin.setEncoding("utf8");

let prompt = "";

process.stdin.on("data", (chunk) => {
  prompt += chunk;
});

process.stdin.on("end", () => {
  const selected = [...prompt.matchAll(/"track_id":"([^"]+)"/g)].map((item) => item[1]).slice(0, 3);

  process.stdout.write(
    JSON.stringify({
      selected_track_ids: selected.length > 0 ? selected : ["fallback-track-id"],
      planner_summary: "example child process planner selected the top catalog candidates",
      confidence: 0.66
    })
  );
});
