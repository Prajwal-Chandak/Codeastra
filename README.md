# BriefReady — Intelligence Studio

> **Clarity before code.**
> *(Tagline: Don't build on assumptions. Build on clarity.)*

**Public Deployment Status:** Repository configured for GitHub-to-Vercel deployment ([`vercel.json`](vercel.json)); see [DEPLOYMENT.md](DEPLOYMENT.md) for deployment setup. *(No live URL is claimed until deployed and verified directly.)*

BriefReady is a deterministic-first **requirement intelligence and scope verification studio** built for **CodeAstra India 2026** (Team **PC@27**, solo builder). Instead of summarizing messy client messages with an unguarded chatbot, BriefReady anchors every extracted claim to verbatim source spans, rejects unsupported or semantically mismatched claims, lets teams test competing interpretations before coding, optimizes client clarification budgets, detects unstated assumptions, and compiles approved scope into observable acceptance conditions.

---

## 1. Problem Definition

Freelancers, solo engineers, and small web agencies routinely receive unstructured client requests over WhatsApp, email, or chat (e.g., *"We need a modern restaurant website with online ordering. It should be simple and ready ASAP."*). Generic LLM summaries silently convert vague wishes (*"modern"*, *"simple"*, *"ASAP"*), tentative ideas (*"maybe chatbot"*), and missing ownership or deadline decisions into confident-sounding plans. When unverified assumptions reach development, teams hit mid-build rework, missed deadlines, and scope disputes.

## 2. Target Users

- **Independent Freelance Developers & Solo Builders** scoping client websites, SaaS MVPs, booking tools, and e-commerce builds.
- **Small Web & Product Agencies** needing fast client-ready clarification batches and verifiable briefs without heavyweight enterprise PM tooling.
- **Technical Founders / Product Leads** converting stakeholder threads into testable acceptance criteria.

## 3. Product Overview (Intelligence Studio)

BriefReady pairs a **zero-login Studio Landing** with a **fluid three-region Intelligence Studio**:

- **Landing Screen (`Screen0Intake`)**:
  - Focused **CLIENT REQUEST** editor (8,000-char cap) with **Paste from clipboard**, **Clear**, real-time **Vagueness Radar** phrase underlining, optional **PII Masking** (`[EMAIL_N]`, `[PHONE_N]`, `[AMOUNT_N]`), quick sample presets (`Restaurant`, `Healthcare`, `E-commerce`, plus all 6 samples), and both **Analyse request** (online Gemini proxy) and **Local-only analysis** modes.
  - Coordinated **Obsidian Charcoal** dark theme and **Warm Paper** light theme toggle.
- **Three-Region Studio Workspace (`1`–`7` + `Ctrl/Cmd + K` Command Palette)**:
  - **Collapsible Navigation Rail**: **Overview** (`1`), **Evidence Review** (`2`), **Scope Lab** (`3`), **Clarifications** (`4`), **Acceptance** (`5`), **Final Brief** (`6`), and **Reliability Lab** (`7`).
  - **Left Source Panel (Collapsible & Resizable)**: Canonical multi-source viewer (`Original Request` `src_orig` and `Client Reply #N` `src_reply_N`) with bi-directional X-ray highlighting and Margin Notes.
  - **Center Workspace**: Active engineering view.
  - **Right Contextual Inspector (Collapsible)**: Live quote offsets, semantic support, Gate 1–4 status, revision history, and quick Confirm / Hold actions.

## 4. Actual Working Features

- **Canonical Multi-Source Tracking**: Distinguishes `src_orig` from `src_reply_N` so reply offsets highlight follow-up messages rather than unrelated original characters.
- **Structured Evidence Rows & Revision History**: Keyboard-navigable (`↑`/`↓`) rows, inline quote references, expandable Gate receipts, Confirm / Builder Approve / Edit (invalidating stale quotes) / Hold controls, manual Builder-Proposed additions, and Undo on deletion.
- **Silent Assumption Detector (`Evidence Review`)**: Context-aware detector flagging plausible unstated expectations (accounts, payment gateway, admin panel, notifications, inventory, delivery) separately from Confirmed Scope and explicit exclusions, with **Dismiss** or non-duplicate **Convert to clarification** actions.
- **Assumption Auction (`Clarifications`)**: Interactive clarification-budget optimizer (`1`, `3`, `5`, `All`, or custom limit) reusing greedy marginal-coverage ranking to select the highest-value question batch, compute weighted uncertainty coverage and heuristic effort, flag critical unresolved decisions outside budget, and copy only the selected batch.
- **Scope Time Machine Lite (`Overview`)**: Records bounded snapshots (max 20) across initial analysis, edits, confirmations, resolved decisions, and accepted replies, enabling read-only historical inspection without overwriting live workspace state.
- **Client Reply Delta-Patcher**: Two-step `Propose -> Approve / Reject` flow parses client answers and detects contradictions against already-confirmed items.
- **Decision Debt Meter (Heuristic)**: Six-axis readiness score accounting for partial confirmation, `not_applicable` resolutions, open conflicts, and suppressed critical blockers—explicitly forbidding `"Ready to Build"` while P0/critical items remain open.
- **Final Brief Document Editor**: Focus Mode, Edit vs Client View toggle, document outline, conflict-aware preservation of manual edits, Scope vs Implementation Completion checklist sync, `.md` / `.txt` downloads, and Print/PDF CSS.
- **Opt-In Local Persistence & Privacy**: Zod-validated `localStorage` draft saving/restoration and complete data-clearing controls.

## 5. Three Original Flagship Innovations

1. **Evidence-Locked Requirement Compiler**: Four deterministic gates (`Gate 1: Source & Exact Span`, `Gate 2: Conservative Semantic, Entity, Numeric, Actor, Negation & Modality Guard`, `Gate 3: Human Lock & Provenance Separation`, `Gate 4: Compiler Invariants`).
2. **Parallel Scope Simulator → Scope Collision Lab**: Anchors competing `HYPOTHETICAL` Option A vs Option B branches directly to ambiguous phrases without leaking hypothetical ideas into confirmed scope.
3. **Clarification Compression Engine**: Validated dependency DAG + Greedy Marginal-Coverage question ranker suppressing child questions until parents resolve and discounting covered uncertainty without falsely resolving decisions.

## 6. Newly Implemented Innovations

1. **Conservative Claim-to-Evidence Validator & Compiler Invariant Enforcement**: Prevents verbatim quotes from certifying mismatched claims (e.g., `"Build an AI chatbot"` on quote `"Build a contact form"`) and prevents user edits from retaining stale original quotes as confirmed.
2. **Interactive Scope Collision Lab**: Animated branching SVG paired with safe, pre-defined React workflow primitives (`form`, `calendar`, `catalogue`, `checkout`, `booking_confirmation`, `dashboard`, `role_interaction`, `approval_workflow`) comparing workflows, components, integrations, responsibilities, acceptance criteria, and complexity.
3. **Definition-of-Done (Given–When–Then) Compiler**: Generates requirement-linked acceptance criteria, flags untestable items blocked by open decisions, marks modified requirements `REQUIRES REVIEW`, and includes approved criteria in exported briefs.
4. **Assumption Auction, Silent Assumption Detector & Scope Time Machine Lite**: Client attention budgeting, unstated risk isolation, and bounded read-only version history—all executed deterministically without additional LLM calls.
5. **Command Palette (`Ctrl/Cmd + K`) & Focus Mode**: Instant keyboard navigation, global workspace search, panel visibility toggles, and distraction-free brief review.

## 7. Architecture Diagram

```mermaid
flowchart TD
    U["Client Request + Follow-up Replies"] --> R["Local Vagueness Radar + Optional PII Masking"]
    R -->|Online Mode| API["POST /api/extract (Serverless Proxy + Gemini Structured JSON)"]
    R -->|Offline / Timeout / Cancel / Fallback| FB["Deterministic Offline Extractor"]
    API -->|Schema Validated| G["Evidence Gates 1-4 + Semantic/Numeric/Actor Guard"]
    FB --> G
    G -->|Blocked / Mismatched| Q["Gate Receipt Quarantine & Reliability Lab"]
    G -->|Accepted Records| DAG["Adaptive Decision DAG Builder & Cycle Validator"]
    G -->|Accepted Records| DOD["Given-When-Then DoD Compiler"]
    G --> ASSUMP["Silent Assumption Detector"]
    U --> SIM["Scope Collision Lab (Safe Predefined Primitives)"]
    DAG --> RANK["Greedy Marginal-Coverage Ranker (P0/P1/P2)"]
    RANK --> AUCTION["Assumption Auction (Clarification Budget)"]
    AUCTION --> BRIEF["Invariant-Enforced Brief & Checklist Compiler"]
    DOD --> BRIEF
    G --> READ["6-Axis Heuristic Readiness & Time Machine Lite"]
    RANK --> READ
```

## 8. End-to-End Workflow

1. **Paste & Scan**: Paste client text on the Landing Screen; local Vagueness Radar underlines ambiguous phrases live.
2. **Analyse**: Click **Analyse request** (at most 1 `/api/extract` call inside a 12s AbortController budget, falling back automatically) or **Local-only analysis**.
3. **Review Evidence & Assumptions**: Inspect structured requirement rows alongside verbatim highlights, verify or hold claims, and review/dismiss or queue **Silent Assumptions**.
4. **Simulate Collisions**: Open **Scope Lab (`3`)** to test competing Option A vs Option B interactive previews before scoping.
5. **Budget & Compress Clarifications**: Open **Clarifications (`4`)**, pick a budget in the **Assumption Auction**, copy the selected batch or record answers in the DAG / **Delta-Patcher** (`src_reply_N`).
6. **Approve Acceptance & Export**: Review Given–When–Then conditions in **Acceptance (`5`)**, inspect timeline snapshots in **Overview (`1`)**, polish and copy/export in **Final Brief (`6`)**.

## 9. Technology Stack

- **Frontend**: React 18, TypeScript (strict mode), Vite 6, Tailwind CSS, `lucide-react`
- **Validation**: `zod` (API input, structured LLM schema, `localStorage` snapshot validation)
- **Backend Proxy**: Single Vercel Serverless Web Function (`api/extract.js`, bundled from `src/server/extract.ts`) targeting Google Gemini `v1beta` `generateContent` JSON schema endpoint
- **Testing & QA**: Vitest (`tests/engine.test.ts`), 52-case benchmark (`scripts/run-benchmark.ts`), hostile/security QA (`scripts/phase3-qa.ts`)

## 10. Evidence Verification Explained

1. **Gate 0 & 1A (Structural & Hypothetical Firewall)**: Rejects malformed schemas, duplicate IDs, prompt-injection text in quotes/statements/enclosing clauses, and any object tagged `hypothetical: true`.
2. **Gate 1B (Exact Substring & Offset Recomputation)**: Matches `source_quote` verbatim against the un-normalized source string via `indexOf`; quarantines missing substrings and ambiguous repeated substrings (`occurrences.length > 1`).
3. **Gate 2 (Conservative Semantic Guard)**: Checks domain feature/entity consistency, action verbs, numeric quantities, actor/responsibility binding (`client` vs `builder`), negation scope, tentative modality, conditionals, alternatives, relative timing, unsupported specificity, and cross-record contradictions. Model-reported `supports_claim` can only downgrade (`no` -> quarantine, `partial` -> unclear), never override deterministic blocks.
4. **Gate 3 & 4 (Human Lock & Compiler Invariants)**: Editing any requirement clears `verified`, marks `evidence_valid: false`, resets status to `unclear`, and appends revision history. Builder approval marks `Builder-Approved [Awaiting Client]` rather than masquerading as client evidence.

## 11. Dependency Graph & Greedy Marginal-Coverage Ranking

- Decisions form a validated DAG (`validateDecisionGraph` rejects cycles, duplicate IDs, dangling parents, and non-positive weights via 3-color DFS on plain TypeScript adjacency lists).
- Domain pruning suppresses payment/authentication nodes on unrelated static projects.
- Unsuppressed questions are selected iteratively via **Greedy Marginal-Coverage Selection**:
  `marginalScore(q) = SUM(remainingImportance[d] * relevance[q, d]) / effort[q]`
- Covered decision uncertainty is discounted after each selection (`remaining *= max(0.05, 1 - 0.85 * rel)`), while decision resolution remains strictly separate and explicit.

## 12. Local Setup & Environment Variables

```bash
npm install
cp .env.example .env.local
```

Configure server-only environment variables in `.env.local` (loaded strictly server-side in `vite.config.ts`) or Vercel Project Settings:

| Variable | Required | Purpose | Client-Exposed? |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional | Google Gemini API key for `/api/extract` | **Never** (server-only) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite` (`models/` prefix normalized) | **Never** (server-only) |

Commands:

```bash
npm run dev
npm run typecheck
npm test
npm run benchmark
npm run build
node --experimental-strip-types scripts/phase3-qa.ts
```

## 13. Offline Mode

BriefReady runs **without `GEMINI_API_KEY`**. Leaving `GEMINI_API_KEY` unset safely returns `{ fallback: true, reason: "no_api_key" }` to trigger the deterministic extractor, or clicking **Local-only analysis** runs 100% locally in the browser with zero network calls.

## 14. GitHub-to-Vercel Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) and [vercel.json](vercel.json) for Linux Vercel deployment settings (`vite` framework preset, `npm run build`, `dist` output directory, and server-only `GEMINI_API_KEY` / `GEMINI_MODEL`).

## 15. Actual Testing & Benchmark Results

See [TEST_REPORT.md](TEST_REPORT.md) for verified post-edit metrics. Summary of the latest verified suite:
- TypeScript (`tsc --noEmit`): **0 errors**
- Unit & Regression Suite (`vitest run`): **58/58 passed**
- Deterministic Benchmark (`scripts/run-benchmark.ts`): **52/52 passed (100.0%)**
- Break Me Live Pipeline Matrix: **11/11 passed**
- Hostile & Security QA (`scripts/phase3-qa.ts`): **10/10 hostile inputs**, **6/6 API failure injections**, **0 security/localhost leaks**

## 16. Security & Privacy Considerations

- `GEMINI_API_KEY` and `GEMINI_MODEL` remain strictly in server-side Node env (`src/server/extract.ts` -> `api/extract.js`, `vite.config.ts`) and never appear in client JavaScript.
- Client inputs are capped at 8,000 characters and wrapped inside `<client_request>` XML delimiters; no `dangerouslySetInnerHTML` or `eval` is used.
- Optional PII masking redacts emails, phones, and currency amounts before `/api/extract` and restores them locally.
- BriefReady does **not** claim zero-data-retention when Gemini API is enabled, nor does it guarantee legal contract validity or full natural-language semantic entailment.

## 17. Known Limitations

- Conservative deterministic claim validation relies on curated domain concepts, quantities, actors, actions, negation, and modality patterns; subtle paraphrased contradictions beyond those rules require human confirmation rather than claiming general NLI entailment.
- In-memory rate limiting in `src/server/extract.ts` / `api/extract.js` (30 requests/min/IP, bounded to 1,000 buckets) protects single warm serverless containers and is not shared across distributed Vercel instances.
- Heuristic readiness weights aid triage and do not replace engineering estimation.

## 18. Round 1 → Round 2 + Intelligence Studio Summary

- Built the interactive React + TypeScript + Serverless application preserving all three Round 1 flagship innovations.
- Fixed reproduced evidence compiler defects (semantic mismatch blocking on valid quotes; edit invalidation + compiler invariant reinforcement) and reply-offset isolation.
- Evolved the workspace into a three-region **Intelligence Studio** with Obsidian Dark & Warm Paper Light themes, `Ctrl/Cmd + K` Command Palette, **Assumption Auction**, **Silent Assumption Detector**, **Scope Time Machine Lite**, **Interactive Scope Collision Lab**, and **Given–When–Then DoD Compiler**.

## 19. Planned Round 3 Roadmap (Not Implemented Yet)

1. **Rework Blast Radius**: Graph-based change-impact traversal across deliverables, decisions, and acceptance conditions with explainable impact paths (without invented financial estimates).
2. **Proof-Carrying Brief**: Portable evidence manifest pairing complete requirement provenance, canonical brief snapshots, and SHA-256 integrity verification (distinct from legal client sign-off).
3. **Counterfactual Question Optimiser**: Branch-aware lookahead planning evaluating how candidate answers alter downstream uncertainty and dynamically prune or activate follow-ups.

## 20. Additional Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — System boundaries & deterministic verification pipeline
- [TEST_REPORT.md](TEST_REPORT.md) — Measured test, benchmark, security, bundle, and browser QA results
- [DEPLOYMENT.md](DEPLOYMENT.md) — Linux Vercel configuration and clean-install checklist
- [ROUND2_SUBMISSION.md](ROUND2_SUBMISSION.md) — Judge walkthrough and Round 2 summary

## 21. Participant, AI Disclosure & Attributions

- **Participant**: Team **PC@27** (Solo Builder) — CodeAstra India 2026
- **AI-Assisted Development Disclosure**: Developed with engineering and design assistance from Google Antigravity and Google Gemini (`v1beta` structured extraction API used optionally at runtime).
- **Open-Source Stack**: React, Vite, TypeScript, Tailwind CSS, Zod, Vitest, Lucide Icons (`lucide-react`).
