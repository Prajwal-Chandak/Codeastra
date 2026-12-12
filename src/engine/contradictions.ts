import { ensureUniqueRecordIds } from "./gate.ts";
import { segmentClauses } from "./recovery.ts";
import type {
  Category,
  CrossMessageConflict,
  CrossMessageRelationKind,
  Polarity,
  RequirementRecord,
  RevisionEntry,
  SourceMessage,
} from "./types.ts";

interface ConceptMatcher {
  concept: string;
  category: Category;
  regex: RegExp;
}

const CONFLICT_CONCEPTS: ConceptMatcher[] = [
  {
    concept: "payments",
    category: "payments",
    regex: /\b(upi|razorpay|stripe|paypal|payment\s+gateway|online\s+payments?|payments?|checkout|card\s+payments?|cod|cash\s+on\s+delivery)\b/i,
  },
  {
    concept: "login_auth",
    category: "features",
    regex: /\b(login|accounts?|customer\s+accounts?|sign\s*in|auth(?:entication)?|guest\s+only)\b/i,
  },
  {
    concept: "ordering",
    category: "features",
    regex: /\b(online\s+ordering|whatsapp\s+ordering|cart|order\s+management|delivery\s+tracking)\b/i,
  },
  {
    concept: "booking",
    category: "features",
    regex: /\b(booking|appointment|reservation|slot\s+locking)\b/i,
  },
  {
    concept: "chatbot",
    category: "features",
    regex: /\b(chatbot|chat\s*bot|live\s+chat|virtual\s+assistant)\b/i,
  },
  {
    concept: "roles_permissions",
    category: "features",
    regex: /\b(admin\s+panel|role[-\s]*based|rbac|staff\s+portal|permissions?|multi[-\s]*tenant|analytics\s+dashboard|dashboard)\b/i,
  },
  {
    concept: "notifications",
    category: "features",
    regex: /\b(email\s+notifications?|sms\s+alerts?|reminders?|whatsapp\s+alerts?|slack\s+notifications?)\b/i,
  },
  {
    concept: "inventory_cms",
    category: "features",
    regex: /\b(inventory|cms|blog|catalog(?:ue)?|listings?|document\s+upload|portfolio)\b/i,
  },
  {
    concept: "scope_pages",
    category: "scope_pages",
    regex: /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[-\s]+pages?\b/i,
  },
  {
    concept: "timeline",
    category: "timeline",
    regex: /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i,
  },
  {
    concept: "content_owner",
    category: "content_owner",
    regex: /\b(copy|content|photos?|images?|hosting|domain|menu\s+items?)\b/i,
  },
];

