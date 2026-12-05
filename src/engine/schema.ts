import { z } from "zod";
import { CATEGORIES } from "./types.ts";

export const CategorySchema = z.enum(CATEGORIES);
export const RecordStatusSchema = z.enum(["confirmed", "unclear", "missing"]);
export const PolaritySchema = z.enum(["required", "excluded", "tentative"]);
export const SupportRatingSchema = z.enum(["yes", "partial", "no"]);

export const LlmCandidateRecordSchema = z
  .object({
    id: z.string().min(1),
    category: CategorySchema,
    statement: z.string().min(1),
    status: RecordStatusSchema,
    polarity: PolaritySchema,
    source_quote: z.string().nullable(),
    dependencies: z.array(z.string()),
    supports_claim: SupportRatingSchema,
  })
  .strict();

export const AmbiguityCandidateSchema = z
  .object({
    phrase: z.string().min(1),
    category: CategorySchema,
    reason: z.string().min(1),
    severity: z.enum(["high", "medium", "low"]).optional(),
  })
  .strict();

/**
 * Mandatory Phase 1 LLM Response Schema:
 * ONLY records[] (with supports_claim) and ambiguity_candidates[]. Nothing else.
 */
export const LlmExtractionSchema = z
  .object({
    records: z.array(LlmCandidateRecordSchema),
    ambiguity_candidates: z.array(AmbiguityCandidateSchema),
  })
  .strict();

export const RequirementRecordSchema = z.object({
  id: z.string().min(1),
  category: CategorySchema,
  statement: z.string().min(1),
  status: RecordStatusSchema,
  polarity: PolaritySchema,
  source_quote: z.string().nullable(),
  offsets: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]).nullable(),
  dependencies: z.array(z.string()),
  provenance: z.enum(["client_quote", "builder_proposed"]),
  supports_claim: SupportRatingSchema.optional(),
  user_edited: z.boolean().optional(),
  verified: z.boolean().optional(),
  flags: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  version: z.number().int().positive().optional(),
  contradiction_quotes: z.array(z.string()).optional(),
  actor: z.enum(["client", "builder", "unspecified"]).optional(),
});

export const ExtractApiInputSchema = z.object({
  text: z.string().min(1).max(8000),
});
