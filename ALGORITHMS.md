# BriefReady — Algorithms & Invariants Specification

## 1. Clause Segmentation & 7-Step Evidence Recovery (`src/engine/recovery.ts`)

### Clause Boundary Isolation
`segmentClauses(text)` splits source messages on `.`, `!`, `?`, `\n`, `;` and contrastive comma junctions (`, but`, `, however`, `, though`, `, although`, `, yet`, `, unless`, `, actually`, `, instead`). `getClauseAround(text, start, end)` respects exact match boundaries so quotes ending on a terminator (e.g. `"view our menu."`) do not scan into neighboring sentences.

### Evidence Recovery Before Quarantine
When Gate 1 encounters `"quote not found in original"`, `"ambiguous quote"`, or `"vague aesthetic phrase cannot establish page count"`, `attemptEvidenceRecovery` checks deterministically:
1. Vague modifier stripping (`"modern website for our restaurant"` → `"website for our restaurant"`, re-categorized out of `scope_pages`).
2. Context disambiguation over repeated substring occurrences using non-generic statement tokens in each candidate's enclosing clause—succeeding **only** if a unique winner emerges.
3. Trailing/leading punctuation trimming when `indexOf` finds a unique substring match.
Every failure retains quarantine visibility.

---

## 2. Canonical Proof-Carrying Brief Manifest (`src/engine/manifest.ts`)

1. Sort all object keys recursively via `canonicalStringify`, preserving array element order and omitting `undefined` keys.
2. Hash UTF-8 bytes of `canonicalStringify(payloadWithoutDigest)` via `crypto.subtle.digest("SHA-256", bytes)`.
3. On verification (`verifyEvidenceManifest`), validate strict Zod schema (`EvidenceManifestSchema`), recompute canonical digest, verify equality against both embedded `manifestDigestSha256` and optional trusted external reference digest, and re-verify source quote substrings/offsets when `includeSources === true`.

---

## 3. Cycle-Safe Rework Blast Radius BFS (`src/engine/projectGraph.ts`, `src/engine/blastRadius.ts`)

Given heterogeneous graph $G = (V, E)$:
- Impact propagation adjacency adds forward edges (`ENABLES`, `BLOCKS`, `TESTED_BY`, `REQUIRES_CLARIFICATION`, `REQUIRES_REVALIDATION`, `CONFLICTS_WITH`, `SUPERSEDES`, and `DEPENDS_ON` from feature to integration) plus reverse `DEPENDS_ON` edges (changing $A$ affects dependent $B$).
- Bounded BFS (`maxDepth = 4`) tracks a `visited` set per trigger node so cyclic graphs (`detectProjectGraphCycles` via 3-color DFS) never loop indefinitely (`cycleDetected: true`).
- Items at `hop === 1` are reported as `directImpacts`; `hop >= 2` as `indirectImpacts`, each carrying its shortest human-readable `dependencyPath` and edge provenance (`[source-supported]`, `[rule-inferred]`, `[user-defined]`).
- `applyScopeChange` computes deterministic target matching so re-applying the same change returns `alreadyApplied: true` cleanly without duplicate nodes or edges.

---

## 4. Counterfactual Clarification Optimiser (`src/engine/rank.ts`, `src/engine/counterfactual.ts`, `src/engine/auction.ts`)

### Step A — Greedy Marginal Coverage
Over unresolved DAG nodes $U$:
$$\text{Gain}(q) = \frac{\sum_{d \in U} \text{remaining}[d] \cdot \text{relevance}[q, d]}{\text{effort}[q]}, \quad \text{effort}[q] > 0$$
Selecting $q^*$ discounts remaining uncertainty without falsely marking $d$ resolved:
$$\text{remaining}'[d] = \text{remaining}[d] \cdot \max\bigl(0.05,\; 1 - 0.85 \cdot \text{relevance}[q^*, d]\bigr)$$

### Step B — Counterfactual Lookahead & Utility
For each candidate question $q$, `simulateQuestionBranches` evaluates 4 branches (`A`, `B`, `Not decided`, `Other`) over depth-2 child decisions with conservative uniform heuristic priors $w = [0.35, 0.35, 0.15, 0.15]$:
$$\text{CounterfactualUtility}(q) = \frac{\text{immediateValue}(q) + \sum_b w_b \cdot (0.45 \cdot \text{reduction}_b) + \sum_b w_b \cdot (1.4 \cdot |\text{deactivated}_b|)}{\text{effort}[q]}$$
Notice `Not decided` and `Other` never invent confirmed requirements or client frequencies.

---

## 5. 6-Axis Heuristic Readiness (`src/engine/readiness.ts`)

Axes: `scope_pages`, `features`, `content_owner`, `design`, `timeline`, `definition_of_done`:
- Confirmed (`verified`, valid evidence, not stale, no open caveats) = `1.0` (or `0.65` partial when mixed with non-tentative open caveats)
- Explicit Not Applicable (`resolution.kind === "not_applicable"`) = `1.0`
- Unclear = `0.35`
- Missing = `0.0`
- Score = $\text{round}\bigl((\sum \text{weights} / 6) \times 100\bigr)$
- **Invariant**: `"Ready to Build"` is structurally forbidden while `unresolvedP0Count > 0`, `suppressedCriticalCount > 0`, or `unresolvedConflictCount > 0`.
