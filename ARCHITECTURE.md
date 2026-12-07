# BriefReady — Architecture Overview

## Core Separation of Concerns

BriefReady enforces an **untrusted-extraction vs deterministic-verification** boundary:

1. **Untrusted Extraction Layer (`api/extract.ts`, `src/engine/fallback.ts`)**
   - Online mode calls Google Gemini `v1beta` (`generateContent`) at most once per analysis (+ at most 1 JSON repair inside a strict 12-second `AbortController` budget).
   - Output is bounded and validated strictly by `LlmExtractionSchema` (`records` max 25, `ambiguity_candidates` max 20, optional `proposed_decisions` max 12, `candidate_questions` max 12, `hypothetical_branches` max 4).
   - Never generates the final brief text directly.

2. **Deterministic Verification & Compiler Layer (`src/engine/gate.ts`, `src/engine/compile.ts`, `src/engine/dod.ts`)**
   - `runGates` checks structural validity, unique IDs, prompt injection on quotes & enclosing clauses, exact un-normalized `indexOf` substring matching, semantic entity/action/numeric/actor consistency, negation scope, tentative/conditional/alternative modality, and cross-record contradictions.
   - `editRecord` invalidates prior evidence, marks `stale_evidence: true`, resets `status: "unclear"`, and appends `edit_history`.
   - `compileBrief` re-enforces `isEligibleForConfirmedBrief` invariants independently of UI state.
   - `compileAcceptanceConditions` builds requirement-linked Given–When–Then acceptance specs, flags untestable items, and sets `needsReview: true` whenever linked requirements change.

3. **Canonical Multi-Source & Delta-Patching Layer (`src/engine/patch.ts`, `src/App.tsx`)**
   - Original requests live in `src_orig`; client follow-up replies live in `src_reply_1..N`.
   - `reply_offsets` only annotate the corresponding reply `SourceMessage` in `PaperDocumentPane`, preventing reply offsets from highlighting unrelated characters in the original request.
   - Changes require explicit user approval (`Propose -> Approve / Reject`).

4. **Adaptive Planning, Auction & Assumption Control (`src/engine/graph.ts`, `src/engine/rank.ts`, `src/engine/auction.ts`, `src/engine/assumptions.ts`, `src/engine/timeline.ts`, `src/engine/readiness.ts`, `src/engine/simulator.ts`)**
   - Plain TypeScript adjacency-list DAG with 3-color DFS cycle detection and duplicate/invalid-parent rejection.
   - Domain relevance pruning removes payment/auth questions for unrelated static sites.
   - Greedy marginal-coverage ranking discounts covered uncertainty iteratively without falsely resolving decisions.
   - **Assumption Auction** selects the top `k` marginal-gain questions under a user-chosen question limit while highlighting uncovered critical decisions.
   - **Silent Assumption Detector** flags unstated implementation risks separately from Confirmed Scope and explicit exclusions without duplicating existing questions.
   - **Scope Time Machine Lite** records bounded read-only workspace snapshots (`MAX_TIMELINE_SNAPSHOTS = 20`).
   - **Scope Collision Lab** maps ambiguous phrases to pre-built, zero-eval React workflow primitives.
