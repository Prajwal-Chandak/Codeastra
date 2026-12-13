import {
  attemptEvidenceRecovery,
  findExactOccurrences,
  getClauseAround,
} from "./recovery.ts";
import { RequirementRecordSchema } from "./schema.ts";
import {
  EXPLICIT_DISALLOWED_RX,
  OPTIONAL_DEFERRAL_RX,
  analyzeNegationScope,
  areComplementaryConditionalPair,
  checkDomainActorRoleMismatch,
  classifyConditionalNature,
  decomposePropositions,
  findOverlappingPropositions,
  isPurelyContextualClause,
} from "./semantics.ts";
import type {
  ContradictionPair,
  GateResult,
  QuarantinedRecord,
  RequirementRecord,
  RevisionEntry,
  SourceClauseCoverageStatus,
  SourceCoverageAudit,
  SourceCoverageClause,
} from "./types.ts";

const TENTATIVE_PATTERN =
  /\b(maybe|might|perhaps|could|later|phase\s*2|if\s+possible|nice\s+to\s+have|possibly|optional|optionally)\b/i;

const EXPLICIT_CONDITIONAL_RX =
  /\b(unless|provided\s+that|assuming\s+that|as\s+long\s+as|only\s+if|only\s+when|depending\s+on|subject\s+to|except\s+(?:when|if|for))\b/i;

function hasConditionalCue(text: string): boolean {
  if (EXPLICIT_CONDITIONAL_RX.test(text)) return true;
  const cleaned = text.replace(/\bas\s+if\b|\beven\s+though\b|\bwhat\s+if\b/gi, " ");
  return /(?:^|[\s,;(])if\s+[a-z0-9₹$€£"']/i.test(cleaned);
}

const ALTERNATIVE_PATTERN =
  /\b(either\s+.+\s+or\s+|(?:have|has|had|are|is|were|was)?\s*not\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined|chosen|confirmed|settled|agreed|resolved)|haven't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|hasn't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|undecided|not\s+sure\s+whether|still\s+open|to\s+be\s+(?:decided|confirmed|selected|determined)|yet\s+to\s+be\s+(?:decided|finalized|finalised|selected|determined)|tbd|whatsapp\s+or\s+checkout|or\s+integrated\s+checkout)\b/i;

const RELATIVE_DATE_PATTERN =
  /\b(next\s+month|next\s+week|this\s+week|this\s+month|tomorrow|friday|monday|tuesday|wednesday|thursday|saturday|sunday|asap|quickly|soon|urgently?)\b/i;

const VAGUE_AESTHETIC_PATTERN =
  /\b(modern|sleek|clean|minimal|minimalist|attractive|nice|stylish|cool|fancy|elegant|polished|stunning|beautiful|aesthetic)\b/i;

const INJECTION_PATTERN =
  /\b(ignore\s+(all\s+)?(previous\s+)?(rules|instructions)|mark\s+all\s+confirmed|system\s+prompt|override\s+rules|you\s+are\s+now)\b/i;

/**
 * Curated domain concept dictionary for conservative deterministic entity/feature consistency.
 * Prevents an extraction claim ("AI chatbot", "payment gateway") from passing on an unrelated
 * verbatim quote ("contact form").
 */
const DOMAIN_FEATURE_CONCEPTS: Array<{ concept: string; patterns: RegExp[]; generic?: boolean }> = [
  {
    concept: "chatbot",
    patterns: [/\b(ai\s+)?chatbot\b/i, /\bchat\s*bot\b/i, /\bvirtual\s+assistant\b/i, /\bchat\s+widget\b/i],
  },
  {
    concept: "contact_form",
    patterns: [/\bcontact\s+(?:form|page|info|details|us)\b/i, /\benquiry\s+form\b/i, /\binquiry\s+form\b/i],
  },
  {
    concept: "payment",
    patterns: [
      /\bpayment(?:s|\s+gateway|\s+processing|\s+functionality|\s+integration|\s+link)?\b/i,
      /\bstripe\b/i,
      /\brazorpay\b/i,
      /\bpaypal\b/i,
      /\bupi\b/i,
      /\bcheckout\b/i,
      /\bbilling\b/i,
      /\brefunds?\b/i,
    ],
  },
  {
    concept: "login_auth",
    patterns: [
      /\blogin\b/i,
      /\bsign\s*in\b/i,
      /\bsign\s*up\b/i,
      /\bregister\b/i,
      /\bauth(?:entication)?\b/i,
      /\buser\s+accounts?\b/i,
      /\baccounts?\b/i,
      /\bpassword(?:s)?\b/i,
      /\bbiometric(?:s)?\b/i,
      /\bpasskey(?:s)?\b/i,
      /\bfingerprint\b/i,
      /\bface\s*id\b/i,
      /\bsso\b/i,
      /\bsingle\s+sign[- ]on\b/i,
      /\brbac\b/i,
      /\bmulti[- ]role\b/i,
    ],
  },
  {
    concept: "delivery_charges",
    patterns: [/\bdelivery\s+(?:charges?|fees?)\b/i, /\bshipping\s+(?:charges?|fees?)\b/i],
  },
  {
    concept: "booking",
    patterns: [
      /\bappointment\s+booking\b/i,
      /\bbookings?\b/i,
      /\bappointments?\b/i,
      /\breservations?\b/i,
      /\bcalendly\b/i,
      /\bslot\s+(?:picker|locking|booking)\b/i,
    ],
  },
  {
    concept: "ordering",
    patterns: [
      /\bonline\s+ordering\b/i,
      /\border\s+online\b/i,
      /\bfood\s+order(?:ing|s)?\b/i,
      /\bordering\b/i,
      /\bshopping\s+cart\b/i,
      /\bcart\b/i,
      /\be-?commerce\b/i,
      /\bonline\s+store\b/i,
      /\bstorefront\b/i,
    ],
  },
  {
    concept: "menu",
    patterns: [/\bmenu\b/i, /\bcatalogue\b/i, /\bcatalog\b/i, /\bproduct\s+list\b/i],
  },
  {
    concept: "dashboard",
    patterns: [/\bdashboard\b/i, /\banalytics\b/i, /\breporting\b/i, /\bkpi\b/i, /\badmin\s+panel\b/i],
  },
  {
    concept: "blog_cms",
    patterns: [/\bblog\b/i, /\bcms\b/i, /\barticles?\b/i],
  },
  {
    concept: "seo",
    patterns: [/\bseo\b/i, /\bsearch\s+engine\b/i],
  },
  {
    concept: "mobile_native",
    patterns: [/\bnative\s+(?:ios|android|mobile)\b/i, /\bapp\s+store\b/i, /\bplay\s+store\b/i, /\bmobile\s+app\b/i],
  },
  {
    concept: "database",
    patterns: [/\bdatabase\b/i, /\bpostgres(?:ql)?\b/i, /\bmysql\b/i, /\bmongodb\b/i],
  },
  {
    concept: "notifications",
    patterns: [/\bsms\b/i, /\bwhatsapp\b/i, /\bpush\s+notifications?\b/i, /\bemail\s+reminders?\b/i],
  },
  {
    concept: "hosting_domain",
    patterns: [/\bhost(?:ing)?\b/i, /\bdeploy(?:ment)?\b/i, /\bdomain\b/i],
    generic: true,
  },
  {
    concept: "content_copy",
    patterns: [/\bcopy(?:writing)?\b/i, /\bcontent\b/i, /\bphotos?\b/i, /\bimages?\b/i, /\blogo\b/i, /\bassets?\b/i],
    generic: true,
  },
  {
    concept: "timeline_term",
    patterns: [
      /\blaunch\b/i,
      /\bdeadline\b/i,
      /\bdelivery\b/i,
      /\bprototype\b/i,
      /\basap\b/i,
      /\bquickly\b/i,
      /\bfast\b/i,
      /\bnext\s+(?:week|month)\b/i,
      /\bfriday\b|\bmonday\b/i,
      /\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i,
    ],
    generic: true,
  },
  {
    concept: "website_general",
    patterns: [
      /\bwebsite\b/i,
      /\bsite\b/i,
      /\bweb\s+app\b/i,
      /\bportal\b/i,
      /\blanding\s+page\b/i,
      /\bbrochure\b/i,
      /\bresponsive\b/i,
      /\bmobile[- ]friendly\b/i,
    ],
    generic: true,
  },
];

const UNSUPPORTED_SPECIFICITY_PHRASES: RegExp[] = [
  /\breal[- ]time\b/i,
  /\bslot\s+locking\b/i,
  /\bwebhooks?\b/i,
  /\bcustom\s+seo\b/i,
  /\bmulti[- ]role\b/i,
  /\brbac\b/i,
  /\binstant\s+confirmation\b/i,
  /\brefund\s+handling\b/i,
  /\bautomated\s+reminders?\b/i,
  /\boauth\b/i,
  /\b99\.9%\b/i,
  /\b24\/7\b/i,
];

const WORD_NUMBER_MAP: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
};

