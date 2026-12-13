# BriefReady — Intelligence Studio

> **Clarity before code.**
> *(Tagline: Don't build on assumptions. Build on clarity.)*

**Live Application:** [https://briefready-beta-seven.vercel.app/](https://briefready-beta-seven.vercel.app/)
**Public Repository:** [https://github.com/Prajwal-Chandak/Codeastra](https://github.com/Prajwal-Chandak/Codeastra)

BriefReady is a deterministic-first **requirement intelligence and scope verification studio** built for **CodeAstra India 2026** (Team **PC@27**, solo builder). Rather than summarizing vague client chats with an unguarded LLM, BriefReady anchors every extracted claim to verbatim source spans, runs a clause-level Semantic Evidence Firewall, isolates hypothetical scope collisions, detects downstream rework blast radius before code changes, stress-tests constraint feasibility, mutation-tests requirement clarity, optimizes client clarification budgets with counterfactual lookahead, aligns delivery tiers and stakeholder viewpoints, and exports SHA-256 **Proof-Carrying Brief Manifests** and portable **Project Handover Capsules**.

---

## 1. Problem & Target Users

Freelance engineers, solo builders, and boutique software teams regularly receive unstructured project requests over WhatsApp or email (*"We need a modern restaurant website with online ordering. It should be simple and ready ASAP."*). Standard AI summaries turn unstated assumptions (*"modern"*, *"ASAP"*, silent logins/gateways) into confident project briefs—causing rework, missed expectations, and deadline disputes.

BriefReady enables **zero-login, browser-first** requirement verification across:
- **Freelancers & Solo Engineers** translating client chats into verifiable, client-agreed project scopes.
- **Small Agencies & Technical Leads** preventing mid-sprint rework, stress-testing client constraints, negotiating MVP packages, and auditing follow-up scope changes.

---

## 2. Dual Complementary Modes (Shared Live State)

Judges and new users land directly in **Screen 0 Intake** (zero login/onboarding), with instant sample loaders, PII redaction toggle, and **Import Capsule** entry point:

- **Guided Mode (Default)**: A progressive **6-stage journey** (*1. Project Summary → 2. Understood Scope → 3. Potential Problems → 4. Important Questions → 5. Plan Project → 6. Verified Brief*) with expandable details, contextual Back/Continue navigation, interactive Product Tour modal, and a dynamic **Next Best Action** pill driven directly by unresolved blockers.
- **Expert Mode (One-Click Toggle)**: Exposes the purpose-grouped **11-panel Intelligence Studio** across collapsible Source Document, Workspace, and Evidence Inspector panes, keyboard shortcuts (`1`–`8`), and `Ctrl/Cmd + K` Command Palette—sharing **one canonical workspace state**:
  - **Understand**: `Overview` (Time Machine Diff & Restore), `Evidence Review` (Requirements, Passports, Conflicts, Silent Assumptions)
  - **Validate**: `Scope Stress Test`, `Mutation Lab`, `Reliability Lab` (Break Me + Gate Receipts)
  - **Clarify**: `Scope Lab` (Collision Simulator), `Clarifications` (Ranked Queue + Counterfactual Tree + Assumption Auction + Delta-Patcher)
  - **Plan**: `Blast Radius` (Typed Project Graph + Impact Simulator), `Negotiation` (Delivery Packages), `Acceptance` (Given–When–Then DoD Compiler)
  - **Deliver**: `Final Brief` (Editable Brief + 5-Perspective Stakeholder Translator + SHA-256 Manifest Verifier + Project Handover Capsule)

---

## 3. Core Flagship & Final Enhancement Capabilities

### Compulsory Round 3 Improvements (Preserved & Audited)
1. **Proof-Carrying Brief & Semantic Evidence Firewall** ([`src/engine/recovery.ts`](src/engine/recovery.ts), [`gate.ts`](src/engine/gate.ts), [`contradictions.ts`](src/engine/contradictions.ts), [`manifest.ts`](src/engine/manifest.ts)):
   - Clause-level negation boundary isolation (*"view our menu. We don't need customer accounts."* keeps menu `CONFIRMED` and isolates accounts as `EXCLUDED`).
   - 7-step deterministic evidence recovery without quote fabrication, cross-message contradiction intelligence across `src_orig` and `src_reply_N`, Evidence Passports, and Web Crypto `SHA-256` Proof-Carrying Brief Manifests (`briefready-manifest-v1`) with explicit trust-boundary disclosure.
2. **Rework Blast Radius & Scope Change Intelligence** ([`src/engine/projectGraph.ts`](src/engine/projectGraph.ts), [`blastRadius.ts`](src/engine/blastRadius.ts), [`timeline.ts`](src/engine/timeline.ts)):
   - Heterogeneous typed project dependency graph (`9` node types, `8` edge types) separating `source_supported`, `rule_inferred`, and `user_defined` provenance.
   - Cycle-safe BFS simulator with explicit truncation reporting (`truncated`, `maxDepthApplied`, `Expand full depth`), idempotent change application, and Advanced Scope Time Machine diff/restore (`conflicts` preserved across snapshots).
3. **Counterfactual Clarification Optimiser** ([`src/engine/counterfactual.ts`](src/engine/counterfactual.ts), [`auction.ts`](src/engine/auction.ts), [`rank.ts`](src/engine/rank.ts)):
   - Semantic answer lookahead (`Option A / Option B / Not decided / Other`), iterative greedy marginal-coverage selection preventing overlapping question redundancy, explicit non-resolution on `Other` / `Not decided`, and live Assumption Auction budgeting.

### Additional Final Product Innovations
4. **Scope Stress Test** ([`src/engine/stressTest.ts`](src/engine/stressTest.ts), [`src/components/StressTestSection.tsx`](src/components/StressTestSection.tsx)):
   - Evaluates requirement feasibility across 6 constraint dimensions (*Budget, Deadline, Team Capacity, Hosting & Infra, Security & Privacy, Performance*) against live extracted scope without inventing dollar costs or dev hours. Clearly distinguishes `conflict`, `risk`, `insufficient_info`, and `compatible` while adjusting hypothetical constraints.
5. **Requirement Mutation Laboratory** ([`src/engine/mutationLab.ts`](src/engine/mutationLab.ts), [`src/components/MutationLabSection.tsx`](src/components/MutationLabSection.tsx)):
   - Applies 11 deterministic mutation operators (`negation_reversal`, `mandatory_to_optional`, `optional_to_mandatory`, `actor_substitution`, `permission_expansion`, `permission_restriction`, `boundary_condition`, `quantity_modification`, `condition_removal`, `timing_modification`, `exception_removal`) to classify `Contradicted`, `Allowed`, or `Undetermined` cases and pinpoint Acceptance Condition coverage gaps—proposing guarding DoD checks without modifying confirmed scope.
6. **Scope Negotiation Studio** ([`src/engine/negotiation.ts`](src/engine/negotiation.ts), [`src/components/NegotiationSection.tsx`](src/components/NegotiationSection.tsx)):
   - Builds dependency-aware **Essential Launch**, **Balanced Delivery**, and **Complete Vision** tiers, blocks silent removal of mandatory items, triggers `Defers mandatory/linked scope — requires client approval` alerts when core/linked scope is deferred, and regenerates client-ready negotiation messages live on edits/renames.
7. **Client–Developer Perspective Translator** ([`src/engine/translator.ts`](src/engine/translator.ts), [`src/components/PerspectiveTranslatorPanel.tsx`](src/components/PerspectiveTranslatorPanel.tsx)):
   - Translates the shared scope across 5 views (*Client, Developer, Designer, Tester/QA, Project Manager*) inside `Final Brief` while preserving stable requirement IDs, exclusions, conditions, and unconfirmed provenance labels.
8. **Project Handover Capsule** ([`src/engine/capsule.ts`](src/engine/capsule.ts), [`src/components/CapsulePanel.tsx`](src/components/CapsulePanel.tsx)):
   - Exports/imports complete versioned workspace state (`briefready-capsule-v1`) with SHA-256 verification, privacy-redaction toggle, legacy `v2/v3` migration, secret-token filtering, size limits (`1.5 MB`), and overwrite protection (`Save Backup & Open Imported`).

---

## 4. Architecture & Security Boundary

```mermaid
flowchart TD
    IN["Client Request + Follow-up Replies"] --> RADAR["Vagueness Radar + Optional PII Masking"]
    RADAR -->|Online Mode| API["POST /api/extract (Serverless ESM + Gemini JSON Schema)"]
    RADAR -->|Offline / Timeout / Fallback| FB["Deterministic Rule Extractor"]
    API -->|Zod Validated + PII Unmasked| GATE["Semantic Evidence Firewall & 7-Step Recovery"]
    FB --> GATE
    GATE -->|Blocked| QUAR["Gate Receipt & Break Me Reliability Lab"]
    GATE -->|Verified| CONTRA["Cross-Message Contradiction Detector"]
    GATE --> PGRAPH["Typed Project Dependency Graph"]
    CONTRA --> PGRAPH
    PGRAPH --> BLAST["Cycle-Safe BFS Blast Radius & Stress Test"]
    PGRAPH --> CF["Greedy Counterfactual Optimiser & Negotiation Tiers"]
    GATE --> MUT["11-Operator Mutation Lab & DoD Compiler"]
    CF --> BRIEF["Final Brief + 5-Role Translator + SHA-256 Manifest + Handover Capsule"]
    MUT --> BRIEF
```

- **Server-Only Secrets**: `GEMINI_API_KEY` and `GEMINI_MODEL` exist only in server environment variables ([`src/server/extract.ts`](src/server/extract.ts) → [`api/extract.js`](api/extract.js)); client code never accesses `VITE_` secrets.
- **12s Budget + Fallback**: Every online extraction caps input at 8,000 chars (32 KB body ceiling), uses a single `AbortController` call (+ at most 1 repair attempt), and falls back seamlessly to the local engine on error/rate-limit/offline mode.

---

## 5. Verification Snapshot

- **TypeScript (`npm run typecheck`)**: `0` errors
- **Vitest (`npm test`)**: `102/102` passed (`tests/engine.test.ts`: 58, `tests/round3.test.ts`: 35, `tests/enhancements.test.ts`: 9)
- **Benchmark (`npm run benchmark`)**: `52/52` passed (`100.0%`)
- **Unseen Real-World Evaluation (`scripts/evaluate-unseen.ts`)**: `12/12` domains passed (`21.41 ms` avg)
- **Hostile & Security QA (`scripts/phase3-qa.ts`)**: `10/10` hostile requests, `6/6` API failure injections, `429` rate-limit verification, zero leaked keys/localhost in `src/`, `api/`, or `dist/`
- **Production Build (`npm run build`)**: Built in `7.59s` (`api/extract.js` + `1649` Vite modules)
- **Browser E2E & Deployment Note**: Verified interactive CampusConnect flow (Intake -> Evidence Passport -> Clarifications & Delta-Patcher -> Blast Radius -> Negotiation -> Final Brief & 5-Perspective Translator -> `1440×900`, `1366×768`, and `390×844` responsive layouts with `0` console errors) against `http://localhost:4173/`. A follow-up stale-criteria refresh refinement in `src/engine/dod.ts` was subsequently validated across all `102/102` automated tests and production build (`7.59s`). *(Note: `https://briefready-beta-seven.vercel.app/` serves the earlier pushed `main` commit until uploaded/pushed via GitHub/Vercel, as `git`/`gh`/`vercel` CLIs are not installed on this Windows host.)*

See [AUDIT_REPORT.md](AUDIT_REPORT.md), [TEST_REPORT.md](TEST_REPORT.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ALGORITHMS.md](ALGORITHMS.md), [USER_GUIDE.md](USER_GUIDE.md), [SECURITY.md](SECURITY.md), [CHANGELOG.md](CHANGELOG.md), [DEPLOYMENT.md](DEPLOYMENT.md), [PRODUCT_ROADMAP.md](PRODUCT_ROADMAP.md), and [ROUND3_SUBMISSION.md](ROUND3_SUBMISSION.md) for complete documentation.

---

## 6. Local Development

```bash
npm install
npm run typecheck
npm test
npm run benchmark
npm run dev
```

*(Optional API testing requires `.env` with server-only `GEMINI_API_KEY`; without it, BriefReady runs offline mode cleanly with zero setup.)*
