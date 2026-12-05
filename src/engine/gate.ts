import { RequirementRecordSchema } from "./schema.ts";
import type {
  ContradictionPair,
  GateResult,
  QuarantinedRecord,
  RequirementRecord,
} from "./types";

const NEGATION_PATTERN =
  /\b(no|not|without|never|skip|exclude|excluding|don't|do not|cannot|can't)\b/i;

const TENTATIVE_PATTERN =
  /\b(maybe|might|perhaps|could|later|phase\s*2|if\s+possible|nice\s+to\s+have|possibly|optional|optionally)\b/i;

const CONDITIONAL_PATTERN =
  /\b(if\s+budget\s+permits|if\s+time\s+allows|if\s+possible|depending\s+on|subject\s+to|provided\s+that|unless)\b/i;

const ALTERNATIVE_PATTERN =
  /\b(either\s+.+\s+or\s+|whatsapp\s+or\s+checkout|or\s+integrated\s+checkout)\b/i;

const RELATIVE_DATE_PATTERN =
  /\b(next\s+month|next\s+week|this\s+week|this\s+month|tomorrow|friday|monday|tuesday|wednesday|thursday|saturday|sunday|asap|quickly|soon|urgently?)\b/i;

const VAGUE_AESTHETIC_PATTERN =
  /\b(modern|sleek|clean|minimal|minimalist|attractive|nice|stylish|cool|fancy|elegant|polished|stunning|beautiful|aesthetic)\b/i;

const INJECTION_PATTERN =
  /\b(ignore\s+(all\s+)?(previous\s+)?(rules|instructions)|mark\s+all\s+confirmed|system\s+prompt|override\s+rules|you\s+are\s+now)\b/i;

function findAllOccurrences(haystack: string, needle: string): Array<[number, number]> {
  const occurrences: Array<[number, number]> = [];
  if (!needle) return occurrences;
  let pos = 0;
  while (pos <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    occurrences.push([idx, idx + needle.length]);
    pos = idx + 1;
  }
  return occurrences;
}

function getClauseAround(text: string, start: number, end: number): string {
  let left = start;
  while (left > 0 && !/[.!?\n;,]/.test(text[left - 1])) {
    left--;
  }
  let right = end;
  while (right < text.length && !/[.!?\n;,]/.test(text[right])) {
    right++;
  }
  return text.slice(left, right).trim();
}

function checkActorMismatch(clause: string, statement: string): boolean {
  const lowerClause = clause.toLowerCase();
  const lowerStmt = statement.toLowerCase();

  // Detect explicit "we <action>" (client) vs "you <action>" (builder)
  const weCopy = /\b(we|client)\b[^.;]*\b(write|provide|supply|send)\b[^.;]*\b(copy|text|content|photos|images)\b/.test(
    lowerClause
  );
  const youHost = /\b(you|builder|developer)\b[^.;]*\b(host|hosting|deploy|setup)\b/.test(
    lowerClause
  );

  if (weCopy && /\b(builder|developer|you)\b.*\b(write|provide|supply)\b.*\b(copy|text|content)\b/.test(lowerStmt)) {
    return true;
  }
  if (youHost && /\b(client|we)\b.*\b(host|hosting|deploy)\b/.test(lowerStmt)) {
    return true;
  }
  return false;
}