const NEGATIVE_REPLY_RX = /\b(no|not|don't|do\s+not|without|skip|exclude|never|drop|remove|cancel)\b/i;
const REPLACEMENT_CUE_RX = /\b(now\s+want|instead|actually|changed?\s+our\s+mind|switch\s+to|replace|rather\s+than|make\s+it)\b/i;
const POSITIVE_WANT_RX = /\b(want|need|include|add|require|enable|support|prefer|yes)\b/i;

function matchConcepts(text: string): ConceptMatcher[] {
  return CONFLICT_CONCEPTS.filter((c) => c.regex.test(text));
}

function makeConflictRevision(
  version: number,
  action: RevisionEntry["action"],
  newStatement: string,
  note: string,
  previousStatement?: string
): RevisionEntry {
  return {
    version,
    timestamp: new Date().toISOString(),
    action,
    previousStatement,
    newStatement,
    note,
  };
}

/**
 * Classifies clauses in a follow-up client reply against existing requirements across
 * all prior source messages (`src_orig` and earlier replies). Never silently overwrites
 * earlier statements; surfaces explicit CrossMessageConflicts when reversals/changes appear.
 */
export function analyzeCrossMessageReply(
  existingRecords: RequirementRecord[],
  _sources: SourceMessage[],
  replyText: string,
  replySourceId: string
): CrossMessageConflict[] {
  const trimmed = replyText.trim();
  if (!trimmed) return [];

  const clauses = segmentClauses(trimmed);
  const conflicts: CrossMessageConflict[] = [];
  const seenKey = new Set<string>();
  let seq = 1;

  for (const clause of clauses) {
    const matchedConcepts = matchConcepts(clause.text);
    if (matchedConcepts.length === 0) continue;

    const replyIsNeg = NEGATIVE_REPLY_RX.test(clause.text);
    const replyPolarity: Polarity = replyIsNeg ? "excluded" : "required";
    const hasReplacementCue = REPLACEMENT_CUE_RX.test(clause.text);
    const hasPositiveWant = POSITIVE_WANT_RX.test(clause.text);

    for (const concept of matchedConcepts) {
      const prior = existingRecords.find((r) => {
        if (r.superseded_by) return false;
        const hay = `${r.statement} ${r.source_quote ?? ""} ${r.reply_quote ?? ""}`;
        return (
          r.category === concept.category &&
          concept.regex.test(hay) &&
          r.status !== "missing"
        );
      });

      if (!prior) continue;

      const key = `${prior.id}:${clause.start}`;
      if (seenKey.has(key)) continue;

      const priorNeg = prior.polarity === "excluded";
      const polarityFlipped = priorNeg !== replyIsNeg;
      const sameExactNum =
        concept.concept === "scope_pages" &&
        (prior.source_quote ?? prior.statement).match(/\d+|one|two|three|four|five|six|seven|eight|nine|ten/i)?.[0]?.toLowerCase() ===
          clause.text.match(/\d+|one|two|three|four|five|six|seven|eight|nine|ten/i)?.[0]?.toLowerCase();

      let relationKind: CrossMessageRelationKind | null = null;
      let explanation = "";

      if (polarityFlipped && (hasReplacementCue || hasPositiveWant || replyIsNeg)) {
        relationKind = hasReplacementCue ? "explicit_replacement" : "conflicting_instruction";
        explanation = priorNeg
          ? `Original message (${prior.source_id ?? "src_orig"}) excluded ${concept.concept.replace("_", " ")} ("${prior.source_quote ?? prior.statement}"), while follow-up ${replySourceId} requests "${clause.text}".`
          : `Original message (${prior.source_id ?? "src_orig"}) specified "${prior.source_quote ?? prior.statement}", while follow-up ${replySourceId} reverses/excludes it ("${clause.text}").`;
      } else if (
        concept.concept === "scope_pages" &&
        prior.status === "confirmed" &&
        !sameExactNum
      ) {
        relationKind = hasReplacementCue ? "explicit_replacement" : "unresolved_contradiction";
        explanation = `Page scope changed from "${prior.source_quote ?? prior.statement}" to "${clause.text}" across messages.`;
      } else if (prior.status === "unclear") {
        relationKind = "clarification";
        explanation = `Follow-up ${replySourceId} clarifies previously undecided "${prior.statement}" with "${clause.text}".`;
      }

      if (!relationKind) continue;
      seenKey.add(key);

      conflicts.push({
        id: `conflict_${replySourceId}_${seq++}`,
        originalRecordId: prior.id,
        originalSourceId: prior.source_id ?? "src_orig",
        originalQuote: prior.source_quote ?? prior.reply_quote ?? null,
        originalStatement: prior.statement,
        replySourceId,
        replyQuote: clause.text,
        replyOffsets: [clause.start, clause.end],
        proposedStatement: clause.text,
        proposedCategory: concept.category,
        proposedPolarity: replyPolarity,
        relationKind,
        explanation,
        resolutionStatus: "unresolved",
      });
    }
  }

  return conflicts;
}

export type ConflictResolutionAction =
  | "accept_replacement"
  | "keep_original"
  | "request_clarification";

/**
 * Resolves a CrossMessageConflict explicitly on user choice without erasing historical provenance.
 */
export function resolveCrossMessageConflict(
  records: RequirementRecord[],
  conflicts: CrossMessageConflict[],
  conflictId: string,
  action: ConflictResolutionAction
): {
  updatedRecords: RequirementRecord[];
  updatedConflicts: CrossMessageConflict[];
} {
  const conflict = conflicts.find((c) => c.id === conflictId);
  if (!conflict) {
    return { updatedRecords: records, updatedConflicts: conflicts };
  }

  let nextRecords = records.map((r) => ({ ...r }));

  if (action === "accept_replacement") {
    const newId = `rep_${conflict.id}`;
    const existingReplacement = nextRecords.some((r) => r.id === newId);

    nextRecords = nextRecords.map((r) => {
      if (r.id !== conflict.originalRecordId) return r;
      const nextVer = (r.version ?? 1) + 1;
      const tags = new Set((r.tags ?? []).filter((t) => t !== "Confirmed (v2)"));
      tags.add("Superseded");
      return {
        ...r,
        status: "unclear",
        verified: false,
        superseded_by: newId,
        tags: Array.from(tags),
        version: nextVer,
        edit_history: [
          ...(r.edit_history ?? []),
          makeConflictRevision(
            nextVer,
            "patched",
            r.statement,
            `Superseded by accepted client follow-up (${conflict.replySourceId}): "${conflict.replyQuote}"`
          ),
        ],
      };
    });

    if (!existingReplacement) {
      nextRecords.push({
        id: newId,
        category: conflict.proposedCategory,
        statement:
          conflict.proposedPolarity === "excluded"
            ? `Excluded by client reply: ${conflict.replyQuote}`
            : `Updated by client reply: ${conflict.replyQuote}`,
        status: "confirmed",
        polarity: conflict.proposedPolarity,
        source_id: conflict.replySourceId,
        source_quote: conflict.replyQuote,
        clause_text: conflict.replyQuote,
        offsets: conflict.replyOffsets,
        reply_source_id: conflict.replySourceId,
        reply_quote: conflict.replyQuote,
        reply_offsets: conflict.replyOffsets,
        dependencies: [],
        provenance: "client_reply",
        supports_claim: "yes",
        evidence_valid: true,
        semantic_support: "verified",
        verified: true,
        approval_state: "client_confirmed",
        verification_method: "reply_patch",
        verification_explanation: `Explicit replacement accepted from ${conflict.replySourceId} superseding ${conflict.originalRecordId}.`,
        supersedes: conflict.originalRecordId,
        version: 1,
        tags: ["Confirmed (Reply Replacement)"],
        edit_history: [
          makeConflictRevision(
            1,
            "patched",
            conflict.replyQuote,
            `Accepted replacement from ${conflict.replySourceId} (supersedes ${conflict.originalRecordId})`
          ),
        ],
      });
    }
  } else if (action === "request_clarification") {
    nextRecords = nextRecords.map((r) => {
      if (r.id !== conflict.originalRecordId) return r;
      const nextVer = (r.version ?? 1) + 1;
      const flags = new Set(r.flags ?? []);
      flags.add("CONTRADICTION");
      return {
        ...r,
        status: "unclear",
        verified: false,
        approval_state: "held",
        flags: Array.from(flags),
        contradiction_quotes: [
          ...(r.contradiction_quotes ?? []),
          conflict.originalQuote ?? r.statement,
          conflict.replyQuote,
        ],
        version: nextVer,
        edit_history: [
          ...(r.edit_history ?? []),
          makeConflictRevision(
            nextVer,
            "held",
            r.statement,
            `Held due to cross-message conflict with ${conflict.replySourceId}: "${conflict.replyQuote}"`
          ),
        ],
      };
    });
  }

  const nextStatus: CrossMessageConflict["resolutionStatus"] =
    action === "accept_replacement"
      ? "accepted_replacement"
      : action === "keep_original"
      ? "kept_original"
      : "clarification_requested";

  const updatedConflicts = conflicts.map((c) =>
    c.id === conflictId ? { ...c, resolutionStatus: nextStatus } : c
  );

  return {
    updatedRecords: ensureUniqueRecordIds(nextRecords),
    updatedConflicts,
  };
}
