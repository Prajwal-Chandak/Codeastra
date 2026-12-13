# BriefReady — Final Round 3 System Architecture

## Architectural Principle: Untrusted Extraction vs Deterministic Verification

BriefReady enforces an absolute trust boundary between **candidate extraction** (LLM or local regex heuristics) and **scope verification, graph planning, simulation, feasibility analysis, mutation testing, and compilation**:

1. **Untrusted Extraction Layer (`src/server/extract.ts` → `api/extract.js`, `src/engine/fallback.ts`)**
   - At most 1 `/api/extract` call per analysis (+ max 1 bounded retry for transient `502/503/504` / `thinkingConfig` fallback or 1 JSON repair inside a 12s `AbortController` ceiling), returning `modelUsed` & `durationMs` telemetry with `thinkingConfig: { thinkingBudget: 0 }` on `gemini-2.5-*` and `gemini-3.x-*` Flash / Flash-Lite models (`maxOutputTokens: 2560`).
   - Output is strictly bounded and validated by `LlmExtractionSchema` ([`src/engine/schema.ts`](src/engine/schema.ts)).
   - Client-side PII masking tokens (`[EMAIL_N]`, `[PHONE_N]`, `[AMOUNT_N]`) applied prior to optional online calls are deterministically restored on both `records` and `ambiguity_candidates` before entering local gates (`restorePiiTokens`).
   - Never emits final briefs or alters confirmation invariants.

2. **Semantic Evidence Firewall & Cross-Message Layer (`src/engine/semantics.ts`, `src/engine/recovery.ts`, `src/engine/gate.ts`, `src/engine/contradictions.ts`, `src/engine/manifest.ts`)**
   - `decomposePropositions` & `analyzeNegationScope`: breaks sentences cleanly into linked propositions (`conditional_if`, `exception_unless`, `contrast_but`, `unconditional`), resolves elided grammatical subjects, filters epistemic indecision idioms (`haven't decided`, `not sure`, `no decision yet`), handles double negations (`cannot ... without`, `do not skip`), distinguishes deterministic conditional business rules (`classifyConditionalNature`) from uncertain conditionals, and isolates negation strictly to its local proposition.
   - `attemptEvidenceRecovery`: deterministic recovery handles modifier separation, punctuation trimming, context disambiguation, and `mixed_proposition_scope` narrowing (scoping over-broad multi-clause quotes cleanly to exact verbatim sub-clauses without altering meaning).
   - `runGates`: checks unique IDs (`ensureUniqueRecordIds`), prompt injection heuristics, un-normalized `indexOf` offsets, domain entity/action/numeric/actor alignment (including domain role bindings), localized negation/double-negation, modality (`TENTATIVE`/`CONDITIONAL`/`CONDITIONAL_EXCLUSION`/`EXCEPTION_GATED`/`ALTERNATIVE`), and non-complementary contradictions. Self-reported `supports_claim: "yes"` can only be downgraded, never bypass a deterministic block.
   - `editRecord` & `confirmRecord`: user modifications invalidate prior quotations (`stale_evidence: true`, `status: "unclear"`). Builder-approved modified/proposed items receive `approval_state: "builder_approved"` cleanly separated from `client_confirmed`.
   - `analyzeCrossMessageReply` & `resolveCrossMessageConflict`: detects polar reversals across `src_orig` and `src_reply_N`, preserving full supersession provenance.
   - `buildEvidenceManifest` & `verifyEvidenceManifest`: Web Crypto SHA-256 digests over recursively sorted canonical JSON (`briefready-manifest-v1`).

3. **Project Graph, Rework Blast Radius, Stress Test & Time Machine (`src/engine/graph.ts`, `src/engine/projectGraph.ts`, `src/engine/blastRadius.ts`, `src/engine/stressTest.ts`, `src/engine/timeline.ts`)**
   - Domain-aware adaptive decision graph (`buildDefaultProjectGraph`) tailored to request archetypes (education portals, healthcare, logistics, e-commerce, restaurants, dashboards, static sites), explicit client actors, confirmed business rules, and unanswered ambiguities—suppressing already-answered decisions and irrelevant commerce/brochure prompts.
   - Heterogeneous typed graph connecting `requirement`, `deliverable`, `feature`, `constraint`, `decision`, `question`, `integration`, `responsibility`, and `acceptance` nodes via 8 directed edge types.
   - Cycle-safe BFS blast radius simulation supports pure non-mutating previews, explicit depth/node truncation metadata, idempotent application, DoD `needsReview` flagging, decision reopening (`findAffectedDecisionIds`), and exportable Markdown reports.
   - `runScopeStressTest` evaluates 6 operational constraint dimensions against live extracted requirements and graph complexity, reporting hypothetical feasibility conflicts cleanly without altering confirmed scope or inventing financial/hour estimates.
   - `diffTimelineSnapshots` and `restoreTimelineSnapshot` provide field-level diffs and non-destructive baseline restoration including preserved `conflicts`.

4. **Clarification Optimiser, Mutation Lab, Negotiation & Perspective Translation (`src/engine/rank.ts`, `src/engine/counterfactual.ts`, `src/engine/mutationLab.ts`, `src/engine/negotiation.ts`, `src/engine/translator.ts`, `src/engine/dod.ts`)**
   - Combines greedy marginal-coverage selection with bounded counterfactual lookahead across `A / B / Not decided / Other` branches using semantic answer rules and uniform heuristic priors (`0.35 / 0.35 / 0.15 / 0.15`).
   - `runMutationLaboratory` evaluates 11 non-mutating mutation operators against scope + DoD criteria and flags acceptance coverage gaps for human review. `compileAcceptanceConditions` generates observable requirement-specific positive and negative boundary criteria (e.g., `75%` attendance eligibility vs ineligibility, RBAC approvals), blocks approving untestable DoD items, and downgrades approved items to `proposed` on scope edits.
   - `generateNegotiationPackages` & `renameNegotiationPackage` model `Essential Launch`, `Balanced Delivery`, and `Complete Vision` tiers while enforcing mandatory-deferral client approval notices.
   - `translateScopeByPerspective` builds 5 stakeholder-aligned summaries sharing stable requirement IDs without promoting inferred developer/designer notes to confirmed scope.

5. **Portability, Dual-Mode Presentation & State Continuity (`src/engine/capsule.ts`, `src/App.tsx`, `src/components/`)**
   - `buildHandoverCapsule` & `inspectAndValidateCapsuleImport` serialize complete workspace state into SHA-256-verified `.capsule.json` archives (`briefready-capsule-v1`), rejecting oversized payloads (`> 1.5 MB`), API key patterns, or digest mismatches, and migrating legacy `v2/v3` workspace exports.
   - Dual **Guided Mode** (progressive 6-stage journey: *Project Summary -> Understood Scope -> Potential Problems -> Important Questions -> Plan Project -> Verified Brief*, plus Product Tour and Next Best Action) and purpose-grouped **Expert Mode** (`Understand`, `Validate`, `Clarify`, `Plan`, `Deliver`) share one live React state tree persisted under opt-in Zod schema `v3`.
   - Heavy secondary workspaces (`OverviewSection`, `BlastRadiusSection`, `ScopeLabTab`, `StressTestSection`, `MutationLabSection`, `NegotiationSection`, `BreakMePanel`) load via React lazy chunks.
