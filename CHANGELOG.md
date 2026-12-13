# BriefReady — Changelog (Round 1 → Round 2 → Round 3 Final)

## Round 3 Final Product Excellence Release (Local Verified Release)

### Extraction Completeness, Semantic Reasoning & Source Coverage (`src/engine/semantics.ts`, `gate.ts`, `fallback.ts`, `dod.ts`, `patch.ts`, `blastRadius.ts`, `graph.ts`, `readiness.ts`, `server/extract.ts`, `App.tsx`)
- **Semantic Reasoning Upgrades (`semantics.ts`, `gate.ts`, `fallback.ts`)**:
  - Distinguished optional/non-essential deferrals (`"not essential for launch"`) from explicit exclusions via `OPTIONAL_DEFERRAL_RX` / `EXPLICIT_DISALLOWED_RX` and `NegationScopeAnalysis.isOptionalDeferral` while preserving double-negation prerequisite rules.
  - Added inline scope revision detection (`detectInlineScopeRevisions`: `"initially wanted X, but management now requires Y"`) marking historical preferences superseded without hiding audit lineage.
  - Added deterministic budget (`BUDGET_CONSTRAINT`), numeric day/week deadline (`DURATION_DEADLINE`), and vague performance NFR (`VAGUE_NFR`) extraction plus **Source Coverage Audit (`buildSourceCoverageAudit`)** in `gate.ts` and `EvidenceTab.tsx` exposing any `unprocessed` clauses for one-click capture (`Capture Draft [Unconfirmed]`).
  - Added quote-verified bulk confirmation (`Confirm Quote-Verified` in `EvidenceTab` / `App.tsx`) strictly gated on unedited, non-ambiguous client quotes.
- **Gemini 3.5 Flash-Lite Reliability & Telemetry (`src/server/extract.ts`, `src/App.tsx`)**:
  - Expanded `supportsZeroThinkingBudget` (`thinkingConfig: { thinkingBudget: 0 }`) across both `gemini-2.5-*` and `gemini-3.x-*` Flash / Flash-Lite models, capped `maxOutputTokens` to `2560`, added bounded transient failover (`502/503/504` -> `gemini-2.5-flash-lite`) inside the 12s `AbortController` budget, returned `modelUsed`/`durationMs`, and surfaced accurate live status pills (`ProcessingStateKind`) in the Studio top bar.
- **Context-Aware Clarifications, DoD, Readiness & Multi-Change Patcher (`graph.ts`, `rank.ts`, `dod.ts`, `readiness.ts`, `patch.ts`, `blastRadius.ts`)**:
  - Added calendar-only launch follow-up when a numeric duration (`15 days`) is stated (`Q2_LAUNCH`), recognized `isInternalSystem` / forum / tracker domains cleanly so e-commerce carts never appear on unrelated platforms, and exposed `whyMatters` / `blocksProgress` explanations on ranked cards.
  - Refreshed `compileAcceptanceConditions` Given–When–Then specs cleanly when requirement thresholds change (`75% -> 80%`) while preserving `needsReview` flags, added `missingMeasurableTarget` blocks for vague performance expectations (e.g., `"fast"`), added transparent `positiveContributors` / `penalties` / `topImprovements` to Readiness, and expanded Delta-Patcher Rules 6–11 (payment gateways, `%` threshold updates, numeric deadline extensions, named IT hosting, explicit removals, role-scoped participant conditions, and unchanged budget confirmation).
  - Updated Studio typography base (`15px` root body, readable `1.6` line-height) and Blast Radius impact breakdowns (`Directly impacted`, `Indirect ripple`, `Unaffected nodes`, `Potentially affected`).

### Premium Product Experience Transformation (`src/index.css`, `src/utils/plainEnglish.ts`, `src/components/`, `src/App.tsx`)
- **Landing & Animated Analysis (`Screen0Intake.tsx`, `LandingPipelinePreview.tsx`)**: Redesigned distraction-free two-column intake with `Start Analysing` + `Try Interactive Demo` CTAs, interactive 4-step `Illustrative Preview` with Play/Pause, industry templates, processing mode comparison, and honest multi-stage loading experience.
- **6-Stage Progressive Guided Mode & Tour (`GuidedStepperBar.tsx`, `ProductTourModal.tsx`, `App.tsx`)**: Replaced 5-step bar with a calm 6-stage journey (*1. Tell us about your project -> 6. Get your verified brief*), sub-tool tabs, Back/Continue controls, auto-collapsed Inspector on Guided entry, replayable 4-step Product Tour, and plain-English labels (`plainEnglish.ts`).
- **Visualisations, Evidence & Final Brief Document (`OverviewSection.tsx`, `EvidenceTab.tsx`, `BlastRadiusSection.tsx`, `ClarificationTreeView.tsx`, `BriefDocumentView.tsx`, `BriefTab.tsx`, `MutationLabSection.tsx`)**: Added actionable metric cards and visual axis bars in Overview; `Comfortable`/`Compact` density toggle and `Widen` 5+7 column grid support in Evidence; SVG pan/zoom/reset, impact ripple rings, Before/After metrics, and Graph/List toggle in Blast Radius; expandable answer branches in Clarifications; word-diff highlighting in Mutation Lab; and structured React **Client View** default in `Final Brief` hiding raw Markdown & internal IDs.

