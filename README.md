# BriefReady — Scope Intelligence

> **Don't build on assumptions. Build on clarity.**

BriefReady is a deterministic-first **requirement intelligence and scope verification workbench** built for **CodeAstra India 2026** (Team **PC@27**, solo builder). Instead of summarizing messy client messages with an unguarded chatbot, BriefReady anchors every extracted claim to verbatim source spans, rejects unsupported or semantically mismatched claims, lets teams test competing interpretations before coding, minimizes client follow-up questions via a dependency graph, and compiles approved scope into observable acceptance conditions.

---

## 1. Problem Definition

Freelancers, solo engineers, and small web agencies frequently receive unstructured client requests over WhatsApp, email, or chat (e.g., *"Build a modern clinic website quickly with appointment booking"*). Generic LLM summaries silently convert vague wishes (*"modern"*, *"quickly"*), unconfirmed options (*"maybe chatbot"*), and missing ownership or deadline decisions into confident-sounding project plans. When those unverified assumptions reach implementation, teams hit mid-build rework, missed deadlines, and scope disputes.

## 2. Target Users

- **Independent Freelance Developers & Solo Builders** scoping client websites, SaaS MVPs, booking tools, and e-commerce builds.
- **Small Web & Product Agencies** needing fast client-ready clarification pings and verifiable briefs without heavyweight enterprise PM tooling.
- **Technical Founders / Product Leads** translating stakeholder chat threads into testable acceptance conditions.

## 3. Product Overview (Redline Desk)

BriefReady treats the pasted client request like a legal contract on a **Redline Desk**:
- **Screen 0 (Instant Intake)**: Paste any client message (up to 8,000 chars) with zero login. A live deterministic **Vagueness Radar** underlines subjective adjectives, relative timing phrases, unbounded catch-alls, and tentative clauses before any network call. Includes quick sample requests, optional PII masking (`[EMAIL_N]`, `[PHONE_N]`, `[AMOUNT_N]`), online Gemini extraction, and a zero-API **Local-only analysis** mode.
- **Screen 1 (Split Workbench)**:
  - **Left Sticky Pane (Immutable Sources)**: Displays verbatim original requests and follow-up client replies with source-message switching, bidirectional X-ray span highlighting (`Confirmed`, `Unclear`, `Excluded + "not wanted"`, `Tentative`), and clickable margin notes.
  - **Right Pane (`1`–`4` Keyboard Tabs)**: **Evidence**, **Scope Lab**, **Questions**, and **Brief & DoD**.

## 4. Actual Working Features

- **Canonical Multi-Source Tracking**: Distinguishes `Original Request` (`src_orig`) from subsequent `Client Reply #N` (`src_reply_N`) so follow-up reply offsets highlight reply text rather than unrelated characters in the original message.
- **Editable Audit Cards & Revision History**: Users can Confirm, Edit (invalidating stale quotes and resetting confirmed status), or Hold requirements, add Builder-Proposed items, remove items with Undo, and inspect full Gate 1–4 receipts and version history.
- **Client Reply Delta-Patcher**: Two-step `Propose -> Approve / Reject` flow parses client answers, flags contradictions with existing confirmed requirements (e.g., `5 pages` vs `1 page`), and upgrades approved items cleanly.
- **Decision Debt Meter (Heuristic)**: Six-axis readiness score (`Scope/Pages`, `Core Features`, `Content/Hosting Owner`, `Design`, `Timeline`, `Definition of Done`) that accounts for partial confirmation, explicit `not_applicable` decisions, open conflicts, and suppressed critical blockers—explicitly forbidding `"Ready to Build"` while P0/critical items remain open.
- **Export & Print**: Live-synced deliverables checklist (separating *Scope Confirmed* from *Implementation Completed*), conflict-aware editable brief Markdown textarea, Copy buttons, `.md` / `.txt` download, Print-to-PDF CSS, Light/Dark theme toggle, and opt-in Zod-validated `localStorage` persistence.

## 5. Three Original Flagship Innovations

