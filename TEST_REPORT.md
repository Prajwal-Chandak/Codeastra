# BriefReady — Verification & Test Report (Round 3)

All checks below were executed directly against the repository after the final code edit. No results are extrapolated or fabricated.

## 1. Automated Verification Summary

| Check | Command | Observed Result | Scope & Honest Notes |
| :--- | :--- | :--- | :--- |
| TypeScript validation | `npm run typecheck` (`tsc --noEmit`) | **0 errors** | Full `src/`, `api/`, `tests/`, `scripts/` |
| Unit & regression suite | `npm test` (`vitest run`) | **69/69 passed** (`tests/engine.test.ts` 58 + `tests/round3.test.ts` 11) | Covers Gates 1–4, clause negation isolation, 7-step recovery, cross-message conflicts, SHA-256 manifest tamper detection, cycle-safe Blast Radius preview & idempotency, Time Machine diff/restore, Counterfactual Optimiser, v2→v3 migration |
| Deterministic benchmark | `npm run benchmark` (`scripts/run-benchmark.ts`) | **52/52 passed (100.0%)** | Tests deterministic offline extractor & gates across 52 curated cases; does not measure arbitrary open-ended LLM semantic generalization |
| 12-Domain Unseen Evaluation | `node --experimental-strip-types scripts/evaluate-unseen.ts` | **12/12 passed (100.0%)** | Avg **6.36 ms** local analysis + project graph + simulation per request in Node (single run, excludes Gemini network calls) |
| Hostile & Security QA | `node --experimental-strip-types scripts/phase3-qa.ts` | **10/10 hostile**, **6/6 API failure**, **429 rate limit**, **0 leaks** | Verified `NONE (PASS)` for API keys/`AIza`/`localhost` across `src/`, `api/`, and `dist/assets/` |
| Production build | `npm run build` (`build:api && tsc -b && vite build`) | **Built in 9.56s** | Bundled standalone ESM `api/extract.js`, `dist/index.html` `0.86 kB`, CSS `23.40 kB`, main JS `512.53 kB` (`144.38 kB` gzip) + lazy `BlastRadiusSection` `18.14 kB`, `ScopeLabTab` `14.93 kB`, `OverviewSection` `12.12 kB`, `BreakMePanel` `5.25 kB` |

---

## 2. Browser E2E Verification (`vite preview` @ `http://localhost:4173`)

Executed cleanly across **Desktop (`1280×800`)** and **Mobile (`390×844`)** viewports in both **Obsidian Dark** and **Warm Paper Light** themes:

- **Journey A (Intake & Guided Mode Entry)**: Verified zero-login intake, `"Restaurant"` sample load, `"Local-only analysis"`, 5-step Guided bar + live `"Next: Review 1 blocked claim"` recommendation pill, Left Source redline spans (`Margin Notes (9)`), Right Inspector Evidence Passport (`feat_1`), and Light/Dark theme switch.
- **Journey B (Evidence Review & Cross-Message Conflict)**: Attached follow-up reply `"Actually we now want UPI payments and online ordering on checkout."`, detected `"Cross-Message Contradictions (1 open / 1 total)"`, accepted replacement superseding prior exclusion, and verified inline Evidence Passport drawer inside requirement rows.
- **Journey C (Scope Collision Lab & Counterfactual Decision Tree)**: Switched competing scenarios (`Option B`), adjusted Assumption Auction budget (`1` vs `3`), expanded `"Why this rank"`, and inspected 4 hypothetical counterfactual branches (`Option A / B / Not decided / Other`) labeled `HYPOTHETICAL LOOKAHEAD`.
- **Journey D (Blast Radius & Expert Mode)**: Switched to Expert Mode rail → Blast Radius, ran `"Preview Change (Non-Mutating)"` (`4 direct • 21 indirect impacts`), verified first `"Apply Scope Change"` updated state (`4 direct, 7 DoD flagged for review`) and second click stayed idempotent (`no duplicate created`).
- **Journey E (Advanced Time Machine)**: Inspected version comparison (`v1` vs `v3`), activated `"Time Machine Read-Only Preview"`, and cleanly returned to live state.
- **Journey F (Final Brief & Proof-Carrying SHA-256 Manifest)**: Generated `briefready-manifest-v1` with real Web Crypto digest (`bb3d27e23963ac...`), verified `"Manifest intact"` (`PASS/MATCH`), tampered one token inside the JSON textarea (`restaurant -> TAMPERED_RESTAURANT`), and confirmed verification rejected tampering (`Payload Hash: FAIL`, `Ref Digest: MISMATCH`, `Offsets: FAIL`).
- **Reliability Lab**: Verified hallucination simulation injection + adversarial attack presets quarantined fabricated quotes without crashing (`11/11 Live Pipeline Matrix`).
- **Mobile (`390×844`)**: Zero horizontal page overflow across `Sources | Workspace | Inspector` and sticky bottom Copy bar (`Copy Brief | Copy Batch`). Also caught & fixed a post-Reset edge case in `src/App.tsx` so toggling off desktop inspector before Reset never hides the mobile inspector pane after resetting.

## 3. Honest Known Limitations

1. **Deterministic Offline Extractor vs Code-Switched Input**: Offline regex fallback had zero false confirmations on Hinglish (`U08_hinglish_catering`) but yielded lower recall (`C:0`) compared to standard English requests when online Gemini extraction is disabled.
2. **In-Memory Rate Limiting**: `/api/extract` rate limiting (`src/server/extract.ts`) uses bounded per-instance memory (max 1,000 buckets), which protects single warm serverless containers but does not synchronize across concurrent containers.
3. **Cryptographic Trust Boundary**: SHA-256 Proof-Carrying Manifests detect post-export tampering relative to a trusted digest, not legal identity or client e-signature.
4. **Heuristic Readiness & Prior Weights**: Both the 6-axis Readiness score and Counterfactual uniform priors (`0.35 / 0.35 / 0.15 / 0.15`) are deterministic heuristics, not empirical statistical predictions.
