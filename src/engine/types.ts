export const CATEGORIES = [
  "scope_pages",
  "features",
  "content_owner",
  "design",
  "timeline",
  "definition_of_done",
  "payments",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type RecordStatus = "confirmed" | "unclear" | "missing";
export type Polarity = "required" | "excluded" | "tentative";
export type Provenance = "client_quote" | "client_reply" | "builder_proposed";
export type SupportRating = "yes" | "partial" | "no";
export type SemanticSupportStatus = "verified" | "partial" | "unverified" | "mismatch";
export type ApprovalState = "unreviewed" | "builder_approved" | "client_confirmed" | "held";

export interface SourceMessage {
  id: string; // e.g., "src_orig", "src_reply_1"
  kind: "original" | "client_reply";
  label: string;
  text: string;
  receivedAt: string;
}

export interface RevisionEntry {
  version: number;
  timestamp: string;
  action: "extracted" | "edited" | "confirmed" | "held" | "patched" | "manual_added";
  previousStatement?: string;
  newStatement: string;
  note: string;
}

export type VerificationMethod =
  | "deterministic_gate"
  | "evidence_recovery"
  | "hybrid_semantic"
  | "reply_patch"
  | "human_edit"
  | "builder_proposal";

export type PropositionRole =
  | "unconditional"
  | "conditional_business_rule"
  | "conditional_requirement"
  | "conditional_exclusion"
  | "exception_gated"
  | "double_negation"
  | "scoped_requirement"
  | "scoped_exclusion";

export interface RequirementRecord {
  id: string;
  category: Category;
  statement: string;
  status: RecordStatus;
  polarity: Polarity;
  source_id?: string;
  source_quote: string | null;
  clause_text?: string | null;
  reply_source_id?: string | null;
  reply_quote?: string | null;
  reply_offsets?: [number, number] | null;
  offsets: [number, number] | null;
  dependencies: string[];
  provenance: Provenance;
  supports_claim?: SupportRating;
  evidence_valid?: boolean;
  semantic_support?: SemanticSupportStatus;
  approval_state?: ApprovalState;
  verification_method?: VerificationMethod;
  verification_explanation?: string;
  recovery_note?: string;
  superseded_by?: string | null;
  supersedes?: string | null;
  stale_evidence?: boolean;
  user_edited?: boolean;
  verified?: boolean;
  flags?: string[];
  tags?: string[];
  version?: number;
  edit_history?: RevisionEntry[];
  contradiction_quotes?: string[];
  actor?: "client" | "builder" | "unspecified";
  condition_text?: string | null;
  proposition_role?: PropositionRole;
}

export interface AmbiguityCandidate {
  phrase: string;
  category: Category;
  reason: string;
  severity?: "high" | "medium" | "low";
  source_id?: string;
  offsets?: [number, number] | null;
}

export interface ProposedAiDecisionNode {
  id: string;
  label: string;
  category: Category;
  importance: number;
  parents: string[];
}

export interface ProposedAiQuestion {
  id: string;
  prompt: string;
  options: string[];
  targetCategory: Category;
  effort: number;
  relevance: Array<{ decisionId: string; weight: number }>;
}

export interface ProposedAiBranch {
  anchorPhrase: string;
  domainHint: string;
  optionATitle: string;
  optionASummary: string;
  optionBTitle: string;
  optionBSummary: string;
  pagesA?: string;
  pagesB?: string;
  backendA?: string;
  backendB?: string;
}

export interface LlmExtractionResult {
  records: Array<{
    id: string;
    category: Category;
    statement: string;
    status: RecordStatus;
    polarity: Polarity;
    source_quote: string | null;
    dependencies: string[];
    supports_claim: SupportRating;
  }>;
  ambiguity_candidates: AmbiguityCandidate[];
  proposed_decisions?: ProposedAiDecisionNode[];
  candidate_questions?: ProposedAiQuestion[];
  hypothetical_branches?: ProposedAiBranch[];
}

export type RadarCategory =
  | "aesthetic"
  | "temporal"
  | "unbounded"
  | "conditional_tentative";

export interface RadarMatch {
  term: string;
  matchedText: string;
  category: RadarCategory;
  offsets: [number, number];
  reason: string;
}

export interface MissingCue {
  axis: Category;
  label: string;
  reason: string;
}

export interface RadarReport {
  matches: RadarMatch[];
  missingCues: MissingCue[];
  charCount: number;
}

export interface QuarantinedRecord {
  record: RequirementRecord;
  reason: string;
  occurrences?: Array<[number, number]>;
}

export interface ContradictionPair {
  recordIds: [string, string];
  quotes: [string, string];
  reason: string;
}

export type ProcessingStateKind =
  | "idle"
  | "ai_in_progress"
  | "ai_completed"
  | "ai_unavailable"
  | "timed_out"
  | "offline_completed"
  | "needs_review";

export type SourceClauseCoverageStatus =
  | "confirmed"
  | "conditional"
  | "excluded"
  | "optional"
  | "unresolved_decision"
  | "superseded"
  | "contextual"
  | "duplicate"
  | "needs_verification"
  | "unprocessed";

export interface SourceCoverageClause {
  clauseId: string;
  text: string;
  offsets: [number, number];
  status: SourceClauseCoverageStatus;
  linkedRecordIds: string[];
  note: string;
}

export interface SourceCoverageAudit {
  totalClauses: number;
  coveredCount: number;
  unprocessedCount: number;
  clauses: SourceCoverageClause[];
}

export interface GateResult {
  accepted: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  contradictions: ContradictionPair[];
  sourceCoverage?: SourceCoverageAudit;
}

export type DecisionTier = "P0" | "P1" | "P2";

export type DecisionResolutionKind =
  | "client_answer"
  | "explicit_exclusion"
  | "not_applicable"
  | "human_decision";

export interface DecisionResolution {
  decisionId: string;
  kind: DecisionResolutionKind;
  answerText: string;
  note?: string;
  sourceId?: string;
  resolvedAt: string;
}

export interface DecisionNode {
  id: string;
  label: string;
  category: Category;
  importance: number; // > 0
  parents: string[];
  resolved: boolean;
  resolvedValue?: string;
  resolutionKind?: DecisionResolutionKind;
  notApplicable?: boolean;
  supportingCategories?: Category[];
  aiProposed?: boolean;
}

export interface QuestionTemplate {
  id: string;
  prompt: string;
  options: string[];
  relevance: Record<string, number>; // decisionId -> (0..1]
  effort: number; // strictly > 0
  targetCategory: Category;
  triggerKeywords?: string[];
  aiProposed?: boolean;
}

export interface RankContribution {
  decisionId: string;
  decisionLabel: string;
  importance: number;
  remainingImportance: number;
  relevance: number;
  product: number;
}

export interface RankedQuestion {
  id: string;
  prompt: string;
  options: string[];
  targetCategory: Category;
  tier: DecisionTier;
  score: number;
  rawScore: number;
  effort: number;
  suppressed: boolean;
  suppressedBy: string[];
  dedupedFrom: string[];
  contributions: RankContribution[];
  whyThisRank: string;
  targetsCriticalUnresolved: boolean;
  unlocksCount: number;
  whyMatters?: string;
  uncertaintyResolved?: string;
  affectedRequirements?: string[];
  blocksProgress?: boolean;
}

export interface GraphValidationResult {
  valid: boolean;
  cycles: string[][];
  invalidParents: Array<{ nodeId: string; invalidParentId: string }>;
  duplicateIds: string[];
  rejectedIds: string[];
}

export interface RankerOutput {
  validation: GraphValidationResult;
  active: RankedQuestion[];
  suppressed: RankedQuestion[];
  deduped: RankedQuestion[];
}

export interface ReadinessAxisDetail {
  axis:
    | "scope_pages"
    | "features"
    | "content_owner"
    | "design"
    | "timeline"
    | "definition_of_done";
  label: string;
  status: RecordStatus | "not_applicable";
  weight: number;
  partial?: boolean;
}

export interface ReadinessPenaltyItem {
  axis: string;
  reason: string;
  severity: "critical" | "moderate" | "minor";
}

export interface ReadinessReport {
  score: number;
  label: string;
  isHeuristic: true;
  readyToBuildAllowed: boolean;
  unresolvedP0Count: number;
  suppressedCriticalCount: number;
  unresolvedConflictCount: number;
  axes: ReadinessAxisDetail[];
  calculationFormula: string;
  positiveContributors?: string[];
  penalties?: ReadinessPenaltyItem[];
  topImprovements?: string[];
}

export type PreviewPrimitiveKind =
  | "form"
  | "calendar"
  | "catalogue"
  | "checkout"
  | "booking_confirmation"
  | "dashboard"
  | "role_interaction"
  | "approval_workflow";

export interface SimulatorScenarioSide {
  title: string;
  summary: string;
  pages: string;
  backend: string;
  payments: string;
  complexity: "Low" | "Medium" | "High";
  effortLevel: "Compact MVP" | "Moderate Build" | "Full Platform";
  previewPrimitive: PreviewPrimitiveKind;
  userWorkflow: string[];
  requiredComponents: string[];
  dataRequirements: string[];
  integrations: string[];
  responsibilities: string;
  acceptanceCondition: string;
}

export interface SimulatorScenario {
  id: string;
  label: "HYPOTHETICAL";
  hypothetical: true;
  provenance: "hypothetical";
  anchorPhrase: string;
  anchorOffsets: [number, number];
  sourceId?: string;
  aiGenerated?: boolean;
  sharedTaskPrompt: string;
  scenarioA: SimulatorScenarioSide;
  scenarioB: SimulatorScenarioSide;
  decisiveQuestion: {
    id: string;
    prompt: string;
    options: ["A", "B", "Other", "Not sure"];
    optionLabels: {
      A: string;
      B: string;
      Other: string;
      "Not sure": string;
    };
  };
}

export type AcceptanceStatus = "proposed" | "approved" | "rejected";

export interface AcceptanceCondition {
  id: string;
  requirementId: string;
  requirementStatement: string;
  given: string;
  when: string;
  then: string;
  status: AcceptanceStatus;
  needsReview: boolean;
  untestableReason?: string;
  missingMeasurableTarget?: string;
  editedByUser?: boolean;
}

export type QuestionTone = "whatsapp" | "email" | "markdown";

export interface CompiledBriefOutput {
  originalRequestQuoted: string;
  briefText: string;
  checklistMarkdown: string;
  checklistItems: Array<{
    id: string;
    text: string;
    scopeConfirmed: boolean;
    completed: boolean;
    checked: boolean; // backward compat alias for scopeConfirmed
    tbc: boolean;
    excluded?: boolean;
  }>;
  questionsByTone: Record<QuestionTone, string>;
  confirmedCount: number;
  rejectedFromConfirmedCount: number;
}

export interface ProposedPatch {
  patchId: string;
  targetId: string;
  targetLabel: string;
  targetCategory: Category;
  previousStatus: RecordStatus;
  proposedStatement: string;
  proposedStatus: RecordStatus;
  proposedPolarity: Polarity;
  originalQuote: string | null;
  replySourceId: string;
  replyQuote: string;
  replyOffsets: [number, number] | null;
  resolvedDecisionId?: string;
  explanation: string;
  decisionState: "pending" | "approved" | "rejected";
}

export interface DeltaPatchResult {
  updatedRecords: RequirementRecord[];
  resolvedDecisionIds: string[];
  patchesApplied: Array<{
    targetId: string;
    previousStatus: RecordStatus;
    newStatus: RecordStatus;
    replyQuote: string;
    explanation: string;
  }>;
}

export interface AssumptionAuctionResult {
  budget: number;
  maxEligibleCount: number;
  selectedQuestions: RankedQuestion[];
  deferredQuestions: RankedQuestion[];
  coveredDecisionIds: string[];
  uncoveredCriticalDecisions: DecisionNode[];
  selectedButUnresolvedCount: number;
  weightedUncertaintyCoveragePct: number;
  estimatedEffortPoints: number;
  copyBatchText: string;
  counterfactualAnalyses?: CounterfactualQuestionAnalysis[];
  totalExpectedUncertaintyReduced?: number;
}

export interface SilentAssumption {
  id: string;
  title: string;
  category: Category;
  whyArises: string;
  supportingEvidenceFound: boolean;
  evidenceNote: string;
  relatedDecisionId?: string;
  suggestedQuestion: string;
  questionOptions: string[];
  status: "active" | "dismissed" | "queued";
}

export type TimelineTrigger =
  | "initial"
  | "requirement_confirmed"
  | "requirement_edited"
  | "requirement_held"
  | "decision_resolved"
  | "decision_reopened"
  | "reply_patched"
  | "manual_added";

export interface TimelineSnapshot {
  version: number;
  versionLabel?: string;
  timestamp: string;
  trigger: TimelineTrigger;
  description: string;
  readinessScore: number;
  readinessLabel: string;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  excludedCount: number;
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  acceptanceConditions: AcceptanceCondition[];
  conflicts?: CrossMessageConflict[];
}

export type CrossMessageRelationKind =
  | "new_requirement"
  | "explicit_replacement"
  | "conflicting_instruction"
  | "clarification"
  | "unresolved_contradiction";

export interface CrossMessageConflict {
  id: string;
  originalRecordId: string;
  originalSourceId: string;
  originalQuote: string | null;
  originalStatement: string;
  replySourceId: string;
  replyQuote: string;
  replyOffsets: [number, number] | null;
  proposedStatement: string;
  proposedCategory: Category;
  proposedPolarity: Polarity;
  relationKind: CrossMessageRelationKind;
  explanation: string;
  resolutionStatus:
    | "unresolved"
    | "accepted_replacement"
    | "kept_original"
    | "clarification_requested";
}

export interface EvidenceManifestPayload {
  schemaVersion: "briefready-manifest-v1";
  projectId: string;
  snapshotVersion: number;
  generatedAt: string;
  includeSources: boolean;
  sources: Array<{
    id: string;
    kind: "original" | "client_reply";
    label: string;
    text: string;
    redacted: boolean;
  }>;
  confirmedRequirements: Array<{
    id: string;
    category: Category;
    statement: string;
    sourceId: string;
    quote: string | null;
    offsets: [number, number] | null;
    replySourceId?: string | null;
    replyQuote?: string | null;
    replyOffsets?: [number, number] | null;
    verificationMethod: VerificationMethod;
    verificationExplanation: string;
    approvalState: ApprovalState;
    acceptanceIds: string[];
  }>;
  explicitExclusions: Array<{
    id: string;
    category: Category;
    statement: string;
    quote: string | null;
    offsets: [number, number] | null;
  }>;
  unclearOrPending: Array<{
    id: string;
    category: Category;
    statement: string;
    status: RecordStatus;
    approvalState: ApprovalState;
    flags: string[];
  }>;
  manualApprovals: Array<{
    id: string;
    statement: string;
    approvalState: ApprovalState;
    provenance: Provenance;
  }>;
  revisionHistory: Array<{
    requirementId: string;
    versions: RevisionEntry[];
  }>;
  acceptanceConditions: Array<{
    id: string;
    requirementId: string;
    status: AcceptanceStatus;
    given: string;
    when: string;
    then: string;
  }>;
  trustNotice: string;
}

export interface EvidenceManifestV1 extends EvidenceManifestPayload {
  manifestDigestSha256: string;
}

export interface ManifestVerificationResult {
  valid: boolean;
  schemaValid: boolean;
  digestMatchesEmbedded: boolean;
  digestMatchesReference: boolean | null;
  evidenceOffsetsValid: boolean;
  computedDigestSha256: string | null;
  embeddedDigestSha256: string | null;
  issues: string[];
  summary: string;
}

export type ProjectNodeType =
  | "requirement"
  | "deliverable"
  | "feature"
  | "constraint"
  | "decision"
  | "question"
  | "integration"
  | "responsibility"
  | "acceptance";

export type ProjectEdgeType =
  | "DEPENDS_ON"
  | "ENABLES"
  | "BLOCKS"
  | "CONFLICTS_WITH"
  | "REQUIRES_CLARIFICATION"
  | "REQUIRES_REVALIDATION"
  | "TESTED_BY"
  | "SUPERSEDES";

export interface ProjectGraphNode {
  id: string;
  label: string;
  nodeType: ProjectNodeType;
  category?: Category;
  status?: string;
  refId?: string;
  provenance: "source_supported" | "rule_inferred" | "user_defined";
}

export interface ProjectGraphEdge {
  id: string;
  from: string;
  to: string;
  edgeType: ProjectEdgeType;
  provenance: "source_supported" | "rule_inferred" | "user_defined";
  reason: string;
}

export interface BlastRadiusImpactItem {
  nodeId: string;
  label: string;
  nodeType: ProjectNodeType;
  hopDistance: number;
  impactLevel: "direct" | "indirect";
  dependencyPath: string[];
  reason: string;
  actionRequired: "review_required" | "reconfirm_decision" | "revalidate_dod" | "resolve_conflict";
}

export interface BlastRadiusReport {
  triggerNodeId: string;
  triggerLabel: string;
  changeDescription: string;
  directImpacts: BlastRadiusImpactItem[];
  indirectImpacts: BlastRadiusImpactItem[];
  potentialImpacts?: BlastRadiusImpactItem[];
  unaffectedCount?: number;
  affectedDeliverables: BlastRadiusImpactItem[];
  invalidatedAcceptanceIds: string[];
  decisionsToReconfirm: string[];
  newlyRelevantQuestionIds: string[];
  potentialConflicts: string[];
  cycleDetected: boolean;
  truncated: boolean;
  maxDepthApplied: number;
  truncatedNodeIds: string[];
  truncatedNodeCount: number;
  reportMarkdown: string;
}

export interface CounterfactualBranch {
  id: string;
  optionKey: "A" | "B" | "Not decided" | "Other";
  label: string;
  resolvesTarget: boolean;
  weight: number; // Explicitly uniform/conservative weight, never presented as measured frequency
  weightBasis: string;
  activatedDecisions: string[];
  deactivatedDecisions: string[];
  followUpQuestionPrompts: string[];
  remainingUnresolvedCount: number;
  downstreamReductionValue: number;
}

export interface CounterfactualQuestionAnalysis {
  questionId: string;
  prompt: string;
  immediateValue: number;
  expectedDownstreamValue: number;
  redundancyReduction: number;
  effort: number;
  counterfactualUtility: number;
  branches: CounterfactualBranch[];
  explanation: string;
}

// ==================== Phase 2: Scope Stress Test Types ====================

export type ConstraintDimension =
  | "budget"
  | "deadline"
  | "team_resources"
  | "infrastructure"
  | "security_privacy"
  | "performance";

export interface StressConstraintProfile {
  budgetTier: "unspecified" | "tight" | "moderate" | "flexible";
  timelineTarget: "unspecified" | "urgent_days" | "weeks_2_4" | "multi_month";
  teamSize: "unspecified" | "solo" | "small_team" | "full_squad";
  hostingTier: "unspecified" | "static_free" | "managed_cloud" | "self_hosted";
  complianceNeed: "unspecified" | "basic_https" | "pii_sensitive";
  concurrencyExpectation: "unspecified" | "standard" | "high_load";
}

export type FeasibilityFindingKind =
  | "explicit_constraint_conflict"
  | "feasibility_risk"
  | "missing_feasibility_info"
  | "external_dependency_confirmation";

export interface CompatibilityCell {
  dimension: ConstraintDimension;
  dimensionLabel: string;
  status: "compatible" | "risk" | "conflict" | "insufficient_info";
  summary: string;
  relatedRequirementIds: string[];
}

export interface StressTestFinding {
  id: string;
  kind: FeasibilityFindingKind;
  severity: "high" | "medium" | "low";
  dimension: ConstraintDimension;
  title: string;
  explanation: string;
  evidenceRefs: Array<{ requirementId: string; statement: string; quote: string | null }>;
  recommendedAction: string;
  suggestedQuestion: string;
}

export interface StressTestReport {
  fingerprint: string;
  feasibilityEstablished: boolean;
  overallStatus:
    | "insufficient_info"
    | "conflicts_detected"
    | "risks_flagged"
    | "feasible_with_caveats";
  compatibilityMatrix: CompatibilityCell[];
  findings: StressTestFinding[];
  summaryNote: string;
  isHypotheticalOnly: true;
}

// ==================== Phase 3: Scope Negotiation Studio Types ====================

export type PackageTierId = "essential_launch" | "balanced_delivery" | "complete_vision";

export interface NegotiationPackage {
  id: PackageTierId;
  name: string;
  description: string;
  includedIds: string[];
  optionalIds: string[];
  deferredIds: string[];
  mandatoryDependencyWarnings: Array<{
    deferredId: string;
    statement: string;
    reason: string;
  }>;
  requiresClientApproval: boolean;
  unresolvedDecisionIds: string[];
  acceptanceCoverageCount: number;
  acceptanceTotalCount: number;
  tradeoffs: string[];
  relevantConstraints: string[];
  negotiationMessage: string;
  approvalRecorded?: boolean;
}

// ==================== Phase 4: Perspective Translator Types ====================

export type StakeholderPerspectiveId = "client" | "developer" | "designer" | "tester" | "pm";

export type TranslatedItemKind =
  | "confirmed_requirement"
  | "derived_consideration"
  | "suggested_approach"
  | "unresolved_decision";

export interface TranslatedRequirementView {
  requirementId: string;
  category: Category;
  baseStatement: string;
  baseStatus: RecordStatus;
  basePolarity: Polarity;
  itemKind: TranslatedItemKind;
  translatedSummary: string;
  notes: string[];
  constraintsAndExclusions: string[];
  acceptanceConditionIds: string[];
}

export interface StakeholderHandoverReport {
  perspective: StakeholderPerspectiveId;
  perspectiveLabel: string;
  summary: string;
  items: TranslatedRequirementView[];
  markdownExport: string;
}

// ==================== Phase 5: Requirement Mutation Laboratory Types ====================

export type MutationOperator =
  | "negation_reversal"
  | "mandatory_to_optional"
  | "optional_to_mandatory"
  | "actor_substitution"
  | "permission_expansion"
  | "permission_restriction"
  | "boundary_condition"
  | "quantity_modification"
  | "condition_removal"
  | "timing_modification"
  | "exception_removal";

export type MutationClassification = "contradicted" | "allowed" | "undetermined";

export interface MutationCaseResult {
  id: string;
  requirementId: string;
  originalStatement: string;
  originalStatus: RecordStatus;
  operator: MutationOperator;
  operatorLabel: string;
  mutatedInterpretation: string;
  classification: MutationClassification;
  acceptanceCoverageGap: boolean;
  gapExplanation?: string;
  supportingEvidence: string | null;
  explanation: string;
  clarificationSuggestion?: string;
  suggestedDoD?: { given: string; when: string; then: string };
}

export interface MutationLabReport {
  fingerprint: string;
  evaluatedCount: number;
  contradictedCount: number;
  allowedCount: number;
  undeterminedCount: number;
  coverageGapCount: number;
  evaluatedDetectionRatePct: number | null;
  coverageDisclaimer: string;
  results: MutationCaseResult[];
}

// ==================== Phase 6: Project Handover Capsule Types ====================

export interface HandoverCapsuleV1 {
  schemaVersion: "briefready-capsule-v1";
  projectId: string;
  projectTitle: string;
  exportedAt: string;
  includeSources: boolean;
  privacyRedacted: boolean;
  uiMode: "guided" | "expert";
  engineMode: "hybrid" | "offline_fallback";
  sources: SourceMessage[];
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  conflicts: CrossMessageConflict[];
  acceptanceConditions: AcceptanceCondition[];
  completedChecklistIds: Record<string, boolean>;
  userEdges: ProjectGraphEdge[];
  editedBriefText: string;
  isBriefManuallyEdited: boolean;
  timeline: TimelineSnapshot[];
  dismissedAssumptionIds: string[];
  negotiationPackages?: NegotiationPackage[];
  stressConstraints?: StressConstraintProfile;
  integrityDigestSha256?: string;
  trustNotice: string;
}

export interface CapsuleImportPreview {
  valid: boolean;
  schemaVersionDetected: string | null;
  compatible: boolean;
  issues: string[];
  warnings: string[];
  digestStatus: "verified" | "mismatch" | "not_present";
  summary: {
    sourceCount: number;
    recordCount: number;
    confirmedCount: number;
    exclusionCount: number;
    acceptanceCount: number;
    conflictCount: number;
    timelineCount: number;
    packageCount: number;
    redactedSources: boolean;
  };
  capsule: HandoverCapsuleV1 | null;
}



