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
const validRepo = (s: string) => {
  const target = parseTarget(s);
  return !!target?.repo && target.slug === s;
};
const subject = (s: string) =>
  s
    .split(/[\r\n]/)[0]
    .trim()
    .slice(0, 220);
// Share concurrent lookups (audit and pulls both need profile type). Never cache failures.
type Lookup<T> = { data: T | null; status: number };
type PublicBrowser = { signal: AbortSignal };
const cache = new Map<
  string,
  { until: number; result: Promise<Lookup<unknown>> }
>();
async function lookup<T>(
  path: string,
  deadline: number,
  browser?: PublicBrowser,
): Promise<Lookup<T>> {
  const left = deadline - Date.now();
  if (left <= 0 || browser?.signal.aborted) return { data: null, status: 0 };
  const token = browser ? undefined : process.env.GITHUB_TOKEN;
  const local = !browser && localGithubEnabled();
  const key = (local ? "local" : token ? "authenticated" : "public") + path;
  const old = cache.get(key);
  if (old && old.until > Date.now()) return old.result as Promise<Lookup<T>>;
  const timeout = Math.min(2600, left);
  const limit = AbortSignal.timeout(timeout);
  const result = local
    ? localGithub(path, timeout).then((data) => ({ data, status: data ? 200 : 0 }))
    : fetch(api + path, {
        redirect: "error",
        cache: "no-store",
        signal: browser ? AbortSignal.any([browser.signal, limit]) : limit,
        ...(browser ? { credentials: "omit" as const } : {}),
        headers: {
          Accept: "application/vnd.github+json",
          ...(browser ? {} : { "User-Agent": "Shipmas-North-Pole" }),
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
      })
        .then(async (r) => ({
          data: r.ok ? await r.json() : null,
          status: r.status,
        }))
        .catch(() => ({ data: null, status: 0 }));
  if (!browser) {
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(key, { until: Date.now() + 60000, result });
  }
  const response = await result;
  if (browser && response.data && !browser.signal.aborted) {
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(key, { until: Date.now() + 60000, result });
  }
  if (!response.data && cache.get(key)?.result === result) cache.delete(key);
  return response as Lookup<T>;
}
const github = async <T>(path: string, deadline: number, browser?: PublicBrowser) =>
  (await lookup<T>(path, deadline, browser)).data;
const profile = (target: Target, end: number, browser?: PublicBrowser) =>
  github<Profile>("/users/" + encodeURIComponent(target.login), end, browser);
const details = (slug: string, end: number, browser?: PublicBrowser) =>
  github<Repo>("/repos/" + pathFor(slug), end, browser);
const available = (r: Repo | null): r is Repo =>
  !!r &&
  r.private === false &&
  (!r.visibility || r.visibility === "public") &&
  validRepo(r.full_name);
const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const rateLimited = (status: number) => status === 403 || status === 429;
const unavailable = (status: number) =>
  status === 0 || status === 401 || rateLimited(status) || status >= 500;

export async function collect(t: Target, browser?: PublicBrowser) {
  const empty = () => preset(t.slug) ?? statsFor(t.slug, [], true);
  if (isFixture(t.slug)) return empty();
  const end = Date.now() + 4900;
  const base = "/users/" + encodeURIComponent(t.login);
  const [user, repoResult, eventResult] = await Promise.all([
    profile(t, end, browser),
    t.repo
      ? lookup<Repo>("/repos/" + pathFor(t.slug), end, browser)
      : lookup<Repo[]>(
          base + "/repos?type=owner&sort=pushed&per_page=10",
          end,
          browser,
        ),
    t.repo ? null : lookup<Event[]>(base + "/events/public?per_page=50", end, browser),
  ]);
  if (!user) return empty();
  const personal = !t.repo && user.type === "User";
  const organization = user.type === "Organization";
  const repositoriesFromGitHub = Array.isArray(repoResult.data)
    ? repoResult.data
    : [repoResult.data];
  const candidates = repositoriesFromGitHub
    .filter(available)
    .filter((r) =>
      t.repo
        ? sameRepo(r.full_name, t.slug)
        : r.full_name.toLowerCase().startsWith(t.login.toLowerCase() + "/"),
    );
  if (t.repo && !candidates.length) return empty();
  // Public push events identify active repositories even without a commits payload.
  const recent = (eventResult?.data ?? [])
    .filter(
      (e) =>
        e.type === "PushEvent" &&
        e.public &&
        validRepo(e.repo?.name) &&
        (!organization ||
          e.repo.name.toLowerCase().startsWith(t.login.toLowerCase() + "/")),
    )
    .map((e) => e.repo.name);
  const names = new Map<string, string>();
  for (const repo of [...recent, ...candidates.map((r) => r.full_name)]) {
    if (!names.has(repo.toLowerCase())) names.set(repo.toLowerCase(), repo);
  }
  const repositories = [...names.values()];
  const readCommits = async (repo: string) => {
    // A repo seen in an old public event may have changed visibility.
    // Recheck before using an authenticated commits request outside the public list.
    if (
      !browser && (process.env.GITHUB_TOKEN || localGithubEnabled()) &&
      !candidates.some((r) => sameRepo(r.full_name, repo))
    ) {
      const { data, status } = await lookup<Repo>(
        "/repos/" + pathFor(repo),
        end,
      );
      if (!available(data) || !sameRepo(data.full_name, repo))
        return { commits: [], status };
    }
    const result = await lookup<Commit[]>(
      "/repos/" +
        pathFor(repo) +
        "/commits?per_page=12" +
        (personal ? "&author=" + encodeURIComponent(t.login) : ""),
      end,
      browser,
    );
    const commits = (result.data ?? []).flatMap((c) => {
      if (personal && c.author?.login?.toLowerCase() !== t.login.toLowerCase())
        return [];
      const date = c.commit?.author?.date || c.commit?.committer?.date;
      const message = subject(c.commit?.message ?? "");
      if (!c.sha || !message || !date || !Number.isFinite(Date.parse(date)))
        return [];
      return [{ sha: c.sha, message, repo, date: new Date(date).toISOString() }];
    });
    return { commits, status: result.status };
  };
  const batches = await Promise.all(repositories.slice(0, 3).map(readCommits));
  if (
    !batches.some(({ commits, status }) => commits.length || rateLimited(status)) &&
    batches.some(({ status }) => !unavailable(status))
  ) {
    batches.push(...(await Promise.all(repositories.slice(3, 6).map(readCommits))));
  }
  const unique = new Map(
    batches.flatMap(({ commits }) => commits).map((c) => [c.sha, c]),
  );
  const sample = [...unique.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12)
    .map(({ message, date, repo }) => ({ message, date, repo }));
  if (
    !sample.length &&
    (preset(t.slug) ||
      unavailable(repoResult.status) ||
      (eventResult && unavailable(eventResult.status)) ||
      batches.some(({ status }) => unavailable(status)))
  ) return empty();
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

export async function pulls(t: Target, browser?: PublicBrowser): Promise<Row[]> {
  if (isFixture(t.slug)) return [];
  const end = Date.now() + 3600;
  let scope = "repo:" + t.slug;
  if (t.repo) {
    const repo = await details(t.slug, end, browser);
    if (!available(repo) || !sameRepo(repo.full_name, t.slug)) return [];
  } else {
    const user = await profile(t, end, browser);
    if (!user) return [];
    scope = (user.type === "Organization" ? "org:" : "author:") + t.login;
  }
  const result = await github<{ items: Issue[] }>(
    "/search/issues?q=" +
      encodeURIComponent("is:pr is:public " + scope) +
      "&sort=created&order=desc&per_page=5",
    end,
    browser,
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
