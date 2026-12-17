import type { GitStats, VerdictTier } from "./types";
type Sample = GitStats["sampleCommits"];
const vague =
  /^(?:wip|fix(?:es|ed)?|stuff|update[s]?|changes?|asdf+|test|oops|tmp|pls work|misc|done|lol|initial commit)[.!?\s]*$/i;
export function metrics(sampleCommits: Sample) {
  let lateNightCommits = 0,
    weekendCommits = 0;
  const lazyMessages: string[] = [];
  for (const { date, message } of sampleCommits) {
    const time = new Date(date);
    if (time.getUTCHours() < 5) lateNightCommits++;
    if ([0, 6].includes(time.getUTCDay())) weekendCommits++;
    if (vague.test(message.trim())) lazyMessages.push(message);
  }
  return {
    sampleCommits,
    commitsAnalysed: sampleCommits.length,
    lateNightCommits,
    weekendCommits,
    lazyMessages,
  };
}
// Nice starts at 60. An empty sample stays neutral, with no inferred behaviour.
export function tierFor(score: number): VerdictTier {
  return score >= 85
    ? "CERTIFIED_NICE"
    : score >= 60
      ? "MOSTLY_NICE"
      : score >= 35
        ? "ON_THIN_ICE"
        : "PURE_COAL";
}
export function scoreFor(s: GitStats) {
  if (!s.commitsAnalysed) return 60;
  let streak = 0,
    longest = 0,
    helpful = 0;
  for (const { date, message } of s.sampleCommits) {
    streak = new Date(date).getUTCHours() === 3 ? streak + 1 : 0;
    longest = Math.max(streak, longest);
    if (!vague.test(message.trim()))
      helpful +=
        (message.length >= 18 ? 2 : 0) +
        (/\b(tests?|docs?|readme|specs?|documentation)\b/i.test(message)
          ? 5
          : 0);
  }
  const points =
    72 +
    Math.min(28, helpful) -
    Math.min(42, s.lazyMessages.length * 8) -
    Math.min(25, Math.max(0, s.lateNightCommits - 1) * 5) -
    Math.min(20, Math.max(0, longest - 1) * 7) -
    Math.min(9, s.weekendCommits * 2);
  return Math.max(0, Math.min(100, points));
}
