export type Target = { login: string; repo?: string; slug: string };
export function parseTarget(raw: unknown): Target | null {
  if (typeof raw !== "string" || raw.length > 256) return null;
  const value = raw
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
  const [login, repo, ...rest] = value.split("/");
  if (rest.length || !/^(?!-)(?!.*--)[a-z\d-]{1,39}(?<!-)$/i.test(login))
    return null;
  if (
    repo !== undefined &&
    (!/^[a-z\d_.-]{1,100}$/i.test(repo) || /^\.+$/.test(repo))
  )
    return null;
  return { login, repo, slug: value };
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
