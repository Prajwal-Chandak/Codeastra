# BriefReady — Round 3 Architecture

## Architectural Principle: Untrusted Extraction vs Deterministic Verification

BriefReady enforces an absolute trust boundary between **candidate extraction** (LLM or local regex heuristics) and **scope verification, graph planning, simulation, and compilation**:

1. **Untrusted Extraction Layer (`src/server/extract.ts` → `api/extract.js`, `src/engine/fallback.ts`)**
   - At most 1 `/api/extract` call per analysis (+ max 1 JSON repair inside a 12s `AbortController` ceiling).
   - Output is bounded and validated strictly by `LlmExtractionSchema` ([`src/engine/schema.ts`](src/engine/schema.ts)).
   - Never emits final briefs or alters confirmation invariants.

2. **Semantic Evidence Firewall & Cross-Message Layer (`src/engine/recovery.ts`, `src/engine/gate.ts`, `src/engine/contradictions.ts`, `src/engine/manifest.ts`)**
   - `segmentClauses` & `getClauseAround`: sentence/contrastive-comma boundaries prevent period bleed during negation checks.
   - `attemptEvidenceRecovery`: deterministic 7-step recovery trims trailing punctuation/vague modifiers or resolves uniquely matching repeated-quote context without manufacturing text.
   - `runGates`: checks unique IDs, prompt injection heuristics, un-normalized `indexOf` offsets, domain entity/action/numeric/actor alignment, negation, modality (`TENTATIVE`/`CONDITIONAL`/`ALTERNATIVE`), and internal contradictions. Self-reported `supports_claim: "yes"` can only be downgraded, never bypass a deterministic block.
   - `editRecord` & `confirmRecord`: user modifications invalidate prior quotations (`stale_evidence: true`, `status: "unclear"`). Builder-approved modified/proposed items receive `approval_state: "builder_approved"` cleanly separated from `client_confirmed`.
   - `analyzeCrossMessageReply` & `resolveCrossMessageConflict`: detects polar reversals across `src_orig` and `src_reply_N`, preserving full supersession provenance.
   - `buildEvidenceManifest` & `verifyEvidenceManifest`: Web Crypto SHA-256 digests over recursively sorted canonical JSON (`briefready-manifest-v1`).

3. **Project Graph, Rework Blast Radius & Time Machine (`src/engine/graph.ts`, `src/engine/projectGraph.ts`, `src/engine/blastRadius.ts`, `src/engine/timeline.ts`)**
   - Heterogeneous typed graph connecting `requirement`, `deliverable`, `feature`, `constraint`, `decision`, `question`, `integration`, `responsibility`, and `acceptance` nodes via 8 directed edge types.
   - Cycle-safe BFS blast radius simulation supports pure non-mutating previews, idempotent application, DoD `needsReview` flagging, decision reopening (`findAffectedDecisionIds`), and exportable Markdown reports.
   - `diffTimelineSnapshots` and `restoreTimelineSnapshot` provide field-level diffs and non-destructive baseline restoration.

4. **Clarification Optimiser & Assumption Control (`src/engine/rank.ts`, `src/engine/counterfactual.ts`, `src/engine/auction.ts`, `src/engine/assumptions.ts`)**
   - Combines greedy marginal-coverage selection with bounded depth lookahead across `A / B / Not decided / Other` branches using explicitly uniform heuristic priors.
   - Never leaks simulated lookahead branches into confirmed records.

5. **Presentation & State Continuity (`src/App.tsx`, `src/components/`)**
   - Dual **Guided Mode** (5-step flow + Next Best Action) and **Expert Mode** share one live React state tree persisted optionally under versioned Zod schema `v3` (`migrateWorkspaceSnapshot` migrates Round 2 `v2` drafts seamlessly).
   - Heavy secondary workspaces (`OverviewSection`, `BlastRadiusSection`, `ScopeLabTab`, `BreakMePanel`) load via React lazy boundaries.
