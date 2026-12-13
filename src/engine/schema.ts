import { z } from "zod";
import { CATEGORIES } from "./types.ts";

export const CategorySchema = z.enum(CATEGORIES);
export const RecordStatusSchema = z.enum(["confirmed", "unclear", "missing"]);
export const PolaritySchema = z.enum(["required", "excluded", "tentative"]);
export const SupportRatingSchema = z.enum(["yes", "partial", "no"]);

export const LlmCandidateRecordSchema = z
  .object({
    id: z.string().min(1).max(80),
    category: CategorySchema,
    statement: z.string().min(1).max(400),
    status: RecordStatusSchema,
    polarity: PolaritySchema,
    source_quote: z.string().max(500).nullable(),
    dependencies: z.array(z.string().max(80)).max(10),
    supports_claim: SupportRatingSchema,
  })
  .strict();

export const AmbiguityCandidateSchema = z
  .object({
    phrase: z.string().min(1).max(200),
    category: CategorySchema,
    reason: z.string().min(1).max(300),
    severity: z.enum(["high", "medium", "low"]).optional(),
  })
  .strict();

export const ProposedAiDecisionSchema = z
  .object({
    id: z.string().min(1).max(60),
    label: z.string().min(1).max(140),
    category: CategorySchema,
    importance: z.number().int().min(1).max(5),
    parents: z.array(z.string().max(60)).max(5),
  })
  .strict();

export const ProposedAiQuestionSchema = z
  .object({
    id: z.string().min(1).max(60),
    prompt: z.string().min(1).max(260),
    options: z.array(z.string().min(1).max(120)).min(2).max(4),
    targetCategory: CategorySchema,
    effort: z.number().min(0.5).max(5),
    relevance: z
      .array(
        z
          .object({
            decisionId: z.string().min(1).max(60),
            weight: z.number().min(0.1).max(1),
          })
          .strict()
      )
      .min(1)
      .max(6),
  })
  .strict();

export const ProposedAiBranchSchema = z
  .object({
    anchorPhrase: z.string().min(1).max(120),
    domainHint: z.string().min(1).max(40),
    optionATitle: z.string().min(1).max(120),
    optionASummary: z.string().min(1).max(240),
    optionBTitle: z.string().min(1).max(120),
    optionBSummary: z.string().min(1).max(240),
    pagesA: z.string().max(120).optional(),
    pagesB: z.string().max(120).optional(),
    backendA: z.string().max(120).optional(),
    backendB: z.string().max(120).optional(),
  })
  .strict();

/**
 * Bounded Structured LLM Extraction Schema.
 * Base fields records[] + ambiguity_candidates[] remain mandatory;
 * adaptive graph & hypothetical branch candidates are optional & strictly validated.
 */
export const LlmExtractionSchema = z
  .object({
    records: z.array(LlmCandidateRecordSchema).max(25),
    ambiguity_candidates: z.array(AmbiguityCandidateSchema).max(20),
    proposed_decisions: z.array(ProposedAiDecisionSchema).max(12).optional(),
    candidate_questions: z.array(ProposedAiQuestionSchema).max(12).optional(),
    hypothetical_branches: z.array(ProposedAiBranchSchema).max(4).optional(),
  })
  .strict();

export const RevisionEntrySchema = z.object({
  version: z.number().int().positive(),
  timestamp: z.string().min(1),
  action: z.enum(["extracted", "edited", "confirmed", "held", "patched", "manual_added"]),
  previousStatement: z.string().optional(),
  newStatement: z.string(),
  note: z.string(),
});

