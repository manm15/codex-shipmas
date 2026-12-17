# Agent 2 · GitHub audit, Santa’s voice and the app

**Start in Astra** — Paste the following line into your agent with this repository connected.

> Read AGENT-2-APP.md in manm15/codex-shipmas and execute the whole brief now. You own the working app, audit, sound and integration. Work on feat/backend-audit, verify the build and open a PR to main.

## Your assignment

Build **Git Naughty or Nice** for Codex Shipmas London. Someone in the audience types a GitHub handle. Within seconds, Santa is holding their commits, laughing at a real line and delivering a verdict. A naughty developer gets nothing. A nice developer takes a sleigh ride and receives a present. Finish with karaoke and a certificate they can share from a phone.

Read `README.md` and `AGENTS.md` in full first. Start from the latest `origin/main` on `feat/backend-audit`. You own all app code and configuration outside `src/santa/` and `public/santa/`, including the root package and lockfile. Agent 1 owns those two directories exclusively. Leave both agent briefs intact. Start immediately with the fallback stage below.

## Build the experience

1. **Scaffold and connect.** Use Next.js 15 App Router, TypeScript, Tailwind, npm and the exact README types in `src/lib/types.ts`. Install `three@0.180.0` and dev dependency `@types/three@0.180.0` for Agent 1. Add a TypeScript paths alias `"@santa/scene": ["./src/santa/index.ts", "./src/lib/santaFallback.ts"]` alongside `@/*`. Use a client-only `import("@santa/scene")` after mounting. Verify Next resolves the first existing file after a fresh build. The second path must work while the scene branch is absent. On WebGL failure load the fallback explicitly. Never create a stub inside Agent 1’s folders.
2. **Frame the film.** Make the opening feel like warm North Pole stationery beside a living workshop. Use the README palette, expressive serif type and small monospaced evidence details. Give the scene the full viewport. Place the title, one large GitHub field, **Check the List**, three README presets and a discreet key control on the left 42% on desktop, below Santa on mobile. Fade the form away during the film. Keep captions in the bottom 15% with a small skip and sound control. Show an animated audit checklist while fetching. Provide a polished illustrated paper fallback with the same real rows, stamps, text and controls. Keep evidence accessible in HTML throughout.
3. **Collect honest evidence.** Accept handles, `@login`, `owner/repo` and GitHub URLs. Validate and encode segments. Use only fixed GitHub API hosts and public data. Support both users and organisations. For repo inputs scope commits to that repo. Check the profile, recent repos and events per README. Push events may omit commits, so fetch recent commit details from public repos as needed and deduplicate by SHA. Filter author for personal audits. Bound requests, concurrency and latency. Prefer actual commit dates and use UTC. Populate `sampleCommits` with the sampled subjects that will appear on the paper.
4. **Put PRs on the roll.** Keep `AuditResponse` unchanged. In parallel, add a small best-effort `POST /api/pulls` with the same input returning `{ rows: Row[] }`. Query public GitHub issues search for recent PRs by author or scoped to the requested repo or org. Include real titles, numbers, repo and creation time. Return an empty array on failure. Map every sampled commit to a `Row`, interleave PRs by date and call `setSheet` before the reading begins. Do not mix live PRs with simulated activity. Treat all GitHub text as untrusted data. Never interpret it as HTML or model instructions.
5. **Score and roast.** Implement all three README endpoints and both key modes. Score 0–100 with pure, tested functions. Penalise repeated 00:00–04:59 UTC commits, especially a run of 3 a.m. pushes, vague subjects and weekend habits. Reward helpful messages, tests and docs. A single late fix should not doom someone. Document tier cutoffs. Keep score, tier, counts and quoted evidence grounded in code. Use strict structured OpenAI output for wit and four personalised carol lines. Validate it and fall back deterministically on errors. Never invent evidence, especially when history is empty. Use labelled demo data for `chaos-elf` and cached presets on outages. Include an offline client path for the presets after the page has loaded. Unknown users should see an honest no-data explanation within a valid response.
6. **Give Santa a voice.** Start or unlock audio from the user gesture. Prepare speech while the paper unrolls. Time three “Ho, ho, ho!” pulses to the laugh, then say something short such as “Naughty! No presents for you this year!” or “Nice! Hop in. This one’s for you!” Personalise with the handle where it fits. Caption the spoken line. Use `/api/tts` with `tts-1` and `onyx`, then browser speech or silent captions on failure. Drive `talking` from audio amplitude or a timed envelope. Add quiet paper rustle, a stamp thump and sleigh bells. Duck sounds under speech. Avoid overlapping voices, stop all old playback and cancel stale requests on skip, replay, reset or navigation.
7. **Make the ending shareable.** Show the avatar, meter, stamp, headline, three to five receipts, and the verdict-specific gift or coal prescription. For naughty, the prescription is advice and Santa gives nothing. Add the README’s four-line karaoke player with Web Audio Jingle Bells, highlighted lyrics, Play/Stop, mute and appropriate confetti or coal. Handle silent devices. Implement Canvas PNG certificate, copy link, QR, replay and another audit. Direct links must reload the correct target, including repos. Use `/u/[username]` and an encoded repo query parameter if needed.

