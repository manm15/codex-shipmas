# Agent 1 · Santa, the list and the sleigh

**Start in Astra** — Paste the following line into your agent with this repository connected.

> Read AGENT-1-SANTA.md in manm15/codex-shipmas and execute the whole brief now. You own the Three.js film. Work on feat/frontend-stage, test both endings and open a PR to main.

## Your assignment

Build the interactive Three.js centrepiece of **Git Naughty or Nice** for Codex Shipmas London. Make the first frame feel like a close-up from a handcrafted Christmas film. The audience should be able to recognise their own commit on the paper and see the exact moment Santa realises what they did.

Read `README.md` and `AGENTS.md` in full first. This brief puts you in charge of the 3D scene. Agent 2 owns the entire Next.js app, UI, audio, GitHub audit and integration. Start from the latest `origin/main` on `feat/frontend-stage`. Commit only `src/santa/` and `public/santa/`. Leave root config, dependencies, lockfiles, docs and app routes to their owners. Work independently now.

## Direct the film

1. **Make Santa the star.** Frame an enormous, delightfully round, rosy-cheeked Santa waist-up at a small oak writing desk. His belly presses against the desk, his little half-moon spectacles slide down his nose, and his red velvet hat droops under a heavy pom-pom. Give him expressive brows, moving pupils with catchlights, curved moustache tips, layered curls of ivory beard, stitched mittens, fur cuffs and a worn brass buckle. Design an original character with a strong silhouette. Use sculpted, tapered shapes and a joint hierarchy. Check the face up close in a render before decorating the room.
2. **Light a real workshop.** A warm lamp grazes the paper and lights his face from below. Cold blue moonlight rims his hat through a frosted window. A tiny village beyond the glass foreshadows the flight. Use soft contact shadows, varied roughness, subtle fabric and paper grain, restrained highlights, correct sRGB output and filmic tone mapping. Keep black ink crisp. Use the README’s red, pine and parchment palette. Put the brightest contrast on eyes, hands and text.
3. **Make the evidence physical.** Anchor the top corners of a subdivided paper mesh to the mittens. Curl the free edge around a roll, bend the surface as his grip changes and let the tail spill over the desk. Draw the actual handle, repo, PR numbers, timestamps and subjects onto paged canvas textures. Feed every supplied row through the sheet in order. Wrap long subjects, mark demo paper and handle no rows gracefully. Keep the back of the paper plausible. Stage an over-the-shoulder insert so the viewer can read the same side as Santa. Hold one incriminating or admirable line in sharp focus, large enough to read on a phone. Never mirror the ink.
4. **Animate the thought.** Start with breath, blinks and a twitching hat tip. Eyes scan first, then the head follows. A mitten traces the chosen line. One eyebrow lifts. Hold a tiny silent beat over his spectacles before the laugh. Stagger the jaw, shoulders, belly, beard and pom-pom on three bounces with progressively smaller follow-through. Blend the mouth with `talking`. Give the stamp weight, paper recoil and a lasting ink mark. Watch for floating hands and beard intersections.
5. **Pay off the verdict.** For naughty, Santa slides the wrapped box just out of reach, locks it away, then shows two empty palms with a mischievous grin. No gift. For nice, match the arc of a green stamp to the curved golden runner of a loaded red sleigh. Put Santa in the sleigh, bank past snow-covered rooftops with real parallax, then float a ribboned parcel toward the viewer. Let the bow spring as it lands. Compose a different final pose for each outcome.

Keep Santa on the right in wide idle and result shots, leaving the left 42% calm for the app. In portrait keep his face in the upper half and controls below. During the film use the full frame, keeping the bottom 15% clear for captions. Use deliberate camera cuts and eased travel. Avoid constant orbit, flat cutouts, stock emoji, generic primitive snowmen and text floating over a blank scroll.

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

## Build and prove it

- Use vanilla `three@0.180.0` with strict TypeScript and browser APIs. Agent 2 installs `three` and `@types/three@0.180.0` in the app. Keep imports relative inside your module. Load assets from `/santa/`. Create original meshes procedurally or use licensed, locally bundled assets with provenance in your folder. No remote downloads at runtime.
- To start immediately, use a **temporary, uncommitted Vite harness** with its own dependencies outside the checkout. Point it at your real module and assets. Drive the shared frames with a scrubber and the two rehearsal cases. Keep any harness configuration and Vite dependencies outside the app. Do not wait for the Next.js scaffold.
- Reuse geometry and textures. Update ink only when the sheet changes. Instance repetitive scenery, cap pixel ratio on phones and scale shadows down before sacrificing character detail. Aim for 60 fps desktop and 30 fps mobile. No second animation loop. Dispose of resources, listeners and observers on unmount. Report WebGL failure to the host so it can show its fallback.
- Inspect rendered frames at 1440×900 and 390×844. Test both endings, a long PR title, empty data, repeated audits, resizing, reduced motion and a jump straight to result. Check the ink and hands in the actual renders. Fix anything that reads poorly. Run strict type checks. If the app scaffold is available, also run the repository build and checks from `AGENTS.md` in an integrated checkout.
- **Ship via PR only.** Push `feat/frontend-stage` and open a pull request into `main`. Never push to `main`, merge or enable auto-merge. Include the PR link in your reply, plus evidence of the paper close-up, laugh and both endings, measured performance where available, tests run and any unverified items. Agent 2 handles final integration.