export const RequirementRecordSchema = z.object({
  id: z.string().min(1),
  category: CategorySchema,
  statement: z.string().min(1),
  status: RecordStatusSchema,
  polarity: PolaritySchema,
  source_id: z.string().min(1).optional(),
  source_quote: z.string().nullable(),
  clause_text: z.string().nullable().optional(),
  reply_source_id: z.string().nullable().optional(),
  reply_quote: z.string().nullable().optional(),
  reply_offsets: z
    .tuple([z.number().int().nonnegative(), z.number().int().nonnegative()])
    .nullable()
    .optional(),
  offsets: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]).nullable(),
  dependencies: z.array(z.string()),
  provenance: z.enum(["client_quote", "client_reply", "builder_proposed"]),
  supports_claim: SupportRatingSchema.optional(),
  evidence_valid: z.boolean().optional(),
  semantic_support: z.enum(["verified", "partial", "unverified", "mismatch"]).optional(),
  approval_state: z.enum(["unreviewed", "builder_approved", "client_confirmed", "held"]).optional(),
  verification_method: z
    .enum([
      "deterministic_gate",
      "evidence_recovery",
      "hybrid_semantic",
      "reply_patch",
      "human_edit",
      "builder_proposal",
    ])
    .optional(),
  verification_explanation: z.string().optional(),
  recovery_note: z.string().optional(),
  superseded_by: z.string().nullable().optional(),
  supersedes: z.string().nullable().optional(),
  stale_evidence: z.boolean().optional(),
  user_edited: z.boolean().optional(),
  verified: z.boolean().optional(),
  flags: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  version: z.number().int().positive().optional(),
  edit_history: z.array(RevisionEntrySchema).optional(),
  contradiction_quotes: z.array(z.string()).optional(),
  actor: z.enum(["client", "builder", "unspecified"]).optional(),
  condition_text: z.string().nullable().optional(),
  proposition_role: z
    .enum([
      "unconditional",
      "conditional_business_rule",
      "conditional_requirement",
      "conditional_exclusion",
      "exception_gated",
      "double_negation",
      "scoped_requirement",
      "scoped_exclusion",
    ])
    .optional(),
});

export const SourceMessageSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["original", "client_reply"]),
  label: z.string().min(1),
  text: z.string(),
  receivedAt: z.string(),
});

export const DecisionResolutionSchema = z.object({
  decisionId: z.string().min(1),
  kind: z.enum(["client_answer", "explicit_exclusion", "not_applicable", "human_decision"]),
  answerText: z.string().min(1),
  note: z.string().optional(),
  sourceId: z.string().optional(),
  resolvedAt: z.string(),
});

export const AcceptanceConditionSchema = z.object({
  id: z.string().min(1),
  requirementId: z.string().min(1),
  requirementStatement: z.string().min(1),
  given: z.string().min(1),
  when: z.string().min(1),
  then: z.string().min(1),
  status: z.enum(["proposed", "approved", "rejected"]),
  needsReview: z.boolean(),
  untestableReason: z.string().optional(),
  editedByUser: z.boolean().optional(),
});

export const CrossMessageConflictSchema = z.object({
  id: z.string().min(1),
  originalRecordId: z.string().min(1),
  originalSourceId: z.string().min(1),
  originalQuote: z.string().nullable(),
  originalStatement: z.string().min(1),
  replySourceId: z.string().min(1),
  replyQuote: z.string().min(1),
  replyOffsets: z
    .tuple([z.number().int().nonnegative(), z.number().int().nonnegative()])
    .nullable(),
  proposedStatement: z.string().min(1),
  proposedCategory: CategorySchema,
  proposedPolarity: PolaritySchema,
  relationKind: z.enum([
    "new_requirement",
    "explicit_replacement",
    "conflicting_instruction",
    "clarification",
    "unresolved_contradiction",
  ]),
  explanation: z.string().min(1),
  resolutionStatus: z.enum([
    "unresolved",
    "accepted_replacement",
    "kept_original",
    "clarification_requested",
  ]),
});

export const ProjectGraphEdgeSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  edgeType: z.enum([
    "DEPENDS_ON",
    "ENABLES",
    "BLOCKS",
    "CONFLICTS_WITH",
    "REQUIRES_CLARIFICATION",
    "REQUIRES_REVALIDATION",
    "TESTED_BY",
    "SUPERSEDES",
  ]),
  provenance: z.enum(["source_supported", "rule_inferred", "user_defined"]),
  reason: z.string().min(1),
});