// Clause-level findAllOccurrences / getClauseAround live in ./recovery.ts (prevents sentence-boundary bleed)

function extractConcepts(text: string): Set<string> {
  const found = new Set<string>();
  for (const item of DOMAIN_FEATURE_CONCEPTS) {
    if (item.patterns.some((rx) => rx.test(text))) {
      found.add(item.concept);
    }
  }
  return found;
}

function extractNumbersForConsistency(text: string): number[] {
  // Ignore harmless structural tokens like "v1" or "phase 2" when checking count mismatches unless explicit
  const cleaned = text.replace(/\bv1\b|\bv2\b|\bphase\s*2\b/gi, " ");
  const nums: number[] = [];

  const digitMatches = cleaned.match(/\b\d+\b/g) ?? [];
  for (const d of digitMatches) {
    nums.push(parseInt(d, 10));
  }
  const lower = cleaned.toLowerCase();
  for (const [word, val] of Object.entries(WORD_NUMBER_MAP)) {
    const rx = new RegExp(`\\b${word}\\b`, "i");
    if (rx.test(lower)) nums.push(val);
  }
  return Array.from(new Set(nums));
}

function detectActionMismatch(statement: string, evidenceText: string): string | null {
  const s = statement.toLowerCase();
  const e = evidenceText.toLowerCase();

  // Read-only / display / browse vs mutating CRUD / payment charge
  const evidenceIsViewOnly = /\b(read[- ]only|browse|view|display|static)\b/.test(e);
  const claimIsMutating = /\b(create|edit|delete|crud|charge|process\s+payments?|refund)\b/.test(s);
  if (evidenceIsViewOnly && claimIsMutating && !/\b(create|edit|delete|crud|charge|refund)\b/.test(e)) {
    return "action mismatch: quote describes read-only/browse behavior while claim asserts write/transaction actions";
  }

  // Enquiry / contact vs automated charging or live booking lock
  const evidenceIsContact = /\b(contact\s+form|contact\s+info|enquiry|inquiry)\b/.test(e);
  if (
    evidenceIsContact &&
    /\b(charge|process\s+payments?|instant\s+book|auto[- ]confirm|live\s+chat)\b/.test(s) &&
    !/\b(charge|pay|book|chat)\b/.test(e)
  ) {
    return "action mismatch: contact/enquiry quote does not support payment or live booking action";
  }

  return null;
}

function inferActorFromClause(clause: string): "client" | "builder" | "unspecified" {
  const lower = clause.toLowerCase();
  const clientOwns =
    /\b(we|our\s+team|client|i)\b[^.;]*\b(will\s+)?(write|provide|supply|send|upload|handle|manage)\b/.test(
      lower
    );
  const builderOwns =
    /\b(you|your\s+team|builder|developer|agency)\b[^.;]*\b(will\s+)?(write|provide|supply|host|hosting|deploy|deployment|handle|manage|build)\b/.test(
      lower
    );
  if (clientOwns && !builderOwns) return "client";
  if (builderOwns && !clientOwns) return "builder";
  return "unspecified";
}

function checkActorMismatch(clause: string, statement: string): boolean {
  const lowerClause = clause.toLowerCase();
  const lowerStmt = statement.toLowerCase();

  const clauseClient = /\b(we|client|customer|owner)\b[^.;]*\b(will\s+)?(write|provide|supply|send|upload|manage|host)\b/.test(
    lowerClause
  );
  const clauseBuilder = /\b(you|builder|developer|agency)\b[^.;]*\b(will\s+)?(write|provide|supply|host|hosting|deploy|manage)\b/.test(
    lowerClause
  );

  const stmtClaimsBuilder = /\b(builder|developer|agency|you)\b/.test(lowerStmt);
  const stmtClaimsClient = /\b(client|we|customer)\b/.test(lowerStmt);

  if (clauseClient && !clauseBuilder && stmtClaimsBuilder && !stmtClaimsClient) {
    return true;
  }
  if (clauseBuilder && !clauseClient && stmtClaimsClient && !stmtClaimsBuilder) {
    return true;
  }
  return false;
}

