import type { AuditResponse, GitStats } from "./types";
import { scoreFor, tierFor } from "./metrics";
export function fallback(stats: GitStats): AuditResponse {
  const {
    username,
    commitsAnalysed: n,
    lateNightCommits: late,
    weekendCommits: weekend,
    lazyMessages: lazy,
    sampleCommits,
  } = stats;
  const score =
    stats.dataSource === "preset_fallback" && username === "chaos-elf"
      ? 12
      : stats.dataSource === "preset_fallback" && username === "kind-elf"
        ? 94
        : scoreFor(stats);
  const tier = tierFor(score),
    nice = score >= 60;
  const pick =
    sampleCommits.find((c) => lazy.includes(c.message)) || sampleCommits[0];
  const who = username.split("/")[0];
  const provenance =
    stats.dataSource === "preset_fallback"
      ? stats.name
        ? "Santa reviewed a cached public GitHub sample."
        : "Santa reviewed a fictional rehearsal sample."
      : null;
  const headline = !n
    ? "The ledger is blank"
    : lazy.length >= 3
      ? "Chief of vague commits"
      : late >= 3
        ? "Midnight shift captain"
        : weekend > n / 2
          ? "Weekend workshop regular"
          : sampleCommits.some((c) =>
                /\b(tests?|docs?|readme)\b/i.test(c.message),
              )
            ? "Keeper of the checklist"
            : nice
              ? "On the sleigh crew"
              : "On wrapping duty";
  const chorus = !n
    ? "Blank pages in the book tonight"
    : lazy.length >= 2
      ? "Santa needs a longer clue"
      : late >= 2
        ? "Coding by the midnight moon"
        : weekend > n / 2
          ? "Working through the weekend snow"
          : nice
            ? "Pack the sleigh and ring the bells"
            : "Lock the gifts and hide the keys";
  const receipts: AuditResponse["receipts"] = n
    ? [
        {
          label: "On the record",
          value: "“" + pick.message + "”",
          roast:
            pick.repo +
            " · " +
            pick.date.slice(0, 16).replace("T", " ") +
            " UTC",
          kind: lazy.includes(pick.message) ? "naughty" : "nice",
        },
        {
          label: "Midnight shift",
          value: late + " of " + n + " before 5 am UTC",
          roast:
            late > 1
              ? "Even the owls punched out."
              : "The reindeer approve this rota.",
          kind: late > 1 ? "naughty" : "nice",
        },
        {
          label: "Vague subjects",
          value: String(lazy.length),
          roast: lazy.length
            ? "The elves would like a few more nouns."
            : "No decoder ring required.",
          kind: lazy.length ? "naughty" : "nice",
        },
        {
          label: "Weekend work",
          value: weekend + " of " + n,
          roast: weekend
            ? "Save a Sunday for the snow."
            : "Weekends are for sledging.",
          kind: weekend ? "naughty" : "nice",
        },
      ]
    : [];
  return {
    stats,
    score,
    tier,
    headline,
    verdictSummary: !n
      ? "No public commits could be verified. Check the spelling or try again later for a score based on public evidence."
      : nice
        ? `${provenance ?? "Santa reviewed " + who + "'s commits."} He saved ${who} a seat up front.`
        : `${provenance ?? "Santa has questions for " + who + "."} The gift box stays locked.`,
    receipts,
    carol: {
      title: "The Ballad of " + who,
      tune: "jingle_bells",
      lines: [
        "Jingle bells, GitHub spells",
        who + " leads the way",
        chorus,
        !n
          ? "Try another day!"
          : nice
            ? "Ship it all today!"
            : "No gifts on Christmas Day!",
      ],
    },
    gift: !n
      ? "Try another public profile."
      : nice
        ? "A brass sleigh bell for your next release."
        : "No present. Write one clear subject, then get some sleep.",
    aiMode: "fallback",
  };
}
