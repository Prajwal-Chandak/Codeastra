# BriefReady — Algorithms & Invariants Specification

## 1. Proposition Decomposition, Localized Negation & Evidence Recovery (`src/engine/semantics.ts`, `src/engine/recovery.ts`)

### Localized Proposition & Negation Scope
- `segmentClauses(text)` segments sentence/contrastive boundaries cleanly (`round3.test.ts`), while `decomposePropositions(text)` decomposes conditional (`if`, `unless`, `provided that`, `except`), contrastive (`but`, `, actually`, `, instead`), and leading `If ..., ...` structures into typed propositions with exact `[start, end]` offsets, inherited subjects across elided predicates (`Payments ... but are mandatory`), and parent-condition dependency links.
- `analyzeNegationScope(propText)` evaluates negation strictly within a single proposition, distinguishing single exclusions (`polarity: "excluded"`) from double negations (`cannot ... without`, `do not skip`, `not optional` -> `polarity: "required"`, `DOUBLE_NEGATION`).
- `areComplementaryConditionalPair(a, b)` prevents disjoint scoped partitions (`"for free events"` vs `"for paid workshops"`) or paired conditional exclusions from triggering false contradictions.

### Evidence Recovery Before Quarantine
When Gate 1 or Gate 2 encounters `"quote not found in original"`, `"ambiguous quote"`, `"vague aesthetic phrase cannot establish page count"`, or `"mixed_proposition_scope"`, `attemptEvidenceRecovery` checks deterministically:
1. Vague modifier stripping (`"modern website for our restaurant"` → `"website for our restaurant"`, re-categorized out of `scope_pages`).
2. Mixed-polarity proposition narrowing (`findBestAlignedProposition` selects a uniquely matching verbatim conditional/positive sub-clause inside an over-broad whole-sentence quote while preserving `"if ..."` / `"unless ..."` conditionality).
3. Context disambiguation over repeated substring occurrences using non-generic statement tokens—succeeding **only** if a unique winner emerges.
4. Trailing/leading punctuation trimming when `indexOf` finds a unique substring match.
Every failure retains quarantine visibility.

---

## 2. Canonical Manifests & Handover Capsules (`src/engine/manifest.ts`, `src/engine/capsule.ts`)

1. Sort all object keys recursively via `canonicalStringify`, preserving array element order and omitting `undefined` keys.
2. Hash UTF-8 bytes of the payload via `crypto.subtle.digest("SHA-256", bytes)`.
3. For Proof-Carrying Manifests (`briefready-manifest-v1`), `verifyEvidenceManifest` validates `EvidenceManifestSchema`, recomputes digests against embedded/reference digests, and re-verifies source offsets.
4. For Project Handover Capsules (`briefready-capsule-v1`), `inspectAndValidateCapsuleImport` enforces a `1,500,000`-byte ceiling, scans against leaked secret patterns before validation, verifies SHA-256 integrity if present, and safely migrates legacy `v2/v3` workspace JSON via `migrateWorkspaceSnapshot`.

---

## 3. Cycle-Safe Rework Blast Radius BFS (`src/engine/projectGraph.ts`, `src/engine/blastRadius.ts`)

Given heterogeneous graph $G = (V, E)$:
- Impact propagation adjacency adds forward edges (`ENABLES`, `BLOCKS`, `TESTED_BY`, `REQUIRES_CLARIFICATION`, `REQUIRES_REVALIDATION`, `CONFLICTS_WITH`, `SUPERSEDES`, and `DEPENDS_ON` from feature to integration) plus reverse `DEPENDS_ON` edges (changing $A$ affects dependent $B$).
- Bounded BFS (`maxDepth = 4` default, expandable to `12`) tracks a `visited` set per trigger node so cyclic graphs (`detectProjectGraphCycles` via 3-color DFS) never loop indefinitely (`cycleDetected: true`), and records `truncated`, `maxDepthApplied`, `truncatedNodeCount`, and `truncatedNodeIds` whenever any neighbors exceed depth ceiling.
- Items at `hop === 1` are reported as `directImpacts`; `hop >= 2` as `indirectImpacts`, each carrying shortest human-readable `dependencyPath` and edge provenance.