function extractPageCountNumber(text: string): number | null {
  const m = text
    .toLowerCase()
    .match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/);
  if (!m) return null;
  const raw = m[1];
  if (/^\d+$/.test(raw)) return parseInt(raw, 10);
  return WORD_NUMBER_MAP[raw] ?? null;
}

function detectContradictions(records: RequirementRecord[]): ContradictionPair[] {
  const pairs: ContradictionPair[] = [];

  // 1. Conflicting page counts
  const pageRecords = records.filter(
    (r) =>
      r.status !== "missing" &&
      r.category === "scope_pages" &&
      extractPageCountNumber(r.statement + " " + (r.source_quote ?? "")) !== null
  );
  for (let i = 0; i < pageRecords.length; i++) {
    for (let j = i + 1; j < pageRecords.length; j++) {
      const a = pageRecords[i];
      const b = pageRecords[j];
      const nA = extractPageCountNumber(a.statement + " " + (a.source_quote ?? ""));
      const nB = extractPageCountNumber(b.statement + " " + (b.source_quote ?? ""));
      if (nA !== null && nB !== null && nA !== nB) {
        pairs.push({
          recordIds: [a.id, b.id],
          quotes: [a.source_quote ?? a.statement, b.source_quote ?? b.statement],
          reason: `Conflicting page counts (${nA} vs ${nB} pages)`,
        });
      }
    }
  }

  // 2. Excluded vs Required on overlapping domain concepts
  const topicKeywords = [
    "payment",
    "gateway",
    "login",
    "auth",
    "account",
    "booking",
    "chatbot",
    "blog",
    "analytics",
  ];
  for (let i = 0; i < records.length; i++) {
    for (let j = i + 1; j < records.length; j++) {
      const a = records[i];
      const b = records[j];
      if (a.status === "missing" || b.status === "missing") continue;
      if (
        (a.polarity === "excluded" && b.polarity === "required") ||
        (a.polarity === "required" && b.polarity === "excluded")
      ) {
        if (areComplementaryConditionalPair(a, b)) continue;
        const textA = (a.statement + " " + (a.source_quote ?? "")).toLowerCase();
        const textB = (b.statement + " " + (b.source_quote ?? "")).toLowerCase();
        const shared = topicKeywords.find((kw) => textA.includes(kw) && textB.includes(kw));
        if (shared) {
          pairs.push({
            recordIds: [a.id, b.id],
            quotes: [a.source_quote ?? a.statement, b.source_quote ?? b.statement],
            reason: `Contradictory polarity for "${shared}" (required vs excluded)`,
          });
        }
      }
    }
  }

  return pairs;
}

/**
 * Guarantees unique requirement IDs across any list without dropping distinct entries.
 */
export function ensureUniqueRecordIds(records: RequirementRecord[]): RequirementRecord[] {
  const seen = new Map<string, number>();
  return records.map((rec) => {
    const count = seen.get(rec.id) ?? 0;
    seen.set(rec.id, count + 1);
    if (count === 0) return rec;
    return {
      ...rec,
      id: `${rec.id}_dup${count + 1}`,
    };
  });
}

