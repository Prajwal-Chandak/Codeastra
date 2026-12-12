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

export interface GateResult {
  accepted: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  contradictions: ContradictionPair[];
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


