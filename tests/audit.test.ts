import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { parseTarget, linkFor } from "../src/lib/target";
import { tierFor, scoreFor } from "../src/lib/metrics";
import { fallback } from "../src/lib/fallback";
import { statsFor, preset } from "../src/data/presets";
import { makeSheet } from "../src/lib/sheet";
import { minuteBudget, validateCopy } from "../src/lib/openai";
import { POST as audit } from "../src/app/api/audit/route";
import { POST as pulls } from "../src/app/api/pulls/route";
import { POST as speak } from "../src/app/api/tts/route";
const nativeFetch = global.fetch;
const original = process.env.OPENAI_API_KEY;
const githubToken = process.env.GITHUB_TOKEN;
beforeEach(() => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.GITHUB_TOKEN;
});
afterEach(() => {
  if (githubToken === undefined) delete process.env.GITHUB_TOKEN;
  else process.env.GITHUB_TOKEN = githubToken;
  global.fetch = nativeFetch;
  if (original === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = original;
});
const req = (username: string, key?: string) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: key ? { "x-openai-api-key": key } : {},
    body: JSON.stringify({ username, text: "Ho!" }),
  });
test("accepts profiles and repos only", () => {
  for (const s of ["@Alice", "https://github.com/Alice/", "Alice"])
    assert.equal(parseTarget(s)?.slug, "Alice");
  assert.equal(parseTarget("github.com/a/x.js")?.repo, "x.js");
  assert.equal(
    parseTarget("https://www.github.com/Alice/x%2Ejs/?tab=readme#build")?.slug,
    "Alice/x.js",
  );
  for (const link of [
    "https://github.com/Alice/workshop.git",
    "github.com/Alice/workshop/tree/feat/new-sleigh",
    "https://github.com/Alice/workshop/pull/17#discussion_r123",
    "https://github.com/Alice/workshop/issues/3?tab=comments",
    "https://github.com/Alice/workshop/blob/main/path%20to/file.js",
  ]) assert.equal(parseTarget(link)?.slug, "Alice/workshop");
  assert.equal(linkFor("a/x.js"), "/u/a?repo=x.js");
  for (const s of [
    "",
    "a/..",
    "x//y",
    "x/z?x",
    "a/b/c",
    "https://x.com/u",
    "a/%2f",
    "https://github.com/a/x%2Fy",
    "https://github.com/a/x%2Fy/tree/main",
    "https://github.com/a/b/unrecognized",
    "https://github.com/a/%2E%2E",
    "https://github.com/a/x%ZZ",
    "-a",
    "a--b",
    null,
    34,
  ])
    assert.equal(parseTarget(s), null);
});
test("tier boundaries and UTC scoring", () => {
  assert.deepEqual([0, 34, 35, 59, 60, 84, 85, 100].map(tierFor), [
    "PURE_COAL",
    "PURE_COAL",
    "ON_THIN_ICE",
    "ON_THIN_ICE",
    "MOSTLY_NICE",
    "MOSTLY_NICE",
    "CERTIFIED_NICE",
    "CERTIFIED_NICE",
  ]);
  const sample = (message: string, hour: string, n = 1) =>
    statsFor(
      "x",
      Array.from({ length: n }, () => ({
        repo: "x/y",
        date: "2025-12-20T" + hour + ":59:00Z",
        message,
      })),
    );
  assert.equal(sample("ok", "04").lateNightCommits, 1);
  assert.equal(sample("ok", "05").lateNightCommits, 0);
  assert.ok(scoreFor(sample("fix", "03")) >= 60);
  assert.ok(
    scoreFor(sample("fix", "03", 4)) < scoreFor(sample("fix", "02", 4)),
  );
  assert.ok(scoreFor(sample("Add tests for the sleigh", "12", 4)) >= 85);
  assert.equal(scoreFor(sample("WIP", "03", 20)), 0);
});
test("rehearsal fixtures deterministic, no live PRs on paper", () => {
  for (const [slug, score] of [
    ["chaos-elf", 12],
    ["kind-elf", 94],
  ] as const) {
    const out = fallback(preset(slug)!);
    assert.deepEqual(fallback(preset(slug)!), out);
    assert.equal(out.score, score);
    assert.equal(out.carol.lines.length, 4);
    assert.equal(
      makeSheet(out, [{ kind: "pr", label: "live", repo: "x/y", utc: "" }]).rows
        .length,
      out.stats.commitsAnalysed,
    );
  }
  assert.equal(fallback(statsFor("x")).receipts.length, 0);
  for (const slug of ["torvalds", "openai"]) {
    const cached = fallback(preset(slug)!);
    assert.match(cached.verdictSummary, /cached public GitHub sample/);
    assert.ok(
      cached.stats.sampleCommits.every((commit) =>
        commit.repo.startsWith(slug + "/"),
      ),
    );
  }
});
test("invalid input, upstream outage and absent profiles", async () => {
  delete process.env.OPENAI_API_KEY;
  global.fetch = async () => {
    throw Error("down");
  };
  assert.equal((await audit(req("../x"))).status, 400);
  assert.equal(
    (await (await audit(req("openai"))).json()).stats.dataSource,
    "preset_fallback",
  );
  assert.equal(
    (await (await audit(req("unavailable"))).json()).stats.commitsAnalysed,
    0,
  );
  assert.deepEqual(await (await pulls(req("unavailable"))).json(), {
    rows: [],
  });
  assert.deepEqual(await (await speak(req("x"))).json(), { fallback: true });
});
test("push events without commits, deduplication, author filter, PR mapping and isolated keys", async () => {
  const urls: string[] = [];
  const headers: Headers[] = [];
  global.fetch = async (url, init) => {
    const u = String(url);
    urls.push(u);
    headers.push(new Headers(init?.headers));
    if (u.includes("openai.com")) return new Response("", { status: 429 });
    if (u.includes("/search/issues"))
      return Response.json({
        items: [
          {
            repository_url: "https://api.github.com/repos/team/tools",
            created_at: "2025-12-21T00:00:00Z",
            number: 4,
            title: "Fix CI",
          },
        ],
      });
    if (u.includes("/events"))
      return Response.json([
        {
          type: "PushEvent",
          public: true,
          repo: { name: "team/tools" },
          payload: {},
        },
      ]);
    if (u.includes("/repos?")) return Response.json([]);
    if (u.includes("/commits?"))
      return Response.json(
        ["bob", "bob", "alice"].map((login) => ({
          sha: login,
          author: { login },
          commit: {
            message: "fix\nbody",
            author: { date: "2025-12-20T10:00:00Z" },
          },
        })),
      );
    return Response.json({ type: "User", public_repos: 3, followers: 4 });
  };
  const out = await (await audit(req("bob", "session"))).json();
  assert.equal(out.stats.commitsAnalysed, 1);
  assert.equal(out.stats.sampleCommits[0].message, "fix");
  assert.equal(out.aiMode, "fallback");
  assert.ok(
    urls.some((u) => u.includes("team/tools/commits?per_page=12&author=bob")),
  );
  const { rows } = await (await pulls(req("bob", "session"))).json();
  assert.equal(makeSheet(out, rows).rows[0].ref, "#4");
  urls.forEach((url, i) => {
    if (url.startsWith("https://api.github.com/"))
      assert.doesNotMatch(headers[i].get("authorization") ?? "", /session/);
  });
});
test("private repository is skipped", async () => {
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return Response.json({ private: true, full_name: "x/hidden" });
  };
  assert.equal(
    (await (await audit(req("x/hidden"))).json()).stats.commitsAnalysed,
    0,
  );
  assert.equal(calls, 2);
});
test("organization audits only sample repositories owned by that organization", async () => {
  global.fetch = async (input) => {
    const url = new URL(String(input));
    switch (url.pathname) {
      case "/users/ToyCo":
        return Response.json({
          type: "Organization",
          public_repos: 1,
          followers: 0,
        });
      case "/users/ToyCo/repos":
        return Response.json([]);
      case "/users/ToyCo/events/public":
        return Response.json(
          ["partner/workshop", "toyco/toys"].map((name) => ({
            type: "PushEvent",
            public: true,
            repo: { name },
          })),
        );
      case "/repos/toyco/toys/commits":
        return Response.json([
          {
            sha: "a",
            author: { login: "contributor" },
            commit: {
              message: "Add tests for toys",
              author: { date: "2025-12-20T12:00:00Z" },
            },
          },
        ]);
      default:
        assert.fail(`Unexpected GitHub request: ${url.pathname}`);
    }
  };

  const out = await (await audit(req("ToyCo"))).json();
  assert.deepEqual(
    out.stats.sampleCommits.map(({ repo }: { repo: string }) => repo),
    ["toyco/toys"],
  );
});
test("AI shape, fallback and key precedence for both endpoints", async () => {
  const copy = {
    headline: "Snow",
    verdictSummary: "Ready.",
    title: "Snowfall",
    lines: ["A", "B", "C", "D"],
    gift: "Bell",
    quip: "Ho!",
  };
  assert.ok(validateCopy(copy));
  for (const invalid of [
    null,
    {},
    { ...copy, lines: ["a"] },
    { ...copy, headline: "<script>" },
    { ...copy, score: 99 },
  ])
    assert.equal(validateCopy(invalid), null);
  process.env.OPENAI_API_KEY = "server";
  const keys: string[] = [];
  global.fetch = async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith("/repos"))
      return Response.json([
        {
          full_name: "ai-test-user/workshop",
          private: false,
          language: "TypeScript",
        },
      ]);
    if (path.endsWith("/events/public")) return Response.json([]);
    if (path.endsWith("/commits"))
      return Response.json([
        {
          sha: "test-commit",
          author: { login: "ai-test-user" },
          commit: {
            author: { date: "2025-12-20T10:00:00Z" },
            message: "Add tests for sleigh brakes",
          },
        },
      ]);
    if (path.startsWith("/users/"))
      return Response.json({ type: "User", public_repos: 1, followers: 0 });
    keys.push(new Headers(init?.headers).get("authorization")!);
    return path.endsWith("speech")
      ? new Response("sound", { headers: { "content-type": "audio/mpeg" } })
      : Response.json({
          choices: [
            {
              finish_reason: "stop",
              message: { content: JSON.stringify(copy) },
            },
          ],
        });
  };
  const demo = await (await audit(req("kind-elf", "browser"))).json();
  assert.equal(demo.aiMode, "fallback");
  assert.equal(demo.score, 94);
  for (const key of ["browser", undefined]) {
    const result = await (await audit(req("ai-test-user", key))).json();
    assert.equal(result.aiMode, "openai");
    assert.equal(result.score, scoreFor(result.stats));
    assert.equal(await (await speak(req("x", key))).text(), "sound");
  }
  assert.deepEqual(keys, [
    "Bearer browser",
    "Bearer browser",
    "Bearer server",
    "Bearer server",
  ]);
});
test("malformed and oversized JSON never starts a lookup", async () => {
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return Response.json({});
  };
  for (const body of [
    "{",
    JSON.stringify({ username: "valid", extra: "a".repeat(4096) }),
  ]) {
    const r = await audit(
      new Request("http://localhost/api/audit", { method: "POST", body }),
    );
    assert.equal(r.status, 400);
  }
  assert.equal(calls, 0);
});
test("personal public events cannot expose a now-private repo with a token", async () => {
  process.env.GITHUB_TOKEN = "mock-only";
  const paths: string[] = [];
  global.fetch = async (input) => {
    const path = new URL(String(input)).pathname;
    paths.push(path);
    if (path.endsWith("/repos")) return Response.json([]);
    if (path.endsWith("/public"))
      return Response.json([
        { type: "PushEvent", public: true, repo: { name: "moved/workshop" } },
      ]);
    if (path === "/repos/moved/workshop")
      return Response.json({ private: true, full_name: "moved/workshop" });
    return Response.json({ type: "User", followers: 1, public_repos: 0 });
  };
  const out = await (await audit(req("former-owner"))).json();
  assert.equal(out.stats.commitsAnalysed, 0);
  assert.ok(paths.includes("/repos/moved/workshop"));
  assert.ok(!paths.some((p) => p.endsWith("/commits")));
});
test("repo audit keeps all authors, uses UTC and scopes PR rows", async () => {
  const urls: string[] = [];
  global.fetch = async (input) => {
    const u = new URL(String(input));
    urls.push(u.href);
    if (u.pathname === "/search/issues")
      return Response.json({
        items: ["bell/ring", "other/project"].map((repo) => ({
          title: "Long title",
          repository_url: "https://api.github.com/repos/" + repo,
          created_at: "2025-12-25T04:00:00Z",
          number: 7,
        })),
      });
    if (u.pathname === "/repos/bell/ring")
      return Response.json({
        private: false,
        full_name: "bell/ring",
        language: "JavaScript",
      });
    if (u.pathname.endsWith("/commits"))
      return Response.json([
        {
          sha: "1",
          author: { login: "outside" },
          commit: {
            message: "Docs for bells",
            author: { date: "2025-12-25T05:00:00+02:00" },
          },
        },
      ]);
    return Response.json({ type: "User", public_repos: 1, followers: 0 });
  };
  const [result, pr] = await Promise.all([
    audit(req("https://github.com/bell/ring/tree/main")),
    pulls(req("https://github.com/bell/ring/pull/7")),
  ]);
  const out = await result.json();
  assert.equal(out.stats.commitsAnalysed, 1);
  assert.equal(out.stats.lateNightCommits, 1);
  assert.equal((await pr.json()).rows.length, 1);
  assert.equal(urls.filter((u) => u.endsWith("/repos/bell/ring")).length, 1);
  assert.ok(!urls.some((u) => u.includes("author=")));
});
test("empty repositories leave room for later evidence within a six-repository limit", async () => {
  const calls: string[] = [];
  global.fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/repos")) {
      assert.equal(url.searchParams.get("sort"), "pushed");
      return Response.json(Array.from({ length: 8 }, (_, index) => ({
        private: false,
        full_name: `sample-author/workshop-${index + 1}`,
      })));
    }
    if (url.pathname.endsWith("/events/public")) return Response.json([]);
    if (url.pathname.endsWith("/commits")) {
      calls.push(url.pathname);
      assert.equal(url.searchParams.get("author"), "sample-author");
      if (!url.pathname.includes("workshop-5/")) return new Response(null, { status: 409 });
      return Response.json([{
        sha: "one",
        author: { login: "sample-author" },
        commit: {
          message: "Test the sleigh bell",
          author: { date: "2025-12-20T10:00:00Z" },
        },
      }]);
    }
    return Response.json({ type: "User", followers: 0, public_repos: 8 });
  };
  const { stats } = await (await audit(req("sample-author"))).json();
  assert.equal(stats.dataSource, "github_live");
  assert.equal(stats.commitsAnalysed, 1);
  assert.equal(stats.sampleCommits[0].repo, "sample-author/workshop-5");
  assert.equal(calls.length, 6);
});

