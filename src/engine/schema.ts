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
  stale_evidence: z.boolean().optional(),
  user_edited: z.boolean().optional(),
  verified: z.boolean().optional(),
  flags: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  version: z.number().int().positive().optional(),
  edit_history: z.array(RevisionEntrySchema).optional(),
  contradiction_quotes: z.array(z.string()).optional(),
  actor: z.enum(["client", "builder", "unspecified"]).optional(),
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

export const TimelineSnapshotSchema = z.object({
  version: z.number().int().positive(),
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
});

export const WorkspaceSnapshotSchema = z.object({
  version: z.literal(2),
  engineMode: z.enum(["hybrid", "offline_fallback"]),
  sources: z.array(SourceMessageSchema).min(1),
  records: z.array(RequirementRecordSchema),
  resolutions: z.record(DecisionResolutionSchema),
  completedChecklistIds: z.record(z.boolean()),
  editedBriefText: z.string(),
  isBriefManuallyEdited: z.boolean(),
  acceptanceConditions: z.array(AcceptanceConditionSchema),
  timeline: z.array(TimelineSnapshotSchema).max(20).optional(),
  dismissedAssumptionIds: z.array(z.string()).max(30).optional(),
  savedAt: z.string(),
});

export const ExtractApiInputSchema = z.object({
  text: z.string().min(1).max(8000),
});