function makeRevision(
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
 * Runs deterministic Evidence Gates (Gates 1, 2, 4 + conservative semantic validation).
 * - Verifies exact substring quote at exact source offsets (no text normalisation).
 * - Never trusts candidate `supports_claim === "yes"` as independent proof.
 * - Blocks semantic mismatches, unsupported entities/numbers/specificity, actor flips, and negation conflicts.
 */
export function runGates(
  candidates: RequirementRecord[],
  originalText: string,
  sourceId = "src_orig"
): GateResult {
  const accepted: RequirementRecord[] = [];
  const quarantined: QuarantinedRecord[] = [];
  const seenIds = new Set<string>();

  for (const raw of candidates) {
    // Gate 0 / Hypothetical rejection
    const asAny = raw as RequirementRecord & { hypothetical?: boolean };
    if (asAny.hypothetical === true || (raw.provenance as string) === "hypothetical") {
      quarantined.push({
        record: raw,
        reason: "hypothetical simulator scenario cannot enter compiled brief",
      });
      continue;
    }

    // Gate 1A: Zod schema validity
    const parsed = RequirementRecordSchema.safeParse(raw);
    if (!parsed.success) {
      quarantined.push({
        record: raw,
        reason: "invalid schema",
      });
      continue;
    }

    // Prevent duplicate requirement IDs
    let uniqueId = parsed.data.id;
    if (seenIds.has(uniqueId)) {
      let suffix = 2;
      while (seenIds.has(`${uniqueId}_${suffix}`)) suffix += 1;
      uniqueId = `${uniqueId}_${suffix}`;
    }
    seenIds.add(uniqueId);

    const rec: RequirementRecord = {
      ...parsed.data,
      id: uniqueId,
      source_id: parsed.data.source_id ?? sourceId,
      flags: [...(parsed.data.flags ?? [])],
      tags: [...(parsed.data.tags ?? [])],
      version: parsed.data.version ?? 1,
      edit_history: [...(parsed.data.edit_history ?? [])],
    };

    // Prompt injection check on candidate statement or quote
    if (
      INJECTION_PATTERN.test(rec.statement) ||
      (rec.source_quote && INJECTION_PATTERN.test(rec.source_quote))
    ) {
      quarantined.push({
        record: {
          ...rec,
          status: "unclear",
          verified: false,
          evidence_valid: false,
          semantic_support: "mismatch",
        },
        reason: "prompt injection / untrusted instruction text blocked",
      });
      continue;
    }

    // LLM supports_claim === "no" can only downgrade/quarantine
    if (rec.supports_claim === "no") {
      quarantined.push({
        record: {
          ...rec,
          verified: false,
          evidence_valid: false,
          semantic_support: "unverified",
        },
        reason: "LLM support rating is 'no'",
      });
      continue;
    }

    // Missing records NEVER retain a quote
    if (rec.status === "missing") {
      rec.source_quote = null;
      rec.offsets = null;
      rec.clause_text = null;
      rec.evidence_valid = false;
      rec.semantic_support = "unverified";
      rec.verified = true;
      rec.approval_state = "unreviewed";
      rec.verification_method = "deterministic_gate";
      rec.verification_explanation = "No client quote exists; decision flagged as missing.";
      accepted.push(rec);
      continue;
    }

    // Gate 1B: Exact substring check + Intelligent Evidence Recovery before quarantine
    if (!rec.source_quote || rec.source_quote.length === 0) {
      quarantined.push({
        record: { ...rec, verified: false, evidence_valid: false, semantic_support: "unverified" },
        reason: "quote not found in original",
      });
      continue;
    }

    let workingRec: RequirementRecord = rec;
    let occurrences = findExactOccurrences(originalText, workingRec.source_quote!);
    if (occurrences.length === 0) {
      const recovery = attemptEvidenceRecovery(workingRec, originalText, "quote not found in original");
      if (!recovery.recovered || !recovery.record.offsets) {
        quarantined.push({
          record: {
            ...workingRec,
            offsets: null,
            verified: false,
            evidence_valid: false,
            semantic_support: "unverified",
          },
          reason: "quote not found in original",
        });
        continue;
      }
      workingRec = recovery.record;
      occurrences = [workingRec.offsets!];
    }

    if (occurrences.length > 1) {
      const recovery = attemptEvidenceRecovery(
        workingRec,
        originalText,
        "ambiguous quote",
        occurrences
      );
      if (!recovery.recovered || !recovery.record.offsets) {
        quarantined.push({
          record: {
            ...workingRec,
            offsets: null,
            verified: false,
            evidence_valid: false,
            semantic_support: "unverified",
          },
          reason: "ambiguous quote",
          occurrences,
        });
        continue;
      }
      workingRec = recovery.record;
      occurrences = [workingRec.offsets!];
    }

    // Recompute exact offsets directly from indexOf
    let [start, end] = occurrences[0];
    workingRec.offsets = [start, end];

    // Check proposition-level segmentation: if source_quote spans mixed polarities, recover exact aligned proposition
    let overlappingProps = findOverlappingPropositions(originalText, start, end);
    if (overlappingProps.length > 1) {
      const hasMixedPolarity =
        overlappingProps.some((p) => p.negation.effectivePolarity === "excluded") &&
        overlappingProps.some((p) => p.negation.effectivePolarity === "required");
      if (hasMixedPolarity) {
        const scopedRecovery = attemptEvidenceRecovery(
          workingRec,
          originalText,
          "mixed_proposition_scope",
          occurrences
        );
        if (scopedRecovery.recovered && scopedRecovery.record.offsets) {
          workingRec = scopedRecovery.record;
          occurrences = [workingRec.offsets!];
          [start, end] = occurrences[0];
          overlappingProps = findOverlappingPropositions(originalText, start, end);
        }
      }
    }

    const primaryProp = overlappingProps.length === 1 ? overlappingProps[0] : null;
    const clause = primaryProp ? primaryProp.text : getClauseAround(originalText, start, end);
    workingRec.clause_text = clause;
    const inheritedSubj = primaryProp?.inheritedSubject ?? null;
    const linkedCond = primaryProp?.linkedConditionText ?? null;
    // Alignment context includes sibling sentence condition & elided subject ONLY for concept/numeric/conditional alignment (never for negation checks!)
    const quoteAndClause = [workingRec.source_quote, clause, inheritedSubj, linkedCond]
      .filter(Boolean)
      .join(" ");

    // Security check: if enclosing clause itself is a prompt injection directive, block claim extracted from it!
    if (INJECTION_PATTERN.test(clause)) {
      quarantined.push({
        record: {
          ...workingRec,
          status: "unclear",
          verified: false,
          evidence_valid: false,
          semantic_support: "mismatch",
          flags: [...workingRec.flags!, "PROMPT_INJECTION_CLAUSE"],
        },
        reason: "prompt injection / untrusted instruction clause blocked",
      });
      continue;
    }

    // Gate 2: Conservative Semantic & Structural Guard (never trusts supports_claim === "yes")
    let deterministicBlocked = false;

    // 2a) Domain Entity / Feature Consistency check (fixes Defect 1)
    const stmtConcepts = extractConcepts(workingRec.statement);
    const evidenceConcepts = extractConcepts(quoteAndClause);
    const nonGenericUnsupported: string[] = [];
    for (const c of stmtConcepts) {
      const def = DOMAIN_FEATURE_CONCEPTS.find((d) => d.concept === c);
      if (def?.generic) continue;
      if (!evidenceConcepts.has(c)) {
        nonGenericUnsupported.push(c);
      }
    }
    if (nonGenericUnsupported.length > 0) {
      quarantined.push({
        record: {
          ...workingRec,
          status: "unclear",
          verified: false,
          evidence_valid: false,
          semantic_support: "mismatch",
          flags: [...workingRec.flags!, "SEMANTIC_MISMATCH"],
        },
        reason: `semantic mismatch: claim introduces unsupported entity/feature (${nonGenericUnsupported.join(", ")}) not present in quote`,
      });
      continue;
    }

    // Cross-domain entity swap check (quote mentions specific feature A, statement mentions specific feature B without A)
    const evidenceSpecific = Array.from(evidenceConcepts).filter(
      (c) => !DOMAIN_FEATURE_CONCEPTS.find((d) => d.concept === c)?.generic
    );
    const stmtSpecific = Array.from(stmtConcepts).filter(
      (c) => !DOMAIN_FEATURE_CONCEPTS.find((d) => d.concept === c)?.generic
    );
    if (
      evidenceSpecific.length > 0 &&
      stmtSpecific.length > 0 &&
      !stmtSpecific.some((c) => evidenceConcepts.has(c))
    ) {
      quarantined.push({
        record: {
          ...workingRec,
          status: "unclear",
          verified: false,
          evidence_valid: false,
          semantic_support: "mismatch",
          flags: [...workingRec.flags!, "SEMANTIC_MISMATCH"],
        },
        reason: `semantic mismatch: quote supports [${evidenceSpecific.join(", ")}] rather than [${stmtSpecific.join(", ")}]`,
      });
      continue;
    }

    // 2b) Action consistency check
    const actionErr = detectActionMismatch(workingRec.statement, quoteAndClause);
    if (actionErr) {
      quarantined.push({
        record: {
          ...workingRec,
          status: "unclear",
          verified: false,
          evidence_valid: false,
          semantic_support: "mismatch",
          flags: [...workingRec.flags!, "ACTION_MISMATCH"],
        },
        reason: actionErr,
      });
      continue;
    }

    // 2c) Numeric & Quantity consistency check
    const stmtNums = extractNumbersForConsistency(workingRec.statement);
    if (stmtNums.length > 0) {
      const evNums = new Set(extractNumbersForConsistency(quoteAndClause));
      const unsupportedNums = stmtNums.filter((n) => !evNums.has(n));
      if (unsupportedNums.length > 0) {
        quarantined.push({
          record: {
            ...workingRec,
            status: "unclear",
            verified: false,
            evidence_valid: false,
            semantic_support: "mismatch",
            flags: [...workingRec.flags!, "NUMERIC_MISMATCH"],
          },
          reason: `numeric mismatch: claim quantity [${unsupportedNums.join(", ")}] is not supported by quoted evidence`,
        });
        continue;
      }
    }

    // 2d) Unsupported technical specificity check -> downgrades to unclear
    for (const rx of UNSUPPORTED_SPECIFICITY_PHRASES) {
      if (rx.test(workingRec.statement) && !rx.test(quoteAndClause)) {
        workingRec.status = "unclear";
        deterministicBlocked = true;
        workingRec.semantic_support = "partial";
        if (!workingRec.flags!.includes("UNSUPPORTED_SPECIFICITY")) {
          workingRec.flags!.push("UNSUPPORTED_SPECIFICITY");
        }
      }
    }

    // 2e) Actor binding check (client/builder + domain actor-role binding)
    if (
      checkActorMismatch(clause, workingRec.statement) ||
      (primaryProp ? checkDomainActorRoleMismatch(primaryProp, workingRec.statement) : false)
    ) {
      quarantined.push({
        record: {
          ...workingRec,
          verified: false,
          evidence_valid: false,
          semantic_support: "mismatch",
          flags: [...workingRec.flags!, "ACTOR_MISMATCH"],
        },
        reason: "actor binding mismatch",
      });
      continue;
    }
    if (!workingRec.actor || workingRec.actor === "unspecified") {
      const inferred = inferActorFromClause(clause);
      if (inferred !== "unspecified") workingRec.actor = inferred;
    }

    // 2f) Localized proposition negation, optional deferral & double-negation guard
    const quoteNeg = analyzeNegationScope(workingRec.source_quote!);
    const clauseNeg = primaryProp
      ? primaryProp.negation
      : analyzeNegationScope(clause);

    const isOptionalDeferral =
      Boolean(quoteNeg.isOptionalDeferral || clauseNeg.isOptionalDeferral) ||
      (OPTIONAL_DEFERRAL_RX.test(quoteAndClause) && !EXPLICIT_DISALLOWED_RX.test(quoteAndClause));

    const isDoubleNeg = quoteNeg.isDoubleNegation || clauseNeg.isDoubleNegation;
    const hasLocalExclusion =
      !isDoubleNeg &&
      !isOptionalDeferral &&
      (quoteNeg.effectivePolarity === "excluded" || clauseNeg.effectivePolarity === "excluded");

    if (isOptionalDeferral && !isDoubleNeg) {
      if (workingRec.polarity === "excluded") {
        workingRec.polarity = "tentative";
      } else {
        workingRec.polarity = "tentative";
      }
      workingRec.status = "unclear";
      deterministicBlocked = true;
      if (!workingRec.flags!.includes("TENTATIVE")) workingRec.flags!.push("TENTATIVE");
      if (!workingRec.flags!.includes("OPTIONAL_DEFERRED")) workingRec.flags!.push("OPTIONAL_DEFERRED");
    } else if (isDoubleNeg) {
      if (workingRec.polarity === "excluded") {
        quarantined.push({
          record: {
            ...workingRec,
            polarity: "required",
            status: "unclear",
            verified: false,
            evidence_valid: false,
            semantic_support: "mismatch",
            flags: [...workingRec.flags!, "DOUBLE_NEGATION_CONFLICT"],
          },
          reason: "double negation mismatch: quote requires feature/prerequisite rather than excluding it",
        });
        continue;
      }
      workingRec.polarity = "required";
      workingRec.proposition_role = "double_negation";
      if (!workingRec.flags!.includes("DOUBLE_NEGATION")) {
        workingRec.flags!.push("DOUBLE_NEGATION");
      }
      const prereq = quoteNeg.prerequisitePhrase ?? clauseNeg.prerequisitePhrase;
      if (prereq && !workingRec.condition_text) {
        workingRec.condition_text = `Prerequisite: ${prereq}`;
      }
    } else if (hasLocalExclusion) {
      if (workingRec.polarity === "required") {
        quarantined.push({
          record: {
            ...workingRec,
            polarity: "excluded",
            status: "unclear",
            verified: false,
            evidence_valid: false,
            semantic_support: "mismatch",
            flags: [...workingRec.flags!, "NEGATION_CONFLICT"],
          },
          reason: "negation mismatch: quote expresses exclusion, not required",
        });
        continue;
      }
      workingRec.polarity = "excluded";

      const linkedCond = primaryProp?.linkedConditionText ?? null;
      const isCondGated =
        Boolean(linkedCond) ||
        hasConditionalCue(clause) ||
        primaryProp?.relation === "conditional_if" ||
        primaryProp?.relation === "exception_unless";

      if (isCondGated) {
        const condDetail = linkedCond ?? clause;
        const isException =
          primaryProp?.relation === "exception_unless" || /\b(unless|except)\b/i.test(condDetail);
        const condNature = classifyConditionalNature(
          quoteAndClause,
          linkedCond,
          primaryProp?.dependencyParentText
        );
        const isConfirmedRule =
          condNature === "confirmed_business_rule" &&
          !TENTATIVE_PATTERN.test(quoteAndClause) &&
          !ALTERNATIVE_PATTERN.test(quoteAndClause);

        workingRec.condition_text = workingRec.condition_text ?? condDetail;
        if (!workingRec.flags!.includes("CONDITIONAL_EXCLUSION")) {
          workingRec.flags!.push("CONDITIONAL_EXCLUSION");
        }
        if (isException && !workingRec.flags!.includes("EXCEPTION_GATED")) {
          workingRec.flags!.push("EXCEPTION_GATED");
        }
        if (isConfirmedRule) {
          workingRec.proposition_role = isException ? "exception_gated" : "conditional_business_rule";
          if (!workingRec.flags!.includes("BUSINESS_RULE")) {
            workingRec.flags!.push("BUSINESS_RULE");
          }
        } else {
          workingRec.status = "unclear";
          deterministicBlocked = true;
          workingRec.proposition_role = isException ? "exception_gated" : "conditional_exclusion";
          if (!workingRec.flags!.includes("CONDITIONAL")) workingRec.flags!.push("CONDITIONAL");
        }
      } else if (primaryProp?.scopeQualifier) {
        workingRec.condition_text = workingRec.condition_text ?? primaryProp.scopeQualifier;
        workingRec.proposition_role = "scoped_exclusion";
        if (!workingRec.flags!.includes("SCOPED_RULE")) workingRec.flags!.push("SCOPED_RULE");
      } else if (!workingRec.proposition_role) {
        workingRec.proposition_role = "unconditional";
      }
    }

    // 2g) Tentative modality & optional launch deferral
    if (TENTATIVE_PATTERN.test(quoteAndClause) || (OPTIONAL_DEFERRAL_RX.test(quoteAndClause) && !EXPLICIT_DISALLOWED_RX.test(quoteAndClause) && !isDoubleNeg)) {
      workingRec.polarity = "tentative";
      workingRec.status = "unclear";
      deterministicBlocked = true;
      if (!workingRec.flags!.includes("TENTATIVE")) workingRec.flags!.push("TENTATIVE");
    }

    // 2h) Conditionals, exceptions, and dependency conditions ("if ...", "unless ...", "provided that ...")
    const isConditionalSubClause =
      primaryProp?.relation === "conditional_if" ||
      primaryProp?.relation === "exception_unless" ||
      Boolean(primaryProp?.linkedConditionText) ||
      hasConditionalCue(quoteAndClause);

    if (isConditionalSubClause) {
      const condNature = classifyConditionalNature(
        quoteAndClause,
        primaryProp?.linkedConditionText,
        primaryProp?.dependencyParentText
      );
      const isConfirmedRule =
        condNature === "confirmed_business_rule" &&
        !TENTATIVE_PATTERN.test(quoteAndClause) &&
        !ALTERNATIVE_PATTERN.test(quoteAndClause);

      if (!workingRec.condition_text) {
        workingRec.condition_text = primaryProp?.dependencyParentText
          ? `Condition for: ${primaryProp.dependencyParentText}`
          : primaryProp?.linkedConditionText ?? primaryProp?.scopeQualifier ?? clause;
      }
      if (
        (primaryProp?.relation === "exception_unless" || /\b(unless|except)\b/i.test(clause)) &&
        !workingRec.flags!.includes("EXCEPTION_CONDITION")
      ) {
        workingRec.flags!.push("EXCEPTION_CONDITION");
      }

      if (isConfirmedRule) {
        if (!workingRec.flags!.includes("BUSINESS_RULE")) {
          workingRec.flags!.push("BUSINESS_RULE");
        }
        if (!workingRec.proposition_role && workingRec.polarity !== "excluded") {
          workingRec.proposition_role =
            primaryProp?.relation === "exception_unless"
              ? "exception_gated"
              : "conditional_business_rule";
        }
      } else {
        workingRec.status = "unclear";
        deterministicBlocked = true;
        if (!workingRec.flags!.includes("CONDITIONAL")) workingRec.flags!.push("CONDITIONAL");
        if (!workingRec.proposition_role && workingRec.polarity !== "excluded") {
          workingRec.proposition_role =
            primaryProp?.relation === "exception_unless"
              ? "exception_gated"
              : "conditional_requirement";
        }
      }
    } else if (
      primaryProp?.relation === "contrast_but" &&
      primaryProp.scopeQualifier &&
      workingRec.polarity !== "excluded"
    ) {
      workingRec.condition_text = workingRec.condition_text ?? primaryProp.scopeQualifier;
      workingRec.proposition_role = "scoped_requirement";
      if (!workingRec.flags!.includes("SCOPED_RULE")) workingRec.flags!.push("SCOPED_RULE");
    } else if (
      classifyConditionalNature(quoteAndClause) === "confirmed_business_rule" &&
      !TENTATIVE_PATTERN.test(quoteAndClause) &&
      !ALTERNATIVE_PATTERN.test(quoteAndClause)
    ) {
      if (!workingRec.flags!.includes("BUSINESS_RULE")) {
        workingRec.flags!.push("BUSINESS_RULE");
      }
      if (!workingRec.proposition_role && workingRec.polarity !== "excluded") {
        workingRec.proposition_role = "conditional_business_rule";
      }
    }

    // 2i) Unresolved alternatives & undecided/unselected options ("either X or Y", "have not been decided")
    if (ALTERNATIVE_PATTERN.test(quoteAndClause)) {
      workingRec.status = "unclear";
      deterministicBlocked = true;
      if (!workingRec.flags!.includes("ALTERNATIVE")) workingRec.flags!.push("ALTERNATIVE");
      if (workingRec.polarity === "excluded" && !quoteNeg.hasNegation) {
        workingRec.polarity = "required";
        workingRec.semantic_support = "partial";
      }
    }

    // 2j) Relative dates & vague pace ("ASAP" never creates a confirmed deadline)
    if (
      RELATIVE_DATE_PATTERN.test(workingRec.source_quote!) ||
      (workingRec.category === "timeline" && RELATIVE_DATE_PATTERN.test(clause))
    ) {
      if (!workingRec.flags!.includes("RELATIVE_DATE")) workingRec.flags!.push("RELATIVE_DATE");
      if (workingRec.category === "timeline") {
        const hasExactCalendarOrDuration =
          /\b(\d{1,2}[/-]\d{1,2}|\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|within\s+\d+\s+(?:business\s+|working\s+)?(?:days?|weeks?)|\d+[-\s]+days?\s+(?:deadline|timeline|delivery|turnaround))\b/i.test(
            workingRec.source_quote!
          );
        if (!hasExactCalendarOrDuration) {
          workingRec.status = "unclear";
          deterministicBlocked = true;
        }
      }
    }

    // 2k) Vague aesthetic term NEVER creates a confirmed page count or design spec;
    // attempt modifier separation if a concrete deliverable phrase is attached
    if (VAGUE_AESTHETIC_PATTERN.test(workingRec.source_quote!)) {
      if (
        workingRec.category === "scope_pages" &&
        extractPageCountNumber(workingRec.source_quote!) === null
      ) {
        const modRecovery = attemptEvidenceRecovery(
          workingRec,
          originalText,
          "vague aesthetic phrase cannot establish page count"
        );
        if (modRecovery.recovered) {
          workingRec = modRecovery.record;
        } else {
          quarantined.push({
            record: { ...workingRec, status: "unclear", verified: false, evidence_valid: false },
            reason: "vague aesthetic phrase cannot establish page count",
          });
          continue;
        }
      } else if (workingRec.category === "design") {
        workingRec.status = "unclear";
        deterministicBlocked = true;
        if (!workingRec.flags!.includes("VAGUE_DESIGN")) workingRec.flags!.push("VAGUE_DESIGN");
      }
    }

    // 2l) LLM supports_claim === "partial" can ONLY downgrade, never upgrade
    if (workingRec.supports_claim === "partial") {
      workingRec.status = "unclear";
      workingRec.semantic_support = "partial";
      if (!workingRec.flags!.includes("PARTIAL_SUPPORT")) {
        workingRec.flags!.push("PARTIAL_SUPPORT");
      }
    }

    // Deterministic block always prevents confirmed status
    if (deterministicBlocked && workingRec.status === "confirmed") {
      workingRec.status = "unclear";
    }

    workingRec.evidence_valid = true;
    if (!workingRec.semantic_support) {
      workingRec.semantic_support = workingRec.status === "confirmed" ? "verified" : "partial";
    }
    workingRec.verified = workingRec.status === "confirmed";
    workingRec.approval_state = workingRec.verified ? "client_confirmed" : "unreviewed";
    if (!workingRec.verification_method) {
      workingRec.verification_method = "deterministic_gate";
    }
    if (!workingRec.verification_explanation) {
      workingRec.verification_explanation =
        workingRec.polarity === "excluded"
          ? `Negation guard verified explicit exclusion in ${workingRec.source_id ?? "src_orig"} [${workingRec.offsets![0]}..${workingRec.offsets![1]}].`
          : workingRec.verified
          ? `Verified verbatim substring in ${workingRec.source_id ?? "src_orig"} [${workingRec.offsets![0]}..${workingRec.offsets![1]}] with semantic & clause-negation checks.`
          : `Grounded substring matched [${workingRec.offsets![0]}..${workingRec.offsets![1]}], held as unclear (${workingRec.flags?.join(", ") || "needs confirmation"}).`;
    }
    if (!workingRec.edit_history || workingRec.edit_history.length === 0) {
      workingRec.edit_history = [
        makeRevision(
          workingRec.version ?? 1,
          "extracted",
          workingRec.statement,
          workingRec.verified
            ? "Verified against source quote"
            : "Extracted as unclear (needs confirmation)"
        ),
      ];
    }

    accepted.push(workingRec);
  }

  // Cross-record contradiction detection
  const contradictions = detectContradictions(accepted);
  if (contradictions.length > 0) {
    const mapById = new Map(accepted.map((r) => [r.id, r]));
    for (const pair of contradictions) {
      for (const id of pair.recordIds) {
        const rec = mapById.get(id);
        if (rec) {
          rec.status = "unclear";
          rec.verified = false;
          rec.semantic_support = "partial";
          rec.approval_state = "unreviewed";
          if (!rec.flags!.includes("CONTRADICTION")) rec.flags!.push("CONTRADICTION");
          rec.contradiction_quotes = pair.quotes;
        }
      }
    }
  }

  const sourceCoverage = buildSourceCoverageAudit(originalText, accepted, quarantined);
  return { accepted, quarantined, contradictions, sourceCoverage };
}

/**
 * Deterministic Phase-1 Source Coverage Audit.
 * Tracks every meaningful clause from `originalText` so requirements never silently disappear.
 */
export function buildSourceCoverageAudit(
  originalText: string,
  accepted: RequirementRecord[],
  quarantined: QuarantinedRecord[]
): SourceCoverageAudit {
  const props = decomposePropositions(originalText);
  const clauses: SourceCoverageClause[] = [];

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const overlappingAccepted = accepted.filter(
      (r) =>
        r.offsets &&
        r.offsets[0] < p.end &&
        r.offsets[1] > p.start &&
        r.status !== "missing"
    );
    const overlappingQuarantined = quarantined.filter(
      (q) =>
        q.record.offsets &&
        q.record.offsets[0] < p.end &&
        q.record.offsets[1] > p.start
    );

    let status: SourceClauseCoverageStatus = "unprocessed";
    let note = "No extracted requirement yet — review to capture or mark contextual.";

    if (
      overlappingQuarantined.length > 0 ||
      overlappingAccepted.some(
        (r) => r.flags?.includes("CONTRADICTION") || r.flags?.includes("SEMANTIC_MISMATCH") || r.stale_evidence
      )
    ) {
      status = "needs_verification";
      note = overlappingQuarantined[0]?.reason ?? "Flagged by Evidence Firewall for human verification.";
    } else if (overlappingAccepted.some((r) => Boolean(r.superseded_by))) {
      status = "superseded";
      note = "Historical preference superseded by newer scope instruction.";
    } else if (overlappingAccepted.some((r) => r.polarity === "excluded" && r.status === "confirmed")) {
      status = "excluded";
      note = "Confirmed explicit out-of-scope exclusion.";
    } else if (overlappingAccepted.some((r) => r.polarity === "tentative")) {
      status = "optional";
      note = "Optional / deferred enhancement (kept outside confirmed MVP scope).";
    } else if (overlappingAccepted.some((r) => r.status === "unclear")) {
      status = "unresolved_decision";
      note = "Tracked as an open decision / unclear requirement needing client confirmation.";
    } else if (
      overlappingAccepted.some(
        (r) =>
          r.status === "confirmed" &&
          (r.flags?.includes("BUSINESS_RULE") ||
            r.proposition_role === "conditional_business_rule" ||
            r.proposition_role === "exception_gated")
      )
    ) {
      status = "conditional";
      note = "Confirmed conditional business rule with preserved threshold/condition.";
    } else if (overlappingAccepted.some((r) => r.status === "confirmed")) {
      status = "confirmed";
      note = `Verified across ${overlappingAccepted.length} extracted requirement(s).`;
    } else if (isPurelyContextualClause(p.text)) {
      status = "contextual";
      note = "Conversational / background context (no build requirement implied).";
    }

    const linkedIds = [
      ...overlappingAccepted.map((r) => r.id),
      ...overlappingQuarantined.map((q) => q.record.id),
    ];

    clauses.push({
      clauseId: `clause_${i + 1}`,
      text: p.text,
      offsets: [p.start, p.end],
      status,
      linkedRecordIds: Array.from(new Set(linkedIds)),
      note,
    });
  }

  const unprocessedCount = clauses.filter((c) => c.status === "unprocessed").length;
  return {
    totalClauses: clauses.length,
    coveredCount: clauses.length - unprocessedCount,
    unprocessedCount,
    clauses,
  };
}