test("an empty public repository and an unavailable commits endpoint have different provenance", async () => {
  global.fetch = async (input) => {
    const { pathname } = new URL(String(input));
    if (pathname.startsWith("/users/")) return Response.json({ type: "User" });
    if (pathname.endsWith("/commits")) {
      return new Response(null, { status: pathname.includes("/busy/") ? 429 : 409 });
    }
    return Response.json({ private: false, full_name: pathname.slice("/repos/".length) });
  };
  for (const [repo, source] of [["empty", "github_live"], ["busy", "preset_fallback"]]) {
    const { stats } = await (await audit(req(`workshop/${repo}`))).json();
    assert.equal(stats.dataSource, source);
    assert.equal(stats.commitsAnalysed, 0);
  }
});

test("GitHub rate limits keep cached handles honest and unknowns unscored in the UI", async () => {
  global.fetch = async () => new Response(null, { status: 403 });
  const out = await (await audit(req("unknown-sample"))).json();
  assert.equal(out.stats.dataSource, "preset_fallback");
  assert.deepEqual(out.receipts, []);
  assert.equal(out.stats.commitsAnalysed, 0);
  assert.match(out.verdictSummary, /No public commits/);
  assert.equal(
    (await (await audit(req("torvalds"))).json()).stats.dataSource,
    "preset_fallback",
  );
});
test("shared AI calls fall back during a burst and recover after a minute", () => {
  const allow = minuteBudget(2);
  assert.ok(allow(100000));
  assert.ok(allow(101000));
  assert.equal(allow(159999), false);
  assert.ok(allow(160000));
});

