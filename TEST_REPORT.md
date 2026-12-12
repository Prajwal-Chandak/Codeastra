# BriefReady — Verification & Test Report (Round 3 Final Refinement)

All checks below were executed directly against the repository after the final code edit. No results are fabricated or extrapolated.

## 1. Automated Verification Summary

| Check | Command | Observed Result | Scope & Honest Notes |
| :--- | :--- | :--- | :--- |
| TypeScript validation | `npm run typecheck` (`tsc --noEmit`) | **0 errors** | Full `src/`, `api/`, `tests/`, `scripts/` |
| Unit & regression suite | `npm test` (`vitest run`) | **73/73 passed** (`tests/engine.test.ts` 58 + `tests/round3.test.ts` 15) | Includes Gates 1–4, clause negation isolation, 7-step recovery (restaurant + legal), cross-message conflicts (restaurant + B2B SaaS), SHA-256 manifest tamper detection, reversed-option semantic counterfactual rules, `Other`/`Not decided` non-resolution invariant, iterative marginal counterfactual selection, Blast Radius depth-truncation reporting, Time Machine diff/restore, and `v2 -> v3` snapshot migration |
| Deterministic benchmark | `npm run benchmark` (`scripts/run-benchmark.ts`) | **52/52 passed (100.0%)** | Tests deterministic offline extractor & gates across 52 curated cases; does not measure arbitrary open-ended LLM semantic generalization |
| 12-Domain Unseen Evaluation | `node --experimental-strip-types scripts/evaluate-unseen.ts` | **12/12 passed (100.0%)** | Avg **9.54 ms** local analysis + project graph + simulation per request in Node (single run, excludes Gemini network latency) |
| Hostile & Security QA | `node --experimental-strip-types scripts/phase3-qa.ts` | **10/10 hostile**, **6/6 API failure**, **429 rate limit**, **0 leaks** | Verified `NONE (PASS)` for keys/`AIza`/`localhost` across `src/`, `api/`, and `dist/assets/` |
| Production build | `npm run build` (`build:api && tsc -b && vite build`) | **Built in 22.09s** | Standalone ESM `api/extract.js`, `dist/index.html` `0.86 kB`, CSS `23.42 kB` (`5.92 kB` gzip), main JS `519.03 kB` (`146.54 kB` gzip) + 4 lazy chunks (`BlastRadiusSection` `19.60 kB`, `ScopeLabTab` `14.93 kB`, `OverviewSection` `12.12 kB`, `BreakMePanel` `5.25 kB`) |

---

## 2. Genuine End-to-End Browser Verification

Executed across both the live deployed URL (`https://briefready-beta-seven.vercel.app/`) and the updated production preview candidate (`http://localhost:4173/`) with **0 console/page errors**:

### A. Live Deployed Application (`https://briefready-beta-seven.vercel.app/`)
- **Live Load & Online `/api/extract`**: HTTP `200 OK` at `1280×800`; `"Restaurant"` sample + `"Analyse request"` returned `POST /api/extract` HTTP `200` with `"fallback": false` (`Gemini + Gate` badge, `23%` heuristic readiness). *(Earlier direct PowerShell POST probe also observed graceful `{ fallback: true, reason: "upstream_unavailable" }` degradation during transient upstream failure.)*
- **Export & Mobile (`390×844`)**: `"Copy Brief"` displayed **`Copied Brief`** toast; mobile layout stayed within `<= 390px` viewport (`374.67px` bounding width, horizontal tab strips scrolling internally).

### B. Updated Round 3 Candidate (`http://localhost:4173/`)
- **Non-Restaurant Workflow & Offline Fallback**: Tested `"Build an internal warehouse inventory tracker. No analytics dashboard needed."` in `Offline engine` mode (`17%` readiness • `2 P0`), plus follow-up `"Actually we now need an analytics dashboard and email notifications."` detecting **`Cross-Message Contradictions (1 open / 1 total)`** and resolving cleanly via **`Accept Replacement (Supersede Prior)`** (`0 open / 1 total`).
- **Guided Mode Clarity**: Verified plain-English labels (`1. Review Extracted Scope` .. `5. Export Verified Brief`) and bottom inline navigation footer (`Step 1 of 5` + `Continue to Step 2: Compare Ambiguous Choices`).
- **Counterfactual Decision Tree & `Other` / `Not decided` Guard**: Confirmed `Option Not decided` and `Option Other` display **`UNRESOLVED`** without reducing remaining open decisions (`7 decision(s)`), and attempting to save `"Not sure"` on a DAG decision displays warning toast and keeps `D1_FLOW` `OPEN`.
- **Opt-In Persistence & Reload**: Enabled `Save locally`, reloaded (`location.reload()`), and confirmed workspace restored cleanly with replies, accepted contradiction, and 7 records.
- **Blast Radius Truncation & Idempotency**: Preview showed `PREVIEW ONLY — 5 direct • 2 indirect impacts (depth ≤ 4)`; graph banner clearly disclosed `Showing 26 of 29 graph nodes (capped at 26 for readability).`; second **`Apply Scope Change`** returned idempotent toast **`Change is already reflected in workspace (no duplicate created)`**.
- **Brief Export & Manifest Verification**: Downloaded `briefready-brief.md` and `briefready-manifest-v3.json`, verified unmodified SHA-256 manifest (`Manifest intact` / `PASS` / `MATCH`), tampered `projectId`, and confirmed rejection (`Verification failed (2 issues).`: `Payload Hash: FAIL`, `Ref Digest: MISMATCH`).
- **Mobile (`390×844`)**: Verified `sources | workspace | inspector` tabs, sticky bottom bar (`Copy Brief` + `Copy Batch (3)` side-by-side inside `390px`), and clean post-`Start over -> Reset` inspector availability.

---

## 3. Honest Known Limitations

1. **Deterministic Offline Extractor vs Code-Switched Input**: Offline regex fallback had zero false confirmations on Hinglish (`U08_hinglish_catering`) but lower recall than standard English requests when online Gemini extraction is disabled or falls back.
2. **In-Memory Rate Limiting**: `/api/extract` rate limiting (`src/server/extract.ts`) uses bounded per-instance memory (`MAX_RATE_BUCKETS = 1000`), protecting single warm serverless containers but not synchronizing across concurrent instances.
3. **Cryptographic Trust Boundary**: SHA-256 Proof-Carrying Manifests detect post-export payload edits against a trusted reference digest, not legal identity or client e-signature.
4. **Heuristic Readiness & Prior Weights**: Both the 6-axis Readiness score and Counterfactual answer priors (`0.35 / 0.35 / 0.15 / 0.15`) are deterministic heuristics, not empirically learned statistics.
5. **Production Deployment Lag Until Latest Push**: `https://briefready-beta-seven.vercel.app/` serves the latest pushed `main` commit (`f7b1aec`) until the subsequent refinement commit is pushed via GitHub.
