# Git Naughty or Nice

**Santa's Live GitHub Audit & Sung Christmas Carol** — built for **Codex Shipmas London** (90-minute sprint, 2 builders).

Enter any public GitHub username (or `owner/repo`). In seconds, Santa audits their real recent commits, 2am pushes, lazy commit messages (`wip`, `fix`, `asdf`), and PR habits — then stamps them **Naughty** or **Nice**, roasts their actual commits, **sings a personalised Christmas carol** with a live Web Audio sleigh-bell synth + karaoke lyrics, and outputs a shareable North Pole Certificate card.

---

## Why This Wins a 90-Minute Demo Night

- **Instant stage laugh:** Run it live on one of the hosts' GitHub handles during the 60-second demo.
- **Crowd participation:** Zero sign-up. Put the live URL / QR on screen and half the room will roast their own GitHub on their phones immediately.
- **Can't crash on stage:** Works with real GitHub data + OpenAI, and degrades gracefully to a deterministic roast engine + browser speech synth + cached presets if rate-limited or offline.

---

## Stack

- **Framework:** Next.js 15 (App Router) + TypeScript + Tailwind CSS
- **AI:** OpenAI API (`gpt-4o-mini` for fast structured roast + carol JSON; `gpt-4o-mini-tts` for Santa voice audio, with Web Speech API fallback)
- **Audio:** Zero-dependency Web Audio API *Jingle Bells* sleigh-bell chiptune synth (`src/lib/jingleSynth.ts`)
- **Visuals:** HTML5 Canvas snow / coal particle system + warm editorial Christmas palette (`#f6f2eb` paper, `#c8102e` Santa red, `#165b33` pine green, `#111111` ink)
- **Deploy:** Vercel / Sites (zero database, zero auth)

---

## OpenAI API Key Setup (Two Ways)

The app works out of the box in **Fallback Mode** (real GitHub stats + deterministic roasts + browser voice), and upgrades to full **AI Santa Mode** (custom GPT roasts + Santa TTS voice) as soon as you add an OpenAI key:

1. **Environment variable (recommended for local & deploy):**
   ```bash
   cp .env.example .env.local
   # Set OPENAI_API_KEY=sk-...
   ```
   On Vercel / Sites, add `OPENAI_API_KEY` in Project Settings → Environment Variables.
2. **In-app key drawer (for live demos):**
   Click the **Key** icon in the top-right header to enter an `OPENAI_API_KEY` for the current browser session. It is kept in client memory / `sessionStorage` only, sent per request via the `x-openai-api-key` header to `/api/audit` and `/api/tts`, and never logged or written to disk.

> **Security:** Never commit `.env` or `.env.local`, and never log `OPENAI_API_KEY` or `x-openai-api-key`.

---

## Core User Flow

1. **Hero (`/`)**
   - Clean festive paper-and-red landing screen with snow drifting gently behind it.
   - Big input: GitHub username or `owner/repo` + **"Check the List"** button.
   - 3 one-click preset chips (`torvalds`, `openai`, and offline demo handle `chaos-elf`).
   - Top-right **OpenAI Key** button (shows green dot when active via env or session).
2. **Live Audit Loading State (2–4s)**
   - Animated checklist: *"Checking 2am commits…"* → *"Counting `wip` messages…"* → *"Consulting Santa's legal team…"*
3. **Result Stage (`/u/[username]` or inline on `/`)**
   - **Verdict Header:** Avatar, `@username`, animated **Naughty ↔ Nice Meter** (0–100), bold rubber stamp (`CERTIFIED NICE`, `MOSTLY NICE`, `ON THIN ICE`, `PURE COAL`).
   - **Evidence Receipts (3–5 cards):** Real stats + verbatim quotes from their actual recent commits (e.g. *"Pushed 'pls work' at 03:14 AM"*).
   - **Karaoke Carol Player:** Big **Play Santa's Carol** button. Starts the Web Audio *Jingle Bells* sleigh-bell synth + Santa TTS voice (or Web Speech fallback) while highlighting each of the 4 custom carol lines karaoke-style. Triggers confetti (Nice) or falling coal (Naughty).
   - **Santa's Gift / Coal Prescription:** One-liner gift recommendation.
   - **Share Bar:** **Download Certificate PNG**, **Copy Share Link**, and a scannable **QR Code** for the room.

---

## Locked Data Contract (`src/lib/types.ts`)

Both builders code against this exact contract so frontend and backend integrate cleanly at minute 60.

```ts
export type VerdictTier = "CERTIFIED_NICE" | "MOSTLY_NICE" | "ON_THIN_ICE" | "PURE_COAL";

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
```

### API Endpoints

- **`POST /api/audit`**
  - Body: `{ username: string }` (strip `@` or full `https://github.com/` URLs automatically)
  - Optional header: `x-openai-api-key`
  - Returns: `AuditResponse` (HTTP 200 even on GitHub rate limit via preset/partial fallback; HTTP 400 only for empty/invalid input)
- **`POST /api/tts`**
  - Body: `{ text: string }`
  - Optional header: `x-openai-api-key`
  - Returns: `audio/mpeg` from OpenAI `gpt-4o-mini-tts` (voice `cedar`), or `{ fallback: true }` when no key is available so the client smoothly uses Web Speech API.
- **`GET /api/health`**
  - Returns `{ ok: true, hasServerOpenAiKey: boolean, hasGithubToken: boolean }`

---

## Two-Person Split (Zero Merge Conflicts)

Work on separate branches (`feat/backend-audit` and `feat/frontend-stage`) and merge at T+60.

