import sharedProfiles from "./shared-profile-snapshots.json";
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
// Public GitHub snapshots captured on 2026-12-17 from the repository commits API.
// The Linux sample is scoped to commits authored by torvalds. The SDK sample is repository-wide.
type Snapshot = {
  name: string;
  avatarUrl: string;
  publicRepos: number;
  followers: number;
  language: string;
  repo: string;
  commits: [message: string, date: string][];
};

const snapshots: Record<string, Snapshot> = {
  torvalds: {
    name: "Linus Torvalds",
    avatarUrl: "https://avatars.githubusercontent.com/u/1024025?v=4",
    publicRepos: 13,
    followers: 334166,
    language: "C",
    repo: "torvalds/linux",
    commits: [
      [
        "Merge tag 'pmdomain-v7.4-rc7' of git://git.kernel.org/pub/scm/linux/kernel/git/ulfh/linux-pm",
        "2026-12-17T17:35:47Z",
      ],
      [
        "Merge tag 'probes-fixes-v7.4-rc8' of git://git.kernel.org/pub/scm/linux/kernel/git/trace/linux-trace",
        "2026-12-17T17:19:26Z",
      ],
      [
        "Merge tag 'bootconfig-fixes-v7.4-rc8' of git://git.kernel.org/pub/scm/linux/kernel/git/trace/linux-trace",
        "2026-12-17T17:11:27Z",
      ],
      [
        "Merge tag 'v7.4-p3' of git://git.kernel.org/pub/scm/linux/kernel/git/herbert/crypto-2.6",
        "2026-12-17T16:49:55Z",
      ],
      [
        "Merge tag 'sound-7.4' of git://git.kernel.org/pub/scm/linux/kernel/git/tiwai/sound",
        "2026-12-17T16:32:44Z",
      ],
      [
        "Merge tag 'hardening-v7.4-rc8' of git://git.kernel.org/pub/scm/linux/kernel/git/kees/linux",
        "2026-12-17T03:53:51Z",
      ],
      [
        "Merge tag 'bpf-fixes' of git://git.kernel.org/pub/scm/linux/kernel/git/bpf/bpf",
        "2026-12-16T16:55:11Z",
      ],
      [
        "Merge tag 'trace-v7.4-rc7' of git://git.kernel.org/pub/scm/linux/kernel/git/trace/linux-trace",
        "2026-12-16T15:43:58Z",
      ],
    ],
  },
  openai: {
    name: "OpenAI",
    avatarUrl: "https://avatars.githubusercontent.com/u/14957082?v=4",
    publicRepos: 283,
    followers: 149122,
    language: "TypeScript",
    repo: "openai/openai-node",
    commits: [
      ["test: benchmark packed SDK size, startup and memory (#3323)", "2026-12-17T19:07:55Z"],
      ["perf: reduce query encoding and header merge overhead (#3324)", "2026-12-17T19:07:39Z"],
      ["docs: use Files for pagination and retire obsolete helper examples (#3322)", "2026-12-17T17:48:02Z"],
      ["fix(examples): check that streamed responses finish (#3319)", "2026-12-17T16:45:31Z"],
      [
        "fix(examples): flag malformed image URLs and point to the schema root (#3318)",
        "2026-12-17T07:48:16Z",
      ],
      [
        "fix(examples): report when the API removes reasoning from a follow-up (#3317)",
        "2026-12-17T05:31:29Z",
      ],
      [
        "examples: avoid suggesting unverified reasoning effort in Chat Completions (#3316)",
        "2026-12-17T05:30:58Z",
      ],
      ["fix(api): use Retry-After when retry-after-ms is invalid (#3315)", "2026-12-17T00:30:11Z"],
    ],
  },
};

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
};
export function preset(slug: string) {
  const id = slug.toLowerCase();
  // Public, author-scoped GitHub samples captured on 2026-12-17 for shared demo links.
  if (Object.hasOwn(sharedProfiles, id)) {
    const { username, sampleCommits, ...profile } = sharedProfiles[id as keyof typeof sharedProfiles];
    return { ...statsFor(username, sampleCommits, true), ...profile };
  }
  if (Object.hasOwn(snapshots, id)) {
    const { commits, repo, language, ...profile } = snapshots[id];
    return {
      ...statsFor(id, commits.map(([message, date]) => ({ message, date, repo })), true),
      ...profile,
      topLanguages: [language],
    };
  }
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
