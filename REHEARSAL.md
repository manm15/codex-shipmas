# Git Naughty or Nice rehearsal

Use Node 22 and npm. A fresh checkout works without keys.

```sh
npm ci
npm test
npm run typecheck
npm run build
npm start
```

In a second terminal run `npm run smoke` or `npm run smoke -- http://127.0.0.1:3418`. The script checks the running app, including live public GitHub requests. It prints sample counts so a fallback is visible. Live audits may use your configured OpenAI account. Use a keyless server for a free rehearsal.

For a strict check use `npm run smoke -- --live`. This fails if the user, repo or organisation returns no live commits or PRs. The normal smoke test permits fallback and reports any missing data.

For a local rehearsal when anonymous GitHub requests run out, use `npm run demo` after building. This starts the server on loopback only, using an already signed-in GitHub CLI for GitHub reads. A configured `GITHUB_TOKEN` takes precedence. Keep the CLI mode local. Hosted deployments should use a public-only GitHub token.

## On stage

- **0–15 seconds** — Enter a volunteer’s public handle, or use `torvalds`. Point out a commit on the paper.
- **15–30 seconds** — Open the evidence roll. Show a real subject and UTC date. Start the four-line carol.
- **30–45 seconds** — Download the certificate. Its QR code opens a fresh audit of the same target, not a frozen verdict.
- **45–60 seconds** — Use `chaos-elf` for the coal ending or `kind-elf` for the gift. Both are fictional. Keep the home page loaded in case the venue loses connectivity.

## Server setup

Copy `.env.example` to `.env.local` for optional settings. Use a public-only GitHub token to increase request capacity. The app requests at most three recent repositories and shows up to twelve unique commits plus five public PRs. It uses commit author dates in UTC, falling back to committer dates. Personal audits filter by GitHub author. Organisation and repository audits include all contributors in scope. Public event activity identifies repos, so commits on unmerged branches may be absent. PRs are context only.

Without OpenAI, the app uses deterministic copy and browser speech or captions. A session key overrides the optional server key. Shared OpenAI calls fall back after 60 requests per minute per running instance. This guard does not enforce a global budget across replicas. For a public event, set provider limits or leave the shared key unset. Santa reads a short public commit excerpt using the speech endpoint when a key is available. The writing model receives computed statistics.

## Verdicts

The score starts at 72. Descriptive subjects, tests and documentation add up to 28 points. Vague messages cost up to 42. Midnight to 04:59 UTC commits after the first cost up to 25, consecutive 03:00–03:59 entries up to 20 more, and weekends up to 9. Scores are clamped to 0–100.

| Score | Stamp |
| --- | --- |
| 85–100 | Certified Nice |
| 60–84 | Mostly Nice |
| 35–59 | On Thin Ice |
| 0–34 | Pure Coal |

Empty samples show no verdict. The two rehearsal elves use fixed scores of 12 and 94. On outages, `torvalds` and `openai` can use labelled snapshots. Cached samples exclude live PRs.

The scene resolves from `src/santa/index.ts` when present. Restart and build after combining branches. The built-in Three.js North Pole scene runs from `src/northPole/index.ts` when that branch is absent. WebGL failure activates the paper illustration.

## Desktop workshop and live badges

Use WASD or the arrow keys to walk Santa around the village. Open **Talk to Santa** for typed or spoken turns. The browser microphone option depends on speech recognition support. Start a GitHub audit directly from the chat, or paste a handle or URL on the landing page.

A nice verdict unlocks the sleigh present. Click the present or **Unwrap present**, then download the fictional keepsake as a GLB file. The local collection remembers unlocked designs in this browser. The collectible carries no subscription or credit value.

Open **Certificate** and copy the README Markdown. Set `NEXT_PUBLIC_SHIPMAS_URL` to the app's public HTTPS origin at build time, or enter that address in the dialog. The badge endpoint recalculates the score from public activity after its cache expires. GitHub's image proxy controls when readers see the refreshed image. Private previews cannot serve embedded images to GitHub.

For Sites, build with `node sites/build.mjs` and deploy the Worker artifact. Set `OPENAI_API_KEY` as a hosted runtime secret for shared demo audio. Set the optional `GITHUB_TOKEN` as a public-read runtime secret to reduce anonymous rate limits. The public app never sends either server secret to the browser. The in-app key stays available for a visitor's session.