1. **Evidence-Locked Requirement Compiler**: Four deterministic gates (`Gate 1: Source & Substring Span`, `Gate 2: Claim-to-Evidence Semantic, Entity, Numeric, Actor, Negation & Modality Guard`, `Gate 3: Human Lock & Provenance Separation`, `Gate 4: Brief Compiler Invariants`).
2. **Parallel Scope Simulator → Scope Collision Lab**: Anchors competing `HYPOTHETICAL` interpretations (Option A vs Option B) directly to high-variance phrases without leaking hypothetical ideas into confirmed scope.
3. **Clarification Compression Engine**: Dependency-aware DAG + Greedy Marginal-Coverage question ranker that suppresses child questions until parent decisions resolve, discounts redundant coverage, and formats top P0/P1/P2 questions into WhatsApp, Email, and Markdown pings.

## 6. Newly Implemented Round 2 Innovations

1. **Conservative Claim-to-Evidence Validator & Compiler Invariant Enforcement**: Prevents valid verbatim quotes from certifying unrelated claims (e.g., `"Build an AI chatbot"` on quote `"Build a contact form"`) and ensures user edits invalidate prior evidence both in `editRecord` and inside `compileBrief`.
2. **Interactive Scope Collision Lab**: Demonstrates Option A vs Option B behavior on the *same* customer task using safe, pre-defined React workflow primitives (`form`, `calendar`, `catalogue`, `checkout`, `booking_confirmation`, `dashboard`, `role_interaction`, `approval_workflow`) with workflow steps, required components, data needs, integrations, responsibilities, and complexity trade-offs.
3. **Definition-of-Done (Given–When–Then) Compiler**: Generates proposed observable acceptance conditions linked 1:1 to requirement IDs, flags untestable items blocked by open decisions, marks dependent conditions `REQUIRES REVIEW` on edits, and compiles approved criteria into the final brief.
4. **Live Adversarial Break Me Reliability Suite**: Executes 11 real attack and regression tests live against the verification pipeline (including semantic mismatch, numeric inflation, actor flips, conflicting replies, stale edits, hypothetical leaks, and cyclic graphs).

## 7. Architecture Diagram

```mermaid
flowchart TD
    U["Client Request + Follow-up Replies"] --> R["Local Vagueness Radar + Optional PII Masking (< 5ms)"]
    R -->|Online Mode| API["POST /api/extract (Serverless Proxy + Gemini Structured JSON)"]
    R -->|Offline / Timeout / Cancel / Fallback| FB["Deterministic Offline Extractor"]
    API -->|Schema Validated| G["Evidence Gates 1-4 + Semantic/Numeric/Actor Guard"]
    FB --> G
    G -->|Blocked / Mismatched| Q["Gate Receipt Quarantine"]
    G -->|Accepted Records| DAG["Adaptive Decision DAG Builder & Cycle Validator"]
    G -->|Accepted Records| DOD["Given-When-Then DoD Compiler"]
    U --> SIM["Scope Collision Lab (Safe Predefined Primitives)"]
    DAG --> RANK["Greedy Marginal-Coverage Question Ranker (P0/P1/P2)"]
    RANK --> BRIEF["Invariant-Enforced Brief & Checklist Compiler"]
    DOD --> BRIEF
    G --> READ["6-Axis Heuristic Readiness Meter"]
    RANK --> READ
```

## 8. End-to-End Workflow

1. **Paste & Scan**: Paste client text on Screen 0 (Vagueness Radar highlights fuzzy terms locally as you type).
2. **Analyze**: Click **Mark it up** (up to 1 structured `/api/extract` call within a 12s AbortController budget, auto-falling back cleanly) or **Local-only analysis**.
3. **Verify Evidence**: Inspect confirmed, unclear, missing, and excluded records alongside verbatim spans and Margin Notes. Edit or hold dubious items.
4. **Simulate Collisions**: Open **Scope Lab (`2`)** to compare interactive A vs B workflows for ambiguous phrases and queue a proposal without mutating confirmed scope.
5. **Compress & Patch Clarifications**: Open **Questions (`3`)**, copy the prioritized WhatsApp/Email/Markdown questions, record explicit answers or paste a client reply into the Delta-Patcher, and approve valid updates (`src_reply_N`).
6. **Review DoD & Export**: Open **Brief (`4`)**, review/approve Given–When–Then acceptance conditions, update implementation checklist checkboxes, edit brief text if needed, and copy/download `.md` / `.txt` or Print/PDF.