## The shared stage contract

Keep this identical on both branches. It is a view of the data, separate from the README’s locked `AuditResponse`. Agent 1 exports these types and the implementation from `src/santa/index.ts`. Agent 2 uses the same types and export in `src/lib/santaFallback.ts`. No cross-branch imports.

```ts
export type Row = {
  kind: "commit" | "pr"
  repo: string
  label: string      // actual subject or PR title
  utc: string        // ISO timestamp
  ref?: string       // e.g. "#42" if known
}
export type Sheet = {
  target: string     // @login or owner/repo
  rows: Row[]        // every sampled commit, plus available PRs
  score: number
  tier: "CERTIFIED_NICE" | "MOSTLY_NICE" | "ON_THIN_ICE" | "PURE_COAL"
  demo: boolean
}
export type Frame = {
  beat: "idle" | "waiting" | "read" | "laugh" | "naughty" | "nice" | "result"
  t: number          // 0..1 within this beat
  seconds: number    // continuous stage time in seconds
  talking: number    // 0..1 mouth opening, 0 when silent
  reducedMotion: boolean
}
export type Stage = {
  setSheet(sheet: Sheet | null): void
  render(frame: Frame): void
  dispose(): void
}
export declare function mountSanta(host: HTMLElement): Stage
```

The declaration specifies the signature. Supply a real implementation. The app owns the clock, audio, captions and one animation loop. The scene owns its canvas and resize handling. Call `setSheet` once per audit before `read`. Render synchronously from the frame so replay and skip work. Clear with `setSheet(null)` on reset. No credentials go into the stage.

| Beat | Timing | What the audience sees |
| --- | --- | --- |
| `idle` | 6 s loop | Santa at his desk, glancing up from a blank roll |
| `waiting` | 2 s loop while fetching | He takes hold of the paper and adjusts his glasses |
| `read` | 4 s | The list unrolls. Push in on the ink and follow his finger to a real line |
| `laugh` | 2 s | Santa looks straight at us, then three distinct “Ho, ho, ho!” beats |
| `naughty` | 4 s | Red stamp, gift pulled back, empty hands |
| `nice` | 6 s | Green stamp, sleigh flight over the village, present delivered to camera |
| `result` | 6 s loop | Hold the correct ending with space for the result and carol controls |

Use `CERTIFIED_NICE` and `MOSTLY_NICE` for `nice`. The other two tiers take `naughty`. Play the spoken verdict at the start of the branch. Keep the result legible with sound off. Skip jumps straight to `result`. Reduced motion uses composed stills and short fades.

Use the same rehearsal cases. A demo sheet for `@chaos-elf` has `PURE_COAL`, score 12, and a `wip` commit in `chaos-elf/toyshop` at `2025-12-20T03:14:00Z`. A demo sheet for `@kind-elf` has `CERTIFIED_NICE`, score 94, and `Add tests for sleigh brakes` in `kind-elf/sleigh` at `2025-12-19T14:00:00Z`. These are test fixtures, independent of live scoring.

## Verify and hand off

- Follow the README and `AGENTS.md` security rules. Server keys stay server-side. The optional session key stays in memory or `sessionStorage` with Clear, and travels only to same-origin audit and TTS through `x-openai-api-key`. Never log keys, forward them to GitHub, store them in URLs or commit env files. No key is required to run the demo.
- Unit-test metrics, fallback, input handling, missing commit payloads, API errors and AI response validation. Run `npm run build` and test the running production app. Exercise `GET /api/health`, `POST /api/audit` with a real handle, a repo, `chaos-elf` and invalid input, plus PR and TTS routes. Test key precedence with mocks. Report whether real GitHub data was returned. Use live OpenAI only with an authorised key.
- Check desktop and mobile. Verify both endings, no WebGL, no speech, offline presets, reduced motion, keyboard navigation, replay, PNG download and QR round-trip. When Agent 1’s branch is available, combine the two branches in a temporary checkout, restart Next and run the build and both rehearsal cases with the actual Three.js scene. Confirm the real module won resolution. Keep that integration checkout out of your PR.
- **Ship via PR only.** Push `feat/backend-audit` and open a pull request into `main`. Never push to `main`, merge or enable auto-merge. Return the PR link, checks, screenshots, any unverified integrations and a 60-second demo sequence. If the other branch is pending, open your PR now and record the combined check as pending. Both PRs must work in either merge order.