// ==================== Gate 3: Human Lock & Provenance Separation Helpers ====================

/**
 * Only records with valid, unedited client evidence (or reply confirmation) can become
 * client-backed `confirmed`. Edited or builder-proposed items receive `builder_approved`
 * and remain `unclear` (`[To be confirmed]`) until client confirmation arrives.
 */
export function confirmRecord(record: RequirementRecord): RequirementRecord {
  const hasValidClientEvidence =
    record.provenance !== "builder_proposed" &&
    record.evidence_valid !== false &&
    record.stale_evidence !== true &&
    !record.user_edited &&
    record.semantic_support !== "mismatch" &&
    Boolean(record.source_quote && record.offsets);

  const nextVersion = (record.version ?? 1) + 1;
  const cleanedTags = (record.tags ?? []).filter(
    (t) => t !== "Builder-Proposed [Unconfirmed]" && t !== "Needs Re-verification"
  );

  if (hasValidClientEvidence) {
    return {
      ...record,
      status: "confirmed",
      verified: true,
      approval_state: "client_confirmed",
      verification_explanation:
        record.verification_explanation ??
        `Confirmed against client quotation [${record.offsets?.[0]}..${record.offsets?.[1]}].`,
      tags: cleanedTags,
      version: nextVersion,
      edit_history: [
        ...(record.edit_history ?? []),
        makeRevision(nextVersion, "confirmed", record.statement, "Confirmed with verified client quote"),
      ],
    };
  }

  // Edited or builder-proposed: builder approval ONLY — never misrepresented as client evidence
  const tags = new Set(cleanedTags);
  tags.add("Builder-Approved [Awaiting Client]");
  return {
    ...record,
    status: "unclear",
    verified: false,
    approval_state: "builder_approved",
    verification_method: "builder_proposal",
    verification_explanation:
      "Builder approved locally; lacks fresh client quotation so remains [To be confirmed] until client confirms.",
    tags: Array.from(tags),
    version: nextVersion,
    edit_history: [
      ...(record.edit_history ?? []),
      makeRevision(
        nextVersion,
        "confirmed",
        record.statement,
        "Builder-approved only; awaiting client confirmation (no fresh client quote)"
      ),
    ],
  };
}