## 9. Technology Stack

- **Frontend**: React 18, TypeScript (strict mode), Vite 6, Tailwind CSS, `lucide-react`
- **Validation**: `zod` (runtime API, LLM schema, and `localStorage` snapshot validation)
- **Backend Proxy**: Single Vercel Serverless Web Function (`api/extract.ts`) calling Google Gemini `v1beta` `generateContent` JSON schema endpoint
- **Testing & QA**: Vitest (`tests/engine.test.ts`), custom 52-case benchmark runner (`scripts/run-benchmark.ts`), hostile QA suite (`scripts/phase3-qa.ts`)

## 10. Evidence Verification Explained

1. **Gate 0 & 1A (Structural & Hypothetical Firewall)**: Rejects malformed schemas, duplicate IDs, prompt-injection patterns in statements/quotes/enclosing clauses, and any object tagged `hypothetical: true`.
2. **Gate 1B (Exact Substring & Offset Recomputation)**: Verifies `source_quote` verbatim against the un-normalized source string via `indexOf`; quarantines missing substrings and ambiguous repeated substrings (`occurrences.length > 1`).
3. **Gate 2 (Conservative Semantic Guard)**: Checks domain feature/entity consistency, action verbs, numeric quantities, actor/responsibility binding (`client` vs `builder`), negation polarity, tentative modality, conditional phrasing, unresolved alternatives, relative timing, unsupported specificity, and cross-record contradictions. Model-reported `supports_claim` can only downgrade (`no` -> quarantine, `partial` -> unclear), never override deterministic blocks.
4. **Gate 3 & 4 (Human Lock & Compiler Invariants)**: Editing any requirement clears `verified`, sets `evidence_valid: false`, resets status to `unclear`, and logs revision history. Manual builder approval sets `Builder-Approved [Awaiting Client]` rather than misrepresenting builder guesses as client evidence.

## 11. Dependency Graph & Greedy Marginal-Coverage Ranking

- Decisions form a validated Directed Acyclic Graph (`validateDecisionGraph` rejects cycles, duplicate IDs, dangling parents, and non-positive weights using 3-color DFS on plain TypeScript adjacency lists).
- Domain pruning suppresses irrelevant payment/authentication nodes on unrelated static brochure requests.
- Unsuppressed candidate questions are ranked via **Greedy Marginal-Coverage Selection**:
  `marginalScore(q) = SUM(remainingImportance[d] * relevance[q, d]) / effort[q]`
- After picking each question, remaining uncertainty on touched decisions is discounted (`remaining *= max(0.05, 1 - 0.85 * rel)`), prioritizing questions that cover remaining unresolved scope while **never** marking a decision resolved merely by asking about it.
- **P0 criticality** reflects decision impact (`importance >= 5` or unlocking blocked child decisions), not list index.

## 12. Local Setup & Environment Variables

```bash
npm install
cp .env.example .env.local
```

Configure server-only environment variables in `.env.local` (for local Vite dev proxy) or Vercel Project Settings:

| Variable | Required | Purpose | Client-Exposed? |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional | Google Gemini API key for `/api/extract` | **Never** (server-only) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` (`models/` prefix normalized) | **Never** (server-only) |

Start local development:

```bash
npm run dev
```

Run checks:

```bash
npm run typecheck
npm test
npm run benchmark
npm run build
node --experimental-strip-types scripts/phase3-qa.ts
```

## 13. Offline Mode

BriefReady works **without `GEMINI_API_KEY`**. Either leave `GEMINI_API_KEY` unset (which returns `{ fallback: true, reason: "no_api_key" }` safely to switch to the deterministic extractor) or click **Local-only analysis** on Screen 0, which performs 100% local extraction, gating, Scope Collision simulation, DAG ranking, DoD compilation, and export with zero network requests.

## 14. GitHub-to-Vercel Deployment

See [DEPLOYMENT.md](file:///c:/Users/prajw/OneDrive/Desktop/Codeastra/DEPLOYMENT.md) for step-by-step Linux Vercel settings (`vite` preset, `npm run build`, `dist` output, server-only `GEMINI_API_KEY` / `GEMINI_MODEL`).

## 15. Actual Testing & Benchmark Results

See [TEST_REPORT.md](file:///c:/Users/prajw/OneDrive/Desktop/Codeastra/TEST_REPORT.md) for measured results from the latest verified run:
- TypeScript (`tsc --noEmit`): **0 errors**
- Unit & Regression Tests (`vitest run`): **53/53 passed**
- Deterministic Benchmark (`scripts/run-benchmark.ts`): **52/52 passed (100.0%)**
- Break Me Live Reliability Suite: **11/11 passed**
- Hostile & Security QA (`scripts/phase3-qa.ts`): **10/10 hostile inputs**, **6/6 failure injections**, **0 security/localhost leaks** in built bundle
- Production bundle (`vite build`): `dist/index.html` (`0.83 kB`), main JS (`421.37 kB` / `117.79 kB` gzip) + lazy chunks (`GateReceiptDrawer` `3.49 kB`, `BreakMePanel` `5.56 kB`), CSS (`22.44 kB` / `5.84 kB` gzip).

## 16. Security & Privacy Considerations

- `GEMINI_API_KEY` and `GEMINI_MODEL` reside strictly in server-side Node env (`api/extract.ts`, `vite.config.ts` `loadEnv` middleware only) and are never bundled into `dist/`.
- Client inputs are capped at 8,000 characters and wrapped inside `<client_request>` XML delimiters; no `dangerouslySetInnerHTML` or `eval` is used anywhere.
- Optional PII masking redacts emails, phone numbers, and monetary amounts before calling `/api/extract` and restores them locally.
- Request bodies are never logged and raw upstream errors are never echoed.
- **Limitations Disclosure**: BriefReady does **not** claim zero-data-retention (when online mode is used, masked/unmasked prompt text is processed under Google's Gemini API terms), nor does it guarantee legal contract enforceability or full natural-language semantic entailment.

## 17. Known Limitations

- Conservative deterministic claim-to-evidence validation relies on curated domain concepts, quantities, actors, actions, negation, and modality patterns; subtle paraphrased contradictions outside those rules are flagged as uncertain or require human review rather than claiming general NLI entailment.
- In-memory rate limiting in `api/extract.ts` (30 requests/min/IP, bounded to 1,000 buckets) protects warm serverless containers per instance but is not shared across distributed Vercel instances.
- Heuristic readiness weights (6 axes) aid prioritization and are not a substitute for engineering estimation.

## 18. Round 1 → Round 2 Implementation Changes

- Translated the Round 1 proposal concepts into a live interactive React + TypeScript + Serverless application with deterministic fallback.
- Closed reproduced prototype gaps (Defect 1 semantic mismatch on valid quotes; Defect 2 edit invalidation + compiler invariant enforcement).
- Added canonical multi-source messages (`src_orig` vs `src_reply_N`), greedy marginal-coverage ranker, interactive Scope Collision Lab primitives, Given–When–Then DoD Compiler, and 11-attack Break Me suite.

## 19. Planned Round 3 Roadmap (Not Implemented Yet)

1. **Rework Blast Radius**: Graph-based change-impact traversal showing exact downstream deliverables, decisions, and acceptance conditions affected when a requirement shifts, with explainable dependency paths.
2. **Proof-Carrying Brief**: Portable evidence manifest pairing complete requirement provenance, canonical brief snapshots, and SHA-256 integrity verification (explicitly distinct from legal approval or semantic proof).
3. **Counterfactual Question Optimiser**: Branch-aware lookahead planning estimating how possible client answers change downstream uncertainty and prune or activate follow-up questions dynamically.

## 20. Participant, AI Disclosure & Attributions

- **Participant**: Team **PC@27** (Solo Builder) — CodeAstra India 2026
- **AI-Assisted Development Disclosure**: Developed with coding and architecture assistance from Google Antigravity and Google Gemini (`v1beta` structured extraction API used at runtime when `GEMINI_API_KEY` is configured).
- **Open-Source Stack**: React, Vite, TypeScript, Tailwind CSS, Zod, Vitest, Lucide Icons (`lucide-react`).
- **Public Deployment Link**: Pending Vercel deployment from repository (not claimed live until deployed and verified).
