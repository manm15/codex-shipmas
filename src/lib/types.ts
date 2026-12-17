export type VerdictTier =
  "CERTIFIED_NICE" | "MOSTLY_NICE" | "ON_THIN_ICE" | "PURE_COAL";

export interface GitStats {
  username: string;
  name: string | null;
  avatarUrl: string;
  profileUrl: string;
  publicRepos: number;
  followers: number;
  commitsAnalysed: number;
  lateNightCommits: number; // 00:00 - 05:00 UTC
  weekendCommits: number;
  lazyMessages: string[]; // e.g. ["fix", "wip", "asdf"]
  sampleCommits: { message: string; repo: string; date: string }[];
  topLanguages: string[];
  dataSource: "github_live" | "preset_fallback";
}

export interface AuditResponse {
  stats: GitStats;
  score: number; // 0 (pure coal) to 100 (saint)
  tier: VerdictTier;
  headline: string; // e.g. "3am Force-Push Goblin"
  verdictSummary: string; // 2 punchy sentences
  receipts: {
    label: string; // e.g. "Goblin Hour Pushes"
    value: string; // e.g. "7 commits after midnight"
    roast: string; // 1 sharp sentence
    kind: "naughty" | "nice";
  }[];
  carol: {
    title: string;
    tune: "jingle_bells";
    lines: string[]; // exactly 4 rhythmic lines matching Jingle Bells chorus
  };
  gift: string; // e.g. "A pre-commit hook and 8 hours of sleep"
  aiMode: "openai" | "fallback";
}