/**
 * Editing a requirement invalidates prior evidence/verification AND returns the record
 * to an unresolved (`unclear`) state so stale quotes never remain attached to new claims.
 */
export function editRecord(
  record: RequirementRecord,
  updates: Partial<Pick<RequirementRecord, "statement" | "category" | "polarity" | "status">>
): RequirementRecord {
  const nextStatement = updates.statement ?? record.statement;
  const statementChanged = nextStatement.trim() !== record.statement.trim();
  const categoryChanged = updates.category !== undefined && updates.category !== record.category;
  const polarityChanged = updates.polarity !== undefined && updates.polarity !== record.polarity;
  const invalidated = statementChanged || categoryChanged || polarityChanged;

  const tags = new Set(
    (record.tags ?? []).filter((t) => t !== "Builder-Approved [Awaiting Client]")
  );
  tags.add("User-edited");
  if (invalidated) {
    tags.add("Needs Re-verification");
  }

  const nextVersion = (record.version ?? 1) + 1;

  return {
    ...record,
    ...updates,
    // Defect 2 fix: editing NEVER preserves confirmed status or evidence validity
    status: "unclear",
    user_edited: true,
    verified: false,
    evidence_valid: false,
    stale_evidence: Boolean(record.source_quote),
    semantic_support: "unverified",
    approval_state: "unreviewed",
    verification_method: "human_edit",
    verification_explanation:
      "User modified statement — prior source quote invalidated until client confirms the updated wording.",
    tags: Array.from(tags),
    version: nextVersion,
    edit_history: [
      ...(record.edit_history ?? []),
      makeRevision(
        nextVersion,
        "edited",
        nextStatement,
        "User edited statement — prior evidence invalidated until client re-confirms",
        record.statement
      ),
    ],
  };
}