### Person A — Data, Audit Engine & OpenAI (`feat/backend-audit`)
**Owned files:**
- `src/lib/types.ts`
- `src/lib/github.ts` — Fetches `/users/:u`, `/users/:u/repos?sort=updated&per_page=10`, `/users/:u/events/public?per_page=50` (supports optional `GITHUB_TOKEN`, handles 404/403 gracefully, extracts push commits + timestamps + languages).
- `src/lib/metrics.ts` — Pure functions scoring Naughty vs Nice (late-night commits, lazy messages regex, weekend pushes, commit length, doc/test keywords).
- `src/lib/openai.ts` — Calls OpenAI API (`gpt-4o-mini`) with strict JSON output for `headline`, `verdictSummary`, `receipts`, 4-line `carol`, and `gift`. Accepts `apiKey` (`header || process.env.OPENAI_API_KEY`).
- `src/lib/fallback.ts` — Witty deterministic roast & carol builder using the real `GitStats` when no OpenAI key is present or on API error.
- `src/data/presets.ts` — 3 rich cached presets (`torvalds`, `openai`, `chaos-elf`) so live demos never fail.
- `src/app/api/audit/route.ts`, `src/app/api/tts/route.ts`, `src/app/api/health/route.ts`
- Unit tests for `metrics.ts` and `fallback.ts`.

### Person B — Festive UI, Audio Synth & Share Card (`feat/frontend-stage`)
**Owned files:**
- `src/app/layout.tsx`, `src/app/globals.css` — Warm Christmas paper palette (`#f6f2eb`, `#c8102e`, `#165b33`, `#111`), expressive serif display font + crisp sans/mono.
- `src/app/page.tsx` & `src/app/u/[username]/page.tsx` — Main flow + direct shareable profile route.
- `src/components/SearchHero.tsx` — Input, presets, animated audit loading steps.
- `src/components/AuditCard.tsx` — Score gauge, animated rubber stamp, receipt cards, gift prescription.
- `src/components/CarolPlayer.tsx` — Play/Stop button, karaoke line highlighter synced to audio/timer, triggers `/api/tts` with Web Speech fallback alongside the synth.
- `src/components/SnowCanvas.tsx` — Lightweight 60fps canvas snow that flips to falling coal or festive confetti on verdict.
- `src/components/ApiKeyModal.tsx` — Clean modal/drawer to paste an `OPENAI_API_KEY` for the session (stored in React state / `sessionStorage` only, with "Clear key" button + status dot from `/api/health`).
- `src/lib/jingleSynth.ts` — Web Audio API *Jingle Bells* melody + sleigh-bell percussion loop (~15 seconds, crisp, fun, muteable).
- `src/lib/shareCard.ts` — Generates a clean downloadable PNG certificate (HTML5 Canvas drawing — zero fragile DOM screenshot bugs) + QR code.

---

## 90-Minute Schedule

- **00–10 min:** Bootstrap Next.js + Tailwind on `main`, commit `src/lib/types.ts`, branch into `feat/backend-audit` and `feat/frontend-stage`.
- **10–50 min:** Parallel build (Person A builds API + GitHub + OpenAI + fallback; Person B builds UI + Web Audio synth + Canvas snow + PNG certificate against mock `AuditResponse`).
- **50–65 min:** Merge both branches into `main`, wire real `/api/audit` and `/api/tts`, test with and without `OPENAI_API_KEY`.
- **65–80 min:** Deploy live link to Vercel / Sites, set `OPENAI_API_KEY`, test on mobile + laptop speaker volume, verify 3 handles.
- **80–90 min:** Rehearse 60-second stage demo (type a host's GitHub handle → stamp drops → hit Play Carol → show QR code).

---

## Ready-to-Paste Codex Prompts

### Option 1: One-Shot Full Build (Give to Codex & Forget)
> Read `README.md` and `AGENTS.md` in this repo. Scaffold and build the complete **Git Naughty or Nice** Next.js 15 (App Router, TypeScript, Tailwind) web app from scratch following the exact `AuditResponse` contract, API routes, 2-mode OpenAI key support (`OPENAI_API_KEY` env var + in-app session key drawer via `x-openai-api-key`), GitHub public API audit + deterministic fallback, Web Audio *Jingle Bells* sleigh-bell synth + OpenAI TTS / Web Speech karaoke player, Canvas snow/coal/confetti, and downloadable Canvas PNG certificate + QR code. Keep the warm festive paper-and-red design (`#f6f2eb` / `#c8102e` / `#165b33`), mobile-friendly, zero database, zero auth. Run `npm run build` and verify `/api/health` and `/api/audit` locally before finishing.

### Option 2: Parallel Two-Person Codex Prompts
- **Person A:** *"Read `README.md` and `AGENTS.md`. Scaffold Next.js if not present, then implement all **Person A** files (`src/lib/types.ts`, `github.ts`, `metrics.ts`, `openai.ts`, `fallback.ts`, `presets.ts`, and `/api/audit`, `/api/tts`, `/api/health`) plus unit tests. Support both `process.env.OPENAI_API_KEY` and `x-openai-api-key` request header, never log keys, and guarantee `/api/audit` never crashes even when GitHub rate-limits or no key is set."*
- **Person B:** *"Read `README.md` and `AGENTS.md`. Implement all **Person B** files (`layout.tsx`, `globals.css`, `page.tsx`, `u/[username]/page.tsx`, `SearchHero`, `AuditCard`, `CarolPlayer`, `SnowCanvas`, `ApiKeyModal`, `jingleSynth.ts`, `shareCard.ts`). Build against the `AuditResponse` contract in `README.md` with a rich local mock until `/api/audit` is merged. Make the stage demo look and sound unforgettable."*