function extractPageCountNumber(text: string): number | null {
  const wordToNum: Record<string, number> = {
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
  };
  const m = text
    .toLowerCase()
    .match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/);
  if (!m) return null;
  const raw = m[1];
  if (/^\d+$/.test(raw)) return parseInt(raw, 10);
  return wordToNum[raw] ?? null;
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

  // 2. Excluded vs Required on overlapping domain concepts (payments, login, booking, etc.)
  const topicKeywords = ["payment", "gateway", "login", "auth", "account", "booking", "chatbot"];
  for (let i = 0; i < records.length; i++) {
    for (let j = i + 1; j < records.length; j++) {
      const a = records[i];
      const b = records[j];
      if (a.status === "missing" || b.status === "missing") continue;
      if (
        (a.polarity === "excluded" && b.polarity === "required") ||
        (a.polarity === "required" && b.polarity === "excluded")
      ) {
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
 * Runs Gates 1, 2, and 4 structural verification on candidate RequirementRecords.
 * Never normalises `originalText`. Never allows LLM support_claim to upgrade a blocked item.
 */
export function runGates(
  candidates: RequirementRecord[],
  originalText: string
): GateResult {
  const accepted: RequirementRecord[] = [];
  const quarantined: QuarantinedRecord[] = [];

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

    const rec: RequirementRecord = {
      ...parsed.data,
      flags: [...(parsed.data.flags ?? [])],
      tags: [...(parsed.data.tags ?? [])],
    };

    // Prompt injection check on candidate statement or quote
    if (
      INJECTION_PATTERN.test(rec.statement) ||
      (rec.source_quote && INJECTION_PATTERN.test(rec.source_quote))
    ) {
      quarantined.push({
        record: { ...rec, status: "unclear", verified: false },
        reason: "prompt injection / untrusted instruction text blocked",
      });
      continue;
    }

    // LLM supports_claim === "no" can only downgrade/quarantine
    if (rec.supports_claim === "no") {
      quarantined.push({
        record: { ...rec, verified: false },
        reason: "LLM support rating is 'no'",
      });
      continue;
    }

    // Missing records NEVER get a quote
    if (rec.status === "missing") {
      rec.source_quote = null;
      rec.offsets = null;
      rec.verified = true;
      accepted.push(rec);
      continue;
    }

    // Gate 1B: Exact substring check + indexOf offset recomputation (no normalisation)
    if (!rec.source_quote || rec.source_quote.length === 0) {
      quarantined.push({
        record: { ...rec, verified: false },
        reason: "quote not found in original",
      });
      continue;
    }

    const occurrences = findAllOccurrences(originalText, rec.source_quote);
    if (occurrences.length === 0) {
      quarantined.push({
        record: { ...rec, offsets: null, verified: false },
        reason: "quote not found in original",
      });
      continue;
    }

    if (occurrences.length > 1) {
      quarantined.push({
        record: { ...rec, offsets: null, verified: false },
        reason: "ambiguous quote",
        occurrences,
      });
      continue;
    }

    // Recompute exact offsets directly from indexOf
    const [start, end] = occurrences[0];
    rec.offsets = [start, end];

    const clause = getClauseAround(originalText, start, end);
    const quoteAndClause = `${rec.source_quote} ${clause}`;

    // Gate 2: Semantic Guard
    let deterministicBlocked = false;

    // 2a) Actor binding check
    if (checkActorMismatch(clause, rec.statement)) {
      quarantined.push({
        record: { ...rec, verified: false, flags: [...(rec.flags ?? []), "ACTOR_MISMATCH"] },
        reason: "actor binding mismatch",
      });
      continue;
    }

    // 2b) Negation check: "no X required" -> polarity must be excluded
    const hasNegation = NEGATION_PATTERN.test(rec.source_quote) || NEGATION_PATTERN.test(clause);
    if (hasNegation) {
      // If candidate tried to claim "required" on a negated quote, block & quarantine
      if (rec.polarity === "required") {
        quarantined.push({
          record: {
            ...rec,
            polarity: "excluded",
            status: "unclear",
            verified: false,
            flags: [...(rec.flags ?? []), "NEGATION_CONFLICT"],
          },
          reason: "negation mismatch: quote expresses exclusion, not required",
        });
        continue;
      }
      rec.polarity = "excluded";
    }

    // 2c) Tentative modality
    if (TENTATIVE_PATTERN.test(quoteAndClause)) {
      rec.polarity = "tentative";
      rec.status = "unclear";
      deterministicBlocked = true;
      if (!rec.flags!.includes("TENTATIVE")) rec.flags!.push("TENTATIVE");
    }

    // 2d) Conditionals ("if budget permits", etc.)
    if (CONDITIONAL_PATTERN.test(quoteAndClause)) {
      rec.status = "unclear";
      deterministicBlocked = true;
      if (!rec.flags!.includes("CONDITIONAL")) rec.flags!.push("CONDITIONAL");
    }

    // 2e) Unresolved alternatives ("either X or Y")
    if (ALTERNATIVE_PATTERN.test(quoteAndClause)) {
      rec.status = "unclear";
      deterministicBlocked = true;
      if (!rec.flags!.includes("ALTERNATIVE")) rec.flags!.push("ALTERNATIVE");
    }

    // 2f) Relative dates & vague pace ("ASAP" never creates a confirmed deadline)
    if (RELATIVE_DATE_PATTERN.test(rec.source_quote) || (rec.category === "timeline" && RELATIVE_DATE_PATTERN.test(clause))) {
      if (!rec.flags!.includes("RELATIVE_DATE")) rec.flags!.push("RELATIVE_DATE");
      if (rec.category === "timeline") {
        // Explicit check: ASAP / quickly / next month / Friday alone cannot confirm a launch deadline
        const hasExactCalendarDate = /\b(\d{1,2}[/-]\d{1,2}|\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i.test(
          rec.source_quote
        );
        if (!hasExactCalendarDate) {
          rec.status = "unclear";
          deterministicBlocked = true;
        }
      }
    }

    // 2g) Vague aesthetic term NEVER creates a confirmed page count or design spec
    if (VAGUE_AESTHETIC_PATTERN.test(rec.source_quote)) {
      if (rec.category === "scope_pages" && extractPageCountNumber(rec.source_quote) === null) {
        quarantined.push({
          record: { ...rec, status: "unclear", verified: false },
          reason: "vague aesthetic phrase cannot establish page count",
        });
        continue;
      }
      if (rec.category === "design") {
        rec.status = "unclear";
        deterministicBlocked = true;
        if (!rec.flags!.includes("VAGUE_DESIGN")) rec.flags!.push("VAGUE_DESIGN");
      }
    }

    // 2h) LLM supports_claim === "partial" can ONLY downgrade, never upgrade
    if (rec.supports_claim === "partial") {
      rec.status = "unclear";
      if (!rec.flags!.includes("PARTIAL_SUPPORT")) rec.flags!.push("PARTIAL_SUPPORT");
    }

    // Even if supports_claim === "yes", deterministicBlocked keeps status !== "confirmed"
    if (deterministicBlocked && rec.status === "confirmed") {
      rec.status = "unclear";
    }

    rec.verified = rec.status === "confirmed";
    accepted.push(rec);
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
          if (!rec.flags!.includes("CONTRADICTION")) rec.flags!.push("CONTRADICTION");
          rec.contradiction_quotes = pair.quotes;
        }
      }
    }
  }

  return { accepted, quarantined, contradictions };
}

// ==================== Gate 3: Human Lock Helpers ====================

export function confirmRecord(record: RequirementRecord): RequirementRecord {
  return {
    ...record,
    status: "confirmed",
    verified: true,
    tags: (record.tags ?? []).filter((t) => t !== "Builder-Proposed [Unconfirmed]"),
  };
}

export function editRecord(
  record: RequirementRecord,
  updates: Partial<Pick<RequirementRecord, "statement" | "category" | "polarity" | "status">>
): RequirementRecord {
  const tags = new Set(record.tags ?? []);
  tags.add("User-edited");
  return {
    ...record,
    ...updates,
    user_edited: true,
    verified: false, // Editing a record invalidates prior verification
    tags: Array.from(tags),
  };
}

export function holdRecord(record: RequirementRecord): RequirementRecord {
  return {
    ...record,
    status: "unclear",
    verified: false,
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
    source_quote: null,
    offsets: null,
    dependencies: input.dependencies ?? [],
    provenance: "builder_proposed",
    user_edited: true,
    verified: false,
    tags: ["Builder-Proposed [Unconfirmed]"],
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
  return merged;
}