test("refused, incomplete and unreadable model responses keep the deterministic verdict", async () => {
  const { enhance } = await import("../src/lib/openai");
  const base = fallback(
    statsFor("builder", [
      {
        repo: "builder/a",
        message: "Update winter tests",
        date: "2025-12-19T14:00:00Z",
      },
    ]),
  );
  for (const choice of [
    { finish_reason: "length", message: { content: "{}" } },
    { finish_reason: "stop", message: { refusal: "No" } },
    { finish_reason: "stop", message: { content: "{" } },
    { finish_reason: "stop", message: { content: '{"score":1}' } },
  ]) {
    global.fetch = async () => Response.json({ choices: [choice] });
    assert.deepEqual(
      await enhance(base, "mock", new AbortController().signal),
      base,
    );
  }
});
test("speech outages, non-audio and empty clips all request browser fallback", async () => {
  for (const reply of [
    new Response(null, { status: 429 }),
    Response.json({}),
    new Response(null, { headers: { "content-type": "audio/mpeg" } }),
  ]) {
    global.fetch = async () => reply;
    assert.deepEqual(await (await speak(req("a", "mock"))).json(), {
      fallback: true,
    });
  }
});
test("an unrelated repository returned after a rename cannot be attributed to the requested scope", async () => {
  let commits = 0;
  global.fetch = async (url) => {
    if (String(url).includes("/commits")) commits++;
    return Response.json({
      type: "User",
      private: false,
      full_name: "other/workshop",
    });
  };
  const result = await (await audit(req("before/rename"))).json();
  assert.equal(result.stats.commitsAnalysed, 0);
  assert.equal(commits, 0);
});

test("Santa uses expressive speech with server-controlled delivery for each scene", async () => {
  const calls: {
    model: string;
    voice: string;
    instructions: string;
    input: string;
  }[] = [];
  global.fetch = async (_, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response("sound", { headers: { "content-type": "audio/mpeg" } });
  };
  for (const cue of [
    "preview",
    "reading",
    "laugh",
    "verdict",
    "carol",
    "custom",
  ]) {
    const request = req("builder", "mock");
    request.headers.set("x-santa-cue", cue);
    const response = await speak(request);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
  assert.ok(
    calls.every(
      (c) =>
        c.model === "gpt-4o-mini-tts" &&
        c.voice === (process.env.OPENAI_TTS_VOICE || "cedar") &&
        c.input === "Ho!",
    ),
  );
  assert.equal(new Set(calls.map((c) => c.instructions)).size, 5);
  assert.equal(calls[5].instructions, calls[1].instructions);
});
