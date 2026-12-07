# Deployment Guide (GitHub to Vercel — Linux)

BriefReady uses Vite for the static frontend and a single Vercel Serverless Function (`api/extract.ts`). No continuous Express server or database is required.

## 1. Vercel Project Configuration

- **Framework Preset**: `Vite` (also pinned in `vercel.json`)
- **Build Command**: `npm run build` (`tsc -b && vite build`)
- **Output Directory**: `dist`
- **Node.js Runtime**: Node 20+ (Web `Request`/`Response` handler `export async function POST(request: Request)` in `api/extract.ts`)
- **Client API Path**: Uses relative `fetch("/api/extract")` — zero `localhost` references in production bundle.

## 2. Environment Variables (Server-Only)

Configure these in **Vercel Dashboard -> Project Settings -> Environment Variables**:

- `GEMINI_API_KEY` *(optional)*: Your Google Gemini API key. If omitted, `/api/extract` safely returns `{ fallback: true, reason: "no_api_key" }` and the app completes analysis via the offline deterministic engine.
- `GEMINI_MODEL` *(optional)*: Defaults to `gemini-2.5-flash`. Compatible fast `v1beta` models include `gemini-2.5-flash-lite`, `gemini-flash-latest`, `gemini-3.8-flash`, or `gemini-4-argon` (leading `models/` prefix is normalized automatically).

> Never prefix these variables with `VITE_`. Doing so would expose them in client JavaScript.

## 3. Clean-Install Verification Before Deploying

```bash
npm ci
npm run typecheck
npm test
npm run benchmark
npm run build
```

## 4. Rate-Limiting Note for Production

`api/extract.ts` implements bounded in-memory per-IP rate limiting (30 requests per 60s window, capped at 1,000 IP buckets) and a 32 KB payload cap. On serverless Linux platforms, memory is scoped per warm container instance and does not synchronize across concurrent containers.