export const TimelineSnapshotSchema = z.object({
  version: z.number().int().positive(),
  versionLabel: z.string().optional(),
  timestamp: z.string(),
  trigger: z.enum([
    "initial",
    "requirement_confirmed",
    "requirement_edited",
    "requirement_held",
    "decision_resolved",
    "decision_reopened",
    "reply_patched",
    "manual_added",
  ]),
  description: z.string(),
  readinessScore: z.number().min(0).max(100),
  readinessLabel: z.string(),
  confirmedCount: z.number().int().nonnegative(),
  unclearCount: z.number().int().nonnegative(),
  missingCount: z.number().int().nonnegative(),
  excludedCount: z.number().int().nonnegative(),
  records: z.array(RequirementRecordSchema),
  resolutions: z.record(DecisionResolutionSchema),
  acceptanceConditions: z.array(AcceptanceConditionSchema),
  conflicts: z.array(CrossMessageConflictSchema).optional(),
});

export const WorkspaceSnapshotV2Schema = z.object({
  version: z.literal(2),
  engineMode: z.enum(["hybrid", "offline_fallback"]),
  sources: z.array(SourceMessageSchema).min(1),
  records: z.array(RequirementRecordSchema),
  resolutions: z.record(DecisionResolutionSchema),
  completedChecklistIds: z.record(z.boolean()),
  editedBriefText: z.string(),
  isBriefManuallyEdited: z.boolean(),
  acceptanceConditions: z.array(AcceptanceConditionSchema),
  timeline: z.array(TimelineSnapshotSchema).max(25).optional(),
  dismissedAssumptionIds: z.array(z.string()).max(30).optional(),
  savedAt: z.string(),
});

export const WorkspaceSnapshotSchema = z.object({
  version: z.literal(3),
  uiMode: z.enum(["guided", "expert"]).optional(),
  engineMode: z.enum(["hybrid", "offline_fallback"]),
  sources: z.array(SourceMessageSchema).min(1),
  records: z.array(RequirementRecordSchema),
  resolutions: z.record(DecisionResolutionSchema),
  conflicts: z.array(CrossMessageConflictSchema).optional(),
  userEdges: z.array(ProjectGraphEdgeSchema).optional(),
  completedChecklistIds: z.record(z.boolean()),
  editedBriefText: z.string(),
  isBriefManuallyEdited: z.boolean(),
  acceptanceConditions: z.array(AcceptanceConditionSchema),
  timeline: z.array(TimelineSnapshotSchema).max(25).optional(),
  dismissedAssumptionIds: z.array(z.string()).max(30).optional(),
  savedAt: z.string(),
});

export const EvidenceManifestSchema = z
  .object({
    schemaVersion: z.literal("briefready-manifest-v1"),
    projectId: z.string().min(1),
    snapshotVersion: z.number().int().positive(),
    generatedAt: z.string().min(1),
    includeSources: z.boolean(),
    sources: z.array(
      z.object({
        id: z.string().min(1),
        kind: z.enum(["original", "client_reply"]),
        label: z.string().min(1),
        text: z.string(),
        redacted: z.boolean(),
      })
    ),
    confirmedRequirements: z.array(
      z.object({
        id: z.string().min(1),
        category: CategorySchema,
        statement: z.string().min(1),
        sourceId: z.string().min(1),
        quote: z.string().nullable(),
        offsets: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]).nullable(),
        replySourceId: z.string().nullable().optional(),
        replyQuote: z.string().nullable().optional(),
        replyOffsets: z
          .tuple([z.number().int().nonnegative(), z.number().int().nonnegative()])
          .nullable()
          .optional(),
        verificationMethod: z.enum([
          "deterministic_gate",
          "evidence_recovery",
          "hybrid_semantic",
          "reply_patch",
          "human_edit",
          "builder_proposal",
        ]),
        verificationExplanation: z.string(),
        approvalState: z.enum(["unreviewed", "builder_approved", "client_confirmed", "held"]),
        acceptanceIds: z.array(z.string()),
      })
    ),
    explicitExclusions: z.array(
      z.object({
        id: z.string().min(1),
        category: CategorySchema,
        statement: z.string().min(1),
        quote: z.string().nullable(),
        offsets: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]).nullable(),
      })
    ),
    unclearOrPending: z.array(
      z.object({
        id: z.string().min(1),
        category: CategorySchema,
        statement: z.string().min(1),
        status: RecordStatusSchema,
        approvalState: z.enum(["unreviewed", "builder_approved", "client_confirmed", "held"]),
        flags: z.array(z.string()),
      })
    ),
    manualApprovals: z.array(
      z.object({
        id: z.string().min(1),
        statement: z.string().min(1),
        approvalState: z.enum(["unreviewed", "builder_approved", "client_confirmed", "held"]),
        provenance: z.enum(["client_quote", "client_reply", "builder_proposed"]),
      })
    ),
    revisionHistory: z.array(
      z.object({
        requirementId: z.string().min(1),
        versions: z.array(RevisionEntrySchema),
      })
    ),
    acceptanceConditions: z.array(
      z.object({
        id: z.string().min(1),
        requirementId: z.string().min(1),
        status: z.enum(["proposed", "approved", "rejected"]),
        given: z.string(),
        when: z.string(),
        then: z.string(),
      })
    ),
    trustNotice: z.string().min(1),
    manifestDigestSha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();

