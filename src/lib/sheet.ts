import { isFixture } from "./target";
import type { Row, Sheet } from "./santaFallback";
import type { AuditResponse } from "./types";
export function makeSheet(
  { stats, score, tier }: AuditResponse,
  prs: Row[],
): Sheet {
  const demo = stats.dataSource === "preset_fallback" && isFixture(stats.username);
  const rows: Row[] = stats.sampleCommits.map((c) => ({
    kind: "commit",
    repo: c.repo,
    label: c.message,
    utc: c.date,
  }));
  if (stats.dataSource === "github_live") rows.push(...prs);
  rows.sort((a, b) => Date.parse(b.utc) - Date.parse(a.utc));
  return {
    target: stats.username.includes("/")
      ? stats.username
      : "@" + stats.username,
    rows,
    score,
    tier,
    demo,
  };
}