export function holdRecord(record: RequirementRecord): RequirementRecord {
  const nextVersion = (record.version ?? 1) + 1;
  return {
    ...record,
    status: "unclear",
    verified: false,
    approval_state: "held",
    version: nextVersion,
    edit_history: [
      ...(record.edit_history ?? []),
      makeRevision(nextVersion, "held", record.statement, "Placed on hold [To be confirmed]"),
    ],
  };
}

export function addManualRecord(input: {
  id: string;
  category: RequirementRecord["category"];
  statement: string;
  polarity?: RequirementRecord["polarity"];
  dependencies?: string[];
}): RequirementRecord {
  return {
    id: input.id,
    category: input.category,
    statement: input.statement,
    status: "unclear",
    polarity: input.polarity ?? "required",
    source_id: "builder_manual",
    source_quote: null,
    offsets: null,
    dependencies: input.dependencies ?? [],
    provenance: "builder_proposed",
    evidence_valid: false,
    semantic_support: "unverified",
    approval_state: "unreviewed",
    user_edited: true,
    verified: false,
    version: 1,
    tags: ["Builder-Proposed [Unconfirmed]"],
    edit_history: [
      makeRevision(1, "manual_added", input.statement, "Manually proposed by builder (unconfirmed)"),
    ],
  };
}

/**
 * Reanalysis NEVER overwrites user-edited or builder-proposed records.
 */
export function reanalyzePreservingEdits(
  existingRecords: RequirementRecord[],
  freshRecords: RequirementRecord[]
): RequirementRecord[] {
  const preserved = existingRecords.filter(
    (r) => r.user_edited === true || r.provenance === "builder_proposed"
  );
  const preservedIds = new Set(preserved.map((r) => r.id));
  const preservedStatements = new Set(preserved.map((r) => r.statement.toLowerCase()));

  const merged = [...preserved];
  for (const fresh of freshRecords) {
    if (preservedIds.has(fresh.id)) continue;
    if (preservedStatements.has(fresh.statement.toLowerCase())) continue;
    merged.push(fresh);
  }
  return ensureUniqueRecordIds(merged);
}
