# BriefReady — Changelog (Round 1 → Round 2 → Round 3)

## Round 3 Final Refinement (`main`)
- **`src/engine/counterfactual.ts`**: Replaced position-based option assumptions and unconditional `targetCategory === "features"` / fixed ID pruning with validated answer-specific semantic rules, enforced explicit non-resolution (`resolvesTarget: false`) on `Other` and `Not decided`, and implemented an iterative greedy marginal-coverage selection loop that discounts covered decisions and downstream child uncertainty after each pick.
- **`src/engine/blastRadius.ts` & `src/components/BlastRadiusSection.tsx`**: Eliminated silent depth/graph truncation by tracking `truncated`, `maxDepthApplied`, `truncatedNodeIds`, and `truncatedNodeCount` in `BlastRadiusReport` (and Change Intelligence Markdown reports) plus adding explicit UI truncation notices with `Expand full depth (12 hops)` and `Show all nodes` toggles.
- **`src/engine/fallback.ts`, `src/engine/contradictions.ts`, `src/engine/recovery.ts`**: Expanded cross-domain negation targets, deliverable nouns (legal/CRM/CMS/intake), and non-restaurant contradiction concepts (`roles_permissions`, `notifications`, `inventory_cms`).
- **`src/components/GuidedStepperBar.tsx`, `src/components/ClarificationTreeView.tsx`, `src/App.tsx`**: Improved plain-English Guided Mode labels, added an inline bottom step progression footer (`Step 1 of 5` + `Continue to Step N`), blocked ambiguous `"Not sure"`/`"Other"` entries in the DAG resolver, and added 4 regression tests in `tests/round3.test.ts` (total 73/73 passing).

## Round 3 Core Build (`1d27d5d` .. `f7b1aec`)

### Phase 1 — Semantic Evidence Firewall & Proof-Carrying Brief (`1d27d5d`)
- Added `src/engine/recovery.ts`: clause/contrastive segmentation preventing period negation bleed plus 7-step deterministic evidence recovery (modifier separation, punctuation trimming, unique-context repeated-quote disambiguation).
- Added `src/engine/contradictions.ts`: cross-message conflict classification (`explicit_replacement`, `conflicting_instruction`, `clarification`, `unresolved_contradiction`) across `src_orig` and `src_reply_N`.
- Added `src/engine/manifest.ts`: deterministic canonical JSON (`canonicalStringify`) + Web Crypto SHA-256 Proof-Carrying Brief manifest generator and tamper verifier (`briefready-manifest-v1`).
- Upgraded `src/engine/schema.ts` with `WorkspaceSnapshotSchema` `v3` and `migrateWorkspaceSnapshot` (migrating Round 2 `v2` snapshots cleanly).

### Phase 2 — Rework Blast Radius & Advanced Scope Time Machine (`692c93b`)
- Added `src/engine/projectGraph.ts`: heterogeneous project dependency graph (`9` node types, `8` typed edges) distinguishing `source_supported`, `rule_inferred`, and `user_defined` provenance plus 3-color DFS cycle detection.
- Added `src/engine/blastRadius.ts`: cycle-safe BFS direct/indirect impact calculation, non-mutating `simulateScopeChange` preview, idempotent `applyScopeChange`, and Markdown Change Intelligence Report exporter.
- Upgraded `src/engine/timeline.ts`: field-level snapshot diffing (`diffTimelineSnapshots`) and non-destructive version restoration (`restoreTimelineSnapshot`).

### Phase 3 — Counterfactual Clarification Optimiser (`587f1ef`)
- Added `src/engine/counterfactual.ts`: branch-aware lookahead simulation (`A / B / Not decided / Other`) over bounded depth with uniform heuristic priors, calculating downstream activated/pruned decisions without modifying scope.
- Integrated counterfactual ranking into `src/engine/auction.ts`.

### Phase 4 & 5 — Dual-Mode Intelligence Studio, Visualisations & QA (`9846fcf`+)
- Added **Guided Mode** (5-step flow + dynamic Next Best Action pill) alongside **Expert Mode** sharing unified state.
- Built `EvidencePassportPanel.tsx`, `ConflictResolutionPanel.tsx`, `ManifestVerifierModal.tsx`, `BlastRadiusSection.tsx` (SVG graph + simulator), `TimeMachineDiffPanel.tsx`, `ClarificationTreeView.tsx`, and `GuidedStepperBar.tsx`.
- Lazy-loaded secondary workspaces (`OverviewSection`, `BlastRadiusSection`, `ScopeLabTab`, `BreakMePanel`).
- Verified 69/69 Vitest tests, 52/52 benchmark, 12/12 unseen domain script, Phase 3 hostile/security QA, and Desktop + Mobile Browser E2E.

---

## Round 2 Baseline (`159e619`)
- Implemented Intelligence Studio UI, Evidence-Locked Compiler Defect 1 & 2 fixes, Interactive Scope Collision Lab, Given–When–Then DoD Compiler, Assumption Auction, Silent Assumption Detector, Scope Time Machine Lite, and Vercel ESM bundle packaging (`src/server/extract.ts` → `api/extract.js`).

## Round 1 Proposal
- Defined the 3 core pre-development innovations: Evidence-Locked Requirement Compiler, Parallel Scope Simulator, and Clarification Compression Engine.
