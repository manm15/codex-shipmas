export type Target = { login: string; repo?: string; slug: string };
const repoPages = new Set([
  "actions", "blob", "branches", "commit", "commits", "compare", "discussions",
  "forks", "issues", "milestones", "projects", "pull", "pulls", "releases",
  "security", "stargazers", "tags", "tree", "watchers", "wiki",
]);
export function parseTarget(raw: unknown): Target | null {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  const input = raw.trim();
  const url = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^?#]*)(?:[?#].*)?$/i.exec(input);
  const value = (url?.[1] ?? input.replace(/^@/, "")).replace(/\/$/, "");
  const [owner, project, page] = value.split("/");
  if (page !== undefined && (!url || !repoPages.has(page))) return null;

  let login = owner;
  let repo = project;
  if (url) {
    try {
      login = decodeURIComponent(login);
      if (repo !== undefined) repo = decodeURIComponent(repo);
    } catch {
      return null;
    }
  }
  if (!/^(?!-)(?!.*--)[a-z\d-]{1,39}(?<!-)$/i.test(login))
    return null;
  if (repo === undefined) return { login, repo, slug: login };
  repo = repo.replace(/\.git$/i, "");
  if (!/^[a-z\d_.-]{1,100}$/i.test(repo) || /^\.+$/.test(repo)) return null;
  return { login, repo, slug: `${login}/${repo}` };
}
export const linkFor = (slug: string) => {
  const [login, repo] = slug.split("/");
  return (
    "/u/" +
    encodeURIComponent(login) +
    (repo ? "?repo=" + encodeURIComponent(repo) : "")
  );
};
export const isFixture = (slug: string) => /^(chaos|kind)-elf$/i.test(slug);
