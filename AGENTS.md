# AGENTS.md — Codex Build Instructions

This repo is **Git Naughty or Nice**, built for **Codex Shipmas London** (90-minute hackathon sprint, 2 builders).

## Ground Rules
1. Read `README.md` in full before writing code. Follow the exact `AuditResponse` contract in `src/lib/types.ts`.
2. **Never commit `.env`, `.env.local`, or any API keys.** Never log `OPENAI_API_KEY` or `x-openai-api-key`.
3. **OpenAI API key must work two ways:**
   - Server env var: `process.env.OPENAI_API_KEY`
   - Browser session key: user enters key in the in-app **API Key** modal (stored in memory / `sessionStorage` only), sent via `x-openai-api-key` header to `/api/audit` and `/api/tts`.
4. **Stage-proof reliability:** `/api/audit` must ALWAYS return a valid `AuditResponse` even if `OPENAI_API_KEY` is missing, OpenAI errors, or GitHub rate-limits (fall back to real stats + deterministic roast engine or cached presets).
5. **Visual bar:** Warm festive paper-and-red editorial design (`#f6f2eb` paper, `#c8102e` Santa red, `#165b33` pine green, `#111111` ink). No dark generic SaaS dashboard look. Mobile-first and projector-ready.
6. **Verify before finishing:** Run `npm run build` and test `GET /api/health` and `POST /api/audit` (both with a real handle and the `chaos-elf` preset).
