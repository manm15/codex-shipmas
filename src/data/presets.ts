import { metrics } from "../lib/metrics";
import type { GitStats } from "../lib/types";
export function statsFor(
  username: string,
  sample: GitStats["sampleCommits"] = [],
  demo = false,
): GitStats {
  return {
    username,
    name: null,
    avatarUrl: "",
    profileUrl: "https://github.com/" + username,
    publicRepos: 0,
    followers: 0,
    topLanguages: [],
    dataSource: demo ? "preset_fallback" : "github_live",
    ...metrics(sample),
  };
}
// Illustrative rehearsal data only. Never attribute these lines to a live profile.
const fixtures: Record<string, [string, string[], number]> = {
  "chaos-elf": ["toyshop", ["wip", "pls work", "fix", "asdf", "oops"], 3],
  "kind-elf": [
    "sleigh",
    [
      "Add tests for sleigh brakes",
      "Document the landing checklist",
      "Fix the parcel harness",
    ],
    14,
  ],
  torvalds: [
    "linux",
    [
      "Add checks for frozen pipes",
      "Document the winter release",
      "Update tests for sleigh drivers",
    ],
    13,
  ],
  openai: [
    "workshop",
    [
      "Add tests for ribbon matching",
      "Tune the letter sorter",
      "Document the wish list format",
    ],
    15,
  ],
};
export function preset(slug: string) {
  const id = slug.toLowerCase();
  if (!Object.hasOwn(fixtures, id)) return null;
  const [repo, messages, hour] = fixtures[id];
  return statsFor(
    id,
    messages.map((message, i) => ({
      message,
      repo: id + "/" + repo,
      date: new Date(
        Date.UTC(
          2025,
          11,
          (hour === 3 ? 20 : 19) - i,
          hour,
          hour === 3 ? 14 : 0,
        ),
      )
        .toISOString()
        .replace(".000Z", "Z"),
    })),
    true,
  );
}
