import { localGithubEnabled, localGithub } from "./localGithub";
import { preset, statsFor } from "../data/presets";
import type { Row } from "./santaFallback";
import { parseTarget, isFixture, type Target } from "./target";

type Profile = {
  type: string;
  name: string | null;
  avatar_url: string;
  followers: number;
  public_repos: number;
};
type Repo = {
  full_name: string;
  private: boolean;
  visibility?: string;
  language: string;
};
type Event = { type: string; repo: { name: string }; public: boolean };
type Commit = {
  sha: string;
  author?: { login: string };
  commit: {
    author?: { date: string };
    committer?: { date: string };
    message: string;
  };
};
type Issue = {
  repository_url: string;
  title: string;
  number: number;
  created_at: string;
};
const api = "https://api.github.com";
const pathFor = (slug: string) =>
  slug.split("/").map(encodeURIComponent).join("/");
const validRepo = (s: string) =>
  parseTarget(s)?.repo && parseTarget(s)?.slug === s;
const subject = (s: string) =>
  s
    .split(/[\r\n]/)[0]
    .trim()
    .slice(0, 220);
// Share concurrent lookups (audit and pulls both need profile type). Never cache failures.
const cache = new Map<string, { until: number; data: Promise<unknown> }>();
async function github<T>(path: string, deadline: number): Promise<T | null> {
  const left = deadline - Date.now();
  if (left <= 0) return null;
  const old = cache.get(path);
  if (old && old.until > Date.now()) return old.data as Promise<T | null>;
  const token = process.env.GITHUB_TOKEN;
  const timeout = Math.min(2600, left);
  const data = localGithubEnabled()
    ? localGithub(path, timeout)
    : fetch(api + path, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(timeout),
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Shipmas-North-Pole",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
      })
        .then(async (r) => (r.ok ? await r.json() : null))
        .catch(() => null);
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  cache.set(path, { until: Date.now() + 60000, data });
  const result = await data;
  if (!result && cache.get(path)?.data === data) cache.delete(path);
  return result as T | null;
}
const profile = (target: Target, end: number) =>
  github<Profile>("/users/" + encodeURIComponent(target.login), end);
const details = (slug: string, end: number) =>
  github<Repo>("/repos/" + pathFor(slug), end);
const available = (r: Repo | null): r is Repo =>
  !!r &&
  r.private === false &&
  (!r.visibility || r.visibility === "public") &&
  !!validRepo(r.full_name);

export async function collect(t: Target) {
  const empty = () => preset(t.slug) ?? statsFor(t.slug, [], true);
  if (isFixture(t.slug)) return empty();
  const end = Date.now() + 4900;
  const base = "/users/" + encodeURIComponent(t.login);
  const [user, repos, events] = await Promise.all([
    profile(t, end),
    t.repo
      ? details(t.slug, end).then((r) => (r ? [r] : []))
      : github<Repo[]>(
          base + "/repos?type=owner&sort=updated&per_page=10",
          end,
        ),
    t.repo ? [] : github<Event[]>(base + "/events/public?per_page=50", end),
  ]);
  if (!user) return empty();
  const personal = !t.repo && user.type === "User";
  const organization = user.type === "Organization";
  const candidates = (repos ?? [])
    .filter(available)
    .filter((r) =>
      t.repo
        ? r.full_name.toLowerCase() === t.slug.toLowerCase()
        : r.full_name.toLowerCase().startsWith(t.login.toLowerCase() + "/"),
    );
  if (t.repo && !candidates.length) return empty();
  // Public push events identify active repositories even without a commits payload.
  const recent = (events ?? [])
    .filter(
      (e) =>
        e.type === "PushEvent" &&
        e.public &&
        validRepo(e.repo?.name) &&
        (!organization ||
          e.repo.name.toLowerCase().startsWith(t.login.toLowerCase() + "/")),
    )
    .map((e) => e.repo.name);
  const names = [
    ...new Set([...recent, ...candidates.map((r) => r.full_name)]),
  ].slice(0, 3);
  const batches = await Promise.all(
    names.map(async (repo) => {
      // A repo seen in an old public event may have changed visibility.
      // Recheck before using an authenticated commits request outside the public list.
      if (
        (process.env.GITHUB_TOKEN || localGithubEnabled()) &&
        !candidates.some((r) => r.full_name === repo) &&
        !available(await details(repo, end))
      )
        return [];
      const commits = await github<Commit[]>(
        "/repos/" +
          pathFor(repo) +
          "/commits?per_page=12" +
          (personal ? "&author=" + encodeURIComponent(t.login) : ""),
        end,
      );
      return (commits ?? []).flatMap((c) => {
        if (
          personal &&
          c.author?.login?.toLowerCase() !== t.login.toLowerCase()
        )
          return [];
        const date = c.commit?.author?.date || c.commit?.committer?.date;
        const message = subject(c.commit?.message ?? "");
        if (!c.sha || !message || !date || !Number.isFinite(Date.parse(date)))
          return [];
        return [
          { sha: c.sha, message, repo, date: new Date(date).toISOString() },
        ];
      });
    }),
  );
  const unique = new Map(batches.flat().map((c) => [c.sha, c]));
  const sample = [...unique.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12)
    .map(({ message, date, repo }) => ({ message, date, repo }));
  if (!sample.length && preset(t.slug)) return empty();
  return {
    ...statsFor(t.slug, sample),
    name: user.name ?? null,
    avatarUrl: /^https:\/\/avatars\.githubusercontent\.com\//.test(
      user.avatar_url,
    )
      ? user.avatar_url
      : "",
    publicRepos: user.public_repos,
    followers: user.followers,
    topLanguages: [
      ...new Set(candidates.map((r) => r.language).filter(Boolean)),
    ].slice(0, 4),
  };
}

export async function pulls(t: Target): Promise<Row[]> {
  if (isFixture(t.slug)) return [];
  const end = Date.now() + 3600;
  let scope = "repo:" + t.slug;
  if (t.repo) {
    if (!available(await details(t.slug, end))) return [];
  } else {
    const user = await profile(t, end);
    if (!user) return [];
    scope = (user.type === "Organization" ? "org:" : "author:") + t.login;
  }
  const result = await github<{ items: Issue[] }>(
    "/search/issues?q=" +
      encodeURIComponent("is:pr is:public " + scope) +
      "&sort=created&order=desc&per_page=5",
    end,
  );
  return (result?.items ?? []).flatMap((item) => {
    const repo = item.repository_url.replace(
      /^https:\/\/api.github.com\/repos\//,
      "",
    );
    if (
      !validRepo(repo) ||
      (t.repo && repo.toLowerCase() !== t.slug.toLowerCase()) ||
      !Number.isFinite(Date.parse(item.created_at)) ||
      !item.title ||
      !Number.isInteger(item.number)
    )
      return [];
    return [
      {
        kind: "pr" as const,
        label: subject(item.title),
        ref: "#" + item.number,
        repo,
        utc: new Date(item.created_at).toISOString(),
      },
    ];
  });
}
