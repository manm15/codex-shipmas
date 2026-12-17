// Local production rehearsal. Never pass credentials to this script.
import assert from "node:assert/strict";
const args = process.argv.slice(2);
const strict = args.includes("--live");
const base = new URL(
  args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:3000",
);
const gaps = [];
async function call(route, body, status = 200) {
  const response = await fetch(new URL("/api/" + route, base), {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, status, route);
  return response;
}
const health = await (await call("health")).json();
assert.equal(health.ok, true);
await call("audit", { username: "../bad" }, 400);
for (const [username, score, tier] of [
  ["chaos-elf", 12, "PURE_COAL"],
  ["kind-elf", 94, "CERTIFIED_NICE"],
  ["torvalds"],
  ["vercel/next.js"],
  ...(strict ? [["openai"]] : []),
]) {
  const [audit, pulls] = await Promise.all(
    ["audit", "pulls"].map(async (route) =>
      (await call(route, { username })).json(),
    ),
  );
  const { stats } = audit;
  assert.equal(stats.sampleCommits.length, stats.commitsAnalysed);
  assert.equal(audit.carol.lines.length, 4);
  assert.ok(Array.isArray(pulls.rows));
  if (score !== undefined) {
    assert.equal(audit.score, score);
    assert.equal(audit.tier, tier);
    assert.equal(stats.dataSource, "preset_fallback");
    assert.deepEqual(pulls.rows, []);
  } else if (username.includes("/")) {
    assert.ok(
      [...stats.sampleCommits, ...pulls.rows].every(
        (row) => row.repo === username,
      ),
    );
  }
  if (score === undefined) {
    if (stats.dataSource !== "github_live" || !stats.commitsAnalysed)
      gaps.push(username + " commits");
    if (!pulls.rows.length) gaps.push(username + " PRs");
    for (const row of pulls.rows) {
      assert.equal(row.kind, "pr");
      assert.match(row.ref, /^#\d+$/);
      assert.ok(row.label && Number.isFinite(Date.parse(row.utc)));
    }
  }
  console.log(
    username,
    stats.dataSource,
    stats.commitsAnalysed,
    "commits,",
    pulls.rows.length,
    "PRs",
    audit.tier,
  );
}
if (!health.hasServerOpenAiKey) {
  assert.deepEqual(await (await call("tts", { text: "Ho!" })).json(), {
    fallback: true,
  });
}
if (gaps.length) {
  console.warn("Live evidence missing for", gaps.join(", "));
  if (strict) process.exitCode = 1;
  else console.log("Fallback routes passed. Live verification incomplete.");
} else console.log("Routes passed with live GitHub commits and PRs.");