export function migrateWorkspaceSnapshot(raw: unknown) {
  const v3 = WorkspaceSnapshotSchema.safeParse(raw);
  if (v3.success) return v3;
  const v2 = WorkspaceSnapshotV2Schema.safeParse(raw);
  if (v2.success) {
    return {
      success: true as const,
      data: {
        ...v2.data,
        version: 3 as const,
        uiMode: "expert" as const,
        conflicts: [],
        userEdges: [],
      },
    };
  }
  return v3;
}

export const StressConstraintProfileSchema = z.object({
  budgetTier: z.enum(["unspecified", "tight", "moderate", "flexible"]),
  timelineTarget: z.enum(["unspecified", "urgent_days", "weeks_2_4", "multi_month"]),
  teamSize: z.enum(["unspecified", "solo", "small_team", "full_squad"]),
  hostingTier: z.enum(["unspecified", "static_free", "managed_cloud", "self_hosted"]),
  complianceNeed: z.enum(["unspecified", "basic_https", "pii_sensitive"]),
  concurrencyExpectation: z.enum(["unspecified", "standard", "high_load"]),
});

export const NegotiationPackageSchema = z.object({
  id: z.enum(["essential_launch", "balanced_delivery", "complete_vision"]),
  name: z.string().min(1).max(120),
  description: z.string().max(500),
  includedIds: z.array(z.string().min(1)),
  optionalIds: z.array(z.string().min(1)),
  deferredIds: z.array(z.string().min(1)),
  mandatoryDependencyWarnings: z.array(
    z.object({
      deferredId: z.string().min(1),
      statement: z.string().min(1),
      reason: z.string().min(1),
    })
  ),
  requiresClientApproval: z.boolean(),
  unresolvedDecisionIds: z.array(z.string()),
  acceptanceCoverageCount: z.number().int().nonnegative(),
  acceptanceTotalCount: z.number().int().nonnegative(),
  tradeoffs: z.array(z.string()),
  relevantConstraints: z.array(z.string()),
  negotiationMessage: z.string(),
  approvalRecorded: z.boolean().optional(),
});

export const HandoverCapsuleV1Schema = z
  .object({
    schemaVersion: z.literal("briefready-capsule-v1"),
    projectId: z.string().min(1),
    projectTitle: z.string().min(1).max(180),
    exportedAt: z.string().min(1),
    includeSources: z.boolean(),
    privacyRedacted: z.boolean(),
    uiMode: z.enum(["guided", "expert"]),
    engineMode: z.enum(["hybrid", "offline_fallback"]),
    sources: z.array(SourceMessageSchema).min(1),
    records: z.array(RequirementRecordSchema),
    resolutions: z.record(DecisionResolutionSchema),
    conflicts: z.array(CrossMessageConflictSchema),
    acceptanceConditions: z.array(AcceptanceConditionSchema),
    completedChecklistIds: z.record(z.boolean()),
    userEdges: z.array(ProjectGraphEdgeSchema),
    editedBriefText: z.string(),
    isBriefManuallyEdited: z.boolean(),
    timeline: z.array(TimelineSnapshotSchema).max(25),
    dismissedAssumptionIds: z.array(z.string()).max(40),
    negotiationPackages: z.array(NegotiationPackageSchema).max(5).optional(),
    stressConstraints: StressConstraintProfileSchema.optional(),
    integrityDigestSha256: z.string().regex(/^[0-9a-f]{64}$/).optional(),
    trustNotice: z.string().min(1),
  })
  .strict();

export const ExtractApiInputSchema = z.object({
  text: z.string().min(1).max(8000),
});
