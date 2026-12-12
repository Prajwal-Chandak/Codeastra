# BriefReady — Intelligence Studio

> **Clarity before code.**
> *(Tagline: Don't build on assumptions. Build on clarity.)*

**Live Application:** [https://briefready-beta-seven.vercel.app/](https://briefready-beta-seven.vercel.app/)
**Public Repository:** [https://github.com/Prajwal-Chandak/Codeastra](https://github.com/Prajwal-Chandak/Codeastra)

BriefReady is a deterministic-first **requirement intelligence and scope verification studio** built for **CodeAstra India 2026** (Team **PC@27**, solo builder). Rather than summarizing vague client chats with an unguarded LLM, BriefReady anchors every extracted claim to verbatim source spans, runs a clause-level Semantic Evidence Firewall, isolates hypothetical scope collisions, detects downstream rework blast radius before code changes, optimizes client clarification budgets with counterfactual lookahead, and exports SHA-256 **Proof-Carrying Brief Manifests**.

---

## 1. Problem & Target Users

Freelance engineers, solo builders, and boutique software teams regularly receive unstructured project requests over WhatsApp or email (*"We need a modern restaurant website with online ordering. It should be simple and ready ASAP."*). Standard AI summaries turn unstated assumptions (*"modern"*, *"ASAP"*, silent logins/gateways) into confident project briefs—causing rework, missed expectations, and deadline disputes.

BriefReady enables **zero-login, browser-first** requirement verification across:
- **Freelancers & Solo Engineers** translating client chats into verifiable, client-agreed project scopes.
- **Small Agencies & Technical Leads** preventing mid-sprint rework and auditing follow-up scope changes.

---

## 2. Dual Complementary Modes (Shared Live State)

Judges and new users land directly in **Screen 0 Intake** (zero login/onboarding):

- **Guided Mode (Default)**: A 5-step progression bar (*1. Inspect Request & Conflicts → 2. Explore Scope Ambiguities → 3. Select Best Clarifications → 4. Review Acceptance Criteria → 5. Verify & Export Brief*) plus a dynamic **Next Best Action** indicator driven directly by unresolved blockers.
- **Expert Mode (One-Click Toggle)**: Exposes the full 8-panel Intelligence Studio (`Overview & Time Machine`, `Evidence Review`, `Scope Lab`, `Clarifications`, `Acceptance`, `Blast Radius`, `Final Brief`, `Reliability Lab`), collapsible/resizable panels, keyboard shortcuts (`1`–`8`), and `Ctrl/Cmd + K` Command Palette—sharing **one canonical workspace state**.

---

## 3. Core Flagship Capabilities (Round 3 Complete)

### Improvement 1 — Proof-Carrying Brief & Semantic Evidence Firewall
- **Clause-Level Semantic Firewall & 7-Step Recovery** ([`src/engine/recovery.ts`](src/engine/recovery.ts), [`src/engine/gate.ts`](src/engine/gate.ts)): Stops trailing-period sentence bleed so *"Customers should be able to view our menu. We don't need customer accounts."* keeps menu viewing `CONFIRMED` while isolating accounts as `EXCLUDED`. Separates vague modifiers (*"modern"*) from concrete deliverables (`website`) and resolves repeated quotes only when context uniquely matches.
- **Cross-Message Contradiction Intelligence** ([`src/engine/contradictions.ts`](src/engine/contradictions.ts), [`src/components/ConflictResolutionPanel.tsx`](src/components/ConflictResolutionPanel.tsx)): Compares initial messages (`src_orig`) against follow-up replies (`src_reply_N`), flagging reversals (e.g., `"We do not need online payments."` → `"Actually we now want UPI payments"`) with explicit **Accept Replacement (Supersede Prior)**, **Keep Original**, or **Flag Clarification Needed** actions.
- **Interactive Evidence Passport & Proof-Carrying Manifest** ([`src/engine/manifest.ts`](src/engine/manifest.ts), [`src/components/ManifestVerifierModal.tsx`](src/components/ManifestVerifierModal.tsx)): Generates canonical JSON + Web Crypto `SHA-256` digests (`briefready-manifest-v1`) with source redaction controls, local tamper detection, and an explicit trust notice clarifying that SHA-256 detects tampering—not legal client signature or authorship.

### Improvement 2 — Rework Blast Radius & Scope Change Intelligence
- **Dynamic Typed Project Dependency Graph** ([`src/engine/projectGraph.ts`](src/engine/projectGraph.ts)): Connects `deliverable`, `requirement`, `feature`, `constraint`, `decision`, `question`, `integration`, `responsibility`, and `acceptance` nodes via 8 typed edges (`DEPENDS_ON`, `ENABLES`, `BLOCKS`, `CONFLICTS_WITH`, `REQUIRES_CLARIFICATION`, `REQUIRES_REVALIDATION`, `TESTED_BY`, `SUPERSEDES`), separating `source_supported`, `rule_inferred`, and `user_defined` provenance.
- **Interactive Blast Radius Simulator** ([`src/engine/blastRadius.ts`](src/engine/blastRadius.ts), [`src/components/BlastRadiusSection.tsx`](src/components/BlastRadiusSection.tsx)): Cycle-safe BFS computes direct (`hop 1`) and indirect (`hop 2+`) rework paths, affected DoD criteria, and decisions requiring reconfirmation—with **non-mutating Preview**, **idempotent Apply**, and exportable Markdown **Change Intelligence Reports**.
- **Advanced Scope Time Machine** ([`src/engine/timeline.ts`](src/engine/timeline.ts), [`src/components/TimeMachineDiffPanel.tsx`](src/components/TimeMachineDiffPanel.tsx)): Compares any two immutable snapshots at field level and safely restores older baselines as new `vN+1` revisions without erasing history.

### Improvement 3 — Counterfactual Clarification Optimiser
- **Branch-Aware Lookahead Engine** ([`src/engine/counterfactual.ts`](src/engine/counterfactual.ts), [`src/engine/auction.ts`](src/engine/auction.ts), [`src/components/ClarificationTreeView.tsx`](src/components/ClarificationTreeView.tsx)): Simulates `Option A / Option B / Not decided / Other` branches using explicitly labeled conservative heuristic priors (`0.35 / 0.35 / 0.15 / 0.15`), exposing activated vs. pruned downstream decisions without contaminating confirmed scope.
- **Assumption Auction & Greedy Compression**: Optimizes bounded clarification batches (`1`, `3`, `5`, custom) and recomputes immediately when client answers arrive.

---

## 4. Architecture & Security Boundary

```mermaid
flowchart TD
    IN["Client Request + Follow-up Replies"] --> RADAR["Vagueness Radar + Optional PII Masking"]
    RADAR -->|Online Mode| API["POST /api/extract (Serverless ESM + Gemini JSON Schema)"]
    RADAR -->|Offline / Timeout / Fallback| FB["Deterministic Rule Extractor"]
    API -->|Zod Validated| GATE["Semantic Evidence Firewall & 7-Step Recovery"]
    FB --> GATE
    GATE -->|Blocked| QUAR["Gate Receipt & Break Me Reliability Lab"]
    GATE -->|Verified| CONTRA["Cross-Message Contradiction Detector"]
    GATE --> PGRAPH["Typed Project Dependency Graph"]
    CONTRA --> PGRAPH
    PGRAPH --> BLAST["Cycle-Safe BFS Blast Radius & Simulator"]
    PGRAPH --> CF["Greedy + Counterfactual Clarification Optimiser"]
    GATE --> DOD["Given-When-Then DoD Compiler"]
    CF --> BRIEF["Invariant-Locked Brief + SHA-256 Manifest"]
    DOD --> BRIEF
```

- **Server-Only Secrets**: `GEMINI_API_KEY` and `GEMINI_MODEL` exist only in server environment variables ([`src/server/extract.ts`](src/server/extract.ts) → [`api/extract.js`](api/extract.js)); client code never accesses `VITE_` secrets.
- **12s Budget + Fallback**: Every online extraction caps input at 8,000 chars (32 KB payload limit), uses a single `AbortController` call (+ at most 1 repair attempt), and falls back seamlessly to the local engine on error/rate-limit/offline mode.

---

## 5. Verification Snapshot

- **TypeScript (`npm run typecheck`)**: `0` errors
- **Vitest (`npm test`)**: `73/73` passed (`tests/engine.test.ts`: 58, `tests/round3.test.ts`: 15)
- **Benchmark (`npm run benchmark`)**: `52/52` passed (`100.0%`)
- **Unseen Real-World Evaluation (`scripts/evaluate-unseen.ts`)**: `12/12` domains passed (healthcare, edtech, B2B, bakery multi-message, legal, fitness, real estate, Hinglish, minimal, contradictory, agency, prompt-injection)
- **Hostile & Security QA (`scripts/phase3-qa.ts`)**: `10/10` hostile requests passed, `6/6` API failure injections passed, zero secret/localhost leaks in `dist/`
- **Browser E2E (`https://briefready-beta-seven.vercel.app/` & `vite preview`)**: Live `/api/extract` Gemini extraction + offline fallback + all 3 Round 3 improvements verified across Desktop (`1280×800`) and Mobile (`390×844`) with zero console errors

See [TEST_REPORT.md](TEST_REPORT.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [ALGORITHMS.md](ALGORITHMS.md) for complete evidence and honest engineering limitations.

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

---

## 7. Acknowledgements & License

- Built independently by **Prajwal Chandak** (`Team PC@27`) for CodeAstra India 2026.
- Open-source libraries: React 18, TypeScript, Vite, Tailwind CSS, Zod, Vitest, Lucide React.
- Built with AI engineering assistance during architecture, coding, and testing; all logic verified deterministically in-repo.