### Semantic Evidence Firewall Upgrade (`src/engine/semantics.ts`, `recovery.ts`, `gate.ts`, `fallback.ts`, `src/server/extract.ts`)
- **Localized Proposition & Negation Scope**: Replaced whole-clause negation checks with proposition-level decomposition (`decomposePropositions`, `analyzeNegationScope`) splitting conditional (`if`, `unless`, `provided that`, `except`), contrastive (`but`, `however`, `, actually`, `, instead`), and multi-predicate spans cleanly without cross-clause negation bleed.
- **Conditionals, Exceptions & Double Negations**: Preserved conditional requirements and conditional exclusions as `unclear` (`CONDITIONAL`, `CONDITIONAL_EXCLUSION`, `EXCEPTION_GATED`, `condition_text`) rather than promoting conditionals to confirmed scope or misclassifying sibling requirements; resolved double negations (`"cannot ... without"`, `"do not skip"`) as positive mandatory prerequisites (`DOUBLE_NEGATION`).
- **Mixed-Polarity Evidence Recovery & Actor Binding**: Added `mixed_proposition_scope` recovery in `recovery.ts` (narrowing over-broad whole-sentence quotes to verbatim supporting sub-clauses without altering meaning), complementary conditional partition filtering in `detectContradictions`, and domain actor-role binding checks (`checkDomainActorRoleMismatch`).

### Phase 1 Audit Fixes (`AUDIT_REPORT.md`)
- **`src/engine/dod.ts`, `src/components/AcceptanceSection.tsx`, `src/App.tsx`**: Prevented approving untestable Acceptance Conditions (`disabled={Boolean(ac.untestableReason)}`) and downgraded stale/edited DoD entries back to `proposed`.
- **`src/App.tsx`**: Restored PII redaction tokens (`[EMAIL_N]`, `[PHONE_N]`, `[AMOUNT_N]`) on Gemini `ambiguity_candidates` before source anchoring.
- **`src/engine/timeline.ts`, `src/App.tsx`**: Preserved and restored cross-message `conflicts` across Scope Time Machine snapshots.