---

## 4. Counterfactual Clarification Optimiser (`src/engine/rank.ts`, `src/engine/counterfactual.ts`, `src/engine/auction.ts`)

### Iterative Greedy Marginal Coverage
Over unresolved DAG nodes $U$:
$$\text{Gain}(q) = \frac{\sum_{d \in U} \text{remaining}[d] \cdot \text{relevance}[q, d]}{\text{effort}[q]}, \quad \text{effort}[q] > 0$$
Selecting $q^*$ discounts remaining uncertainty without falsely marking $d$ resolved:
$$\text{remaining}'[d] = \text{remaining}[d] \cdot \max\bigl(0.05,\; 1 - 0.85 \cdot \text{relevance}[q^*, d]\bigr)$$

### Semantic Counterfactual Lookahead
For each question $q$, `simulateQuestionBranches` evaluates 4 branches (`A`, `B`, `Not decided`, `Other`) using semantic consequence rules (`evalBranchConsequences`) anchored to option meaning rather than A/B card order, using uniform heuristic priors $w = [0.35, 0.35, 0.15, 0.15]$. `Not decided` and `Other` enforce `resolvesTarget: false` so deferred answers never inflate decision resolution or readiness.

---

## 5. Scope Stress Test & Negotiation Dependency Check (`src/engine/stressTest.ts`, `src/engine/negotiation.ts`)

- **Constraint Compatibility Analysis**: Compares `budgetTier`, `timelineTarget`, `teamSize`, `hostingTier`, `complianceNeed`, and `concurrencyExpectation` against detected scope complexity (integrations, auth/payments/RBAC, timeline cues, conditional flags) to classify `conflict`, `risk`, `insufficient_info`, or `compatible` per axis—never fabricating dollar costs or build-hour estimates.
- **Dependency-Aware Negotiation Tiers**: Builds `Essential Launch`, `Balanced Delivery`, and `Complete Vision`, checking forward/reverse project dependency edges so deferring any confirmed mandatory requirement—or a dependency target of an included requirement—sets `requiresClientApproval: true` and appends explicit `mandatoryDependencyWarnings`.

---

## 6. 11-Operator Requirement Mutation Lab (`src/engine/mutationLab.ts`)

Evaluates up to `maxRecords` active non-missing requirements across applicable operators among 11 classes (`negation_reversal`, `mandatory_to_optional`, `optional_to_mandatory`, `actor_substitution`, `permission_expansion`, `permission_restriction`, `boundary_condition`, `quantity_modification`, `condition_removal`, `timing_modification`, `exception_removal`):
- Classifies each mutant conservatively against verified scope as `contradicted`, `allowed`, or `undetermined` (`evaluatedCount == contradictedCount + allowedCount + undeterminedCount`).
- Cross-checks linked non-rejected Given–When–Then Acceptance Conditions (`approved` prioritized when present) to flag `acceptanceCoverageGap: true` alongside a non-mutating proposed `suggestedDoD`.

---

## 7. 6-Axis Heuristic Readiness (`src/engine/readiness.ts`)

Axes: `scope_pages`, `features`, `content_owner`, `design`, `timeline`, `definition_of_done`:
- Confirmed (`verified`, valid evidence, not stale, no open caveats) = `1.0` (`0.65` partial when mixed with caveats)
- Explicit Not Applicable (`resolution.kind === "not_applicable"`) = `1.0`
- Unclear = `0.35`, Missing = `0.0`
- Score = $\text{round}\bigl((\sum \text{weights} / 6) \times 100\bigr)$
- **Invariant**: `"Ready to Build"` is structurally forbidden while `unresolvedP0Count > 0`, `suppressedCriticalCount > 0`, or `unresolvedConflictCount > 0`.