### 5 New Product Innovations & Unified Studio Integration
- **Scope Stress Test (`src/engine/stressTest.ts`, `src/components/StressTestSection.tsx`)**: Interactive 6-dimension compatibility matrix (*Budget, Deadline, Team, Hosting, Security/Privacy, Performance*) with requirement-anchored conflict findings and live constraint toggles without fabricating prices or durations.
- **Requirement Mutation Laboratory (`src/engine/mutationLab.ts`, `src/components/MutationLabSection.tsx`)**: Non-mutating 11-operator mutation analyzer identifying `Contradicted`, `Allowed`, and `Undetermined` cases plus Acceptance Condition coverage gaps with 1-click proposed DoD guard checks.
- **Scope Negotiation Studio (`src/engine/negotiation.ts`, `src/components/NegotiationSection.tsx`)**: Dependency-aware **Essential Launch**, **Balanced Delivery**, and **Complete Vision** packages with live rename message sync and client-approval warnings when deferring mandatory/linked requirements.
- **Client–Developer Perspective Translator (`src/engine/translator.ts`, `src/components/PerspectiveTranslatorPanel.tsx`)**: 5 stakeholder views (*Client, Developer, Designer, Tester/QA, Project Manager*) integrated in `Final Brief` sharing stable requirement IDs and exclusion provenance.
- **Project Handover Capsule (`src/engine/capsule.ts`, `src/components/CapsulePanel.tsx`)**: SHA-256-verified `.capsule.json` export (with download + Copy JSON preview + privacy-redaction toggle) and safe Screen 0 / Final Brief import with overwrite backup (`Save Backup & Open Imported`), secret scanning, size ceiling, and legacy `v2/v3` migration.
- **Semantic Evidence Firewall Conditional Business-Rule Fix (`src/engine/semantics.ts`, `gate.ts`, `fallback.ts`, `src/server/extract.ts`, `schema.ts`, `types.ts`)**: Added `classifyConditionalNature` (`confirmed_business_rule` vs `uncertain_conditional`) plus epistemic indecision idioms (`haven't decided`, `not sure whether`, `not finalized`, `still open`) so deterministic threshold/policy rules (e.g., CampusConnect's *75% session attendance certificate rule*, *₹500 free delivery waiver*, *owner-authorized record deletion*) confirm cleanly with `BUSINESS_RULE` metadata while open choices and capability hedges (*"Google login or college email OTP"*, *"UPI or cards"*, *"if budget permits"*) remain `unclear`.
- **Final CampusConnect Targeted Refinements (`graph.ts`, `semantics.ts`, `gate.ts`, `fallback.ts`, `dod.ts`, `counterfactual.ts`, `src/server/extract.ts`, `GuidedStepperBar.tsx`, `EvidenceTab.tsx`, `BriefTab.tsx`, `BriefDocumentView.tsx`, `App.tsx`)**:
  - Replaced generic website/WhatsApp/guest-checkout/SEO question templates with domain- and actor-aware clarification generation (`portal_event_education`, `healthcare`, `logistics`, `ecommerce`, `restaurant`, `dashboard`) that suppresses questions already answered by client requirements and stripped `"Core product deliverable:"` boilerplate from ecommerce detection.
  - Fixed passive indecision idioms (`not yet been decided/finalised/selected/determined`, restricted `yet` clause splitting in `semantics.ts`) and added Gate `2i` indecision-vs-exclusion protection so statements like `"Refund policies and payment gateway preferences have not been decided"` remain `unclear` instead of `NOT WANTED`.
  - Upgraded `compileAcceptanceConditions` (`src/engine/dod.ts`) with actor-, action-, and threshold-specific positive + negative boundary conditions (e.g., `75%` attendance eligibility vs `< 75%` ineligibility, RBAC approval vs unauthorized block, fee waivers) while keeping all generated checks `proposed` until explicit approval.
  - Applied final UX polish: sticky `GuidedStepperBar`, expandable category accordions (`By Area`) and simplified Guided labels in `EvidenceTab.tsx`, automatic wide Client View layout on `BriefTab` with `Compare Original Message` toggle, collapsible `Source Panel`, and improved body/document `line-height` and readability.
- **Purpose-Grouped Expert Navigation (`src/App.tsx`, `CommandPalette.tsx`, `GuidedStepperBar.tsx`)**: Organized the 11 Expert tabs cleanly into `Understand`, `Validate`, `Clarify`, `Plan`, and `Deliver` while delivering the progressive 6-stage Guided Mode experience.

---

## Round 3 Core Build & First Refinement (`1d27d5d` .. `521fb61`)

- **Proof-Carrying Brief & Semantic Evidence Firewall**: Added `src/engine/recovery.ts`, `contradictions.ts`, `manifest.ts`, `EvidencePassportPanel.tsx`, `ConflictResolutionPanel.tsx`, and `ManifestVerifierModal.tsx`.
- **Rework Blast Radius & Advanced Scope Time Machine**: Added `src/engine/projectGraph.ts`, `blastRadius.ts` (explicit depth/node truncation metadata + toggles), `BlastRadiusSection.tsx`, and field-level `diffTimelineSnapshots` / `restoreTimelineSnapshot`.
- **Counterfactual Clarification Optimiser**: Added `src/engine/counterfactual.ts` (semantic branch evaluation, `Other`/`Not decided` non-resolution guard, iterative greedy marginal selection), `ClarificationTreeView.tsx`, and Guided/Expert mode unification (`v2 -> v3` snapshot migration).

---

## Round 2 Baseline (`159e619`)
- Implemented Intelligence Studio UI, Evidence-Locked Compiler Defect 1 & 2 fixes, Interactive Scope Collision Lab, Given–When–Then DoD Compiler, Assumption Auction, Silent Assumption Detector, Scope Time Machine Lite, and Vercel ESM bundle packaging (`src/server/extract.ts` → `api/extract.js`).

## Round 1 Proposal
- Defined the 3 core pre-development innovations: Evidence-Locked Requirement Compiler, Parallel Scope Simulator, and Clarification Compression Engine.
