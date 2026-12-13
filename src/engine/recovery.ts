import {
  findBestAlignedProposition,
  findOverlappingPropositions,
} from "./semantics.ts";
import type { RequirementRecord } from "./types.ts";

export interface ClauseSpan {
  text: string;
  start: number;
  end: number;
}

const VAGUE_MODIFIER_PREFIX =
  /^(?:a\s+|an\s+|the\s+)?(?:modern|sleek|clean|minimal|minimalist|attractive|nice|stylish|cool|fancy|elegant|polished|stunning|beautiful|simple|basic|fast|responsive)\s+/i;

const GENERIC_WORDS = new Set([
  "build",
  "need",
  "want",
  "website",
  "site",
  "page",
  "pages",
  "feature",
  "features",
  "deliverable",
  "deliverables",
  "project",
  "item",
  "scope",
  "option",
  "system",
  "required",
  "with",
  "for",
  "our",
  "the",
  "and",
  "can",
  "should",
  "able",
  "easily",
  "also",
]);

/**
 * Segments source text into sentence/clause spans preserving exact character offsets.
 */
export function segmentClauses(text: string): ClauseSpan[] {
  const spans: ClauseSpan[] = [];
  if (!text) return spans;

  // Split primarily on sentence terminators / newlines / semicolons, plus contrastive ", but/however/though/actually/instead"
  const splitter = /[.!?\n;]+|,\s+(?=(?:but|however|though|although|yet|unless|actually|instead)\b)/gi;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = splitter.exec(text)) !== null) {
    const segEnd = m[0].startsWith(",") ? m.index : m.index + m[0].length;
    const raw = text.slice(lastIdx, segEnd);
    const trimmedStartOffset = raw.search(/\S/);
    if (trimmedStartOffset !== -1) {
      const start = lastIdx + trimmedStartOffset;
      const trimmedRight = raw.trimEnd().length;
      const end = lastIdx + trimmedRight;
      spans.push({ text: text.slice(start, end), start, end });
    }
    lastIdx = m[0].startsWith(",") ? m.index + 1 : m.index + m[0].length;
  }
  if (lastIdx < text.length) {
    const raw = text.slice(lastIdx);
    const trimmedStartOffset = raw.search(/\S/);
    if (trimmedStartOffset !== -1) {
      const start = lastIdx + trimmedStartOffset;
      const end = lastIdx + raw.trimEnd().length;
      spans.push({ text: text.slice(start, end), start, end });
    }
  }
  return spans;
}

/**
 * Returns the exact containing sentence/clause around [start, end] WITHOUT bleeding past
 * trailing sentence terminators (fixes the Round 2 trailing-period bleed bug).
 */
export function getClauseAround(text: string, start: number, end: number): string {
  const safeStart = Math.max(0, Math.min(start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(end, text.length));

  // If the quote contains multiple sentences internally, restrict to first matching span boundaries
  let left = safeStart;
  while (left > 0 && !/[.!?\n;]/.test(text[left - 1])) {
    // Also stop leftwards at contrastive ", but / , however / , actually / , instead / , though"
    if (
      text[left - 1] === "," &&
      /^\s*(but|however|though|although|yet|unless|actually|instead)\b/i.test(text.slice(left))
    ) {
      break;
    }
    left--;
  }

  // CRITICAL FIX: if quote ends at a sentence boundary (e.g. `"easily."`), do NOT scan past `end - 1`
  let right = safeEnd;
  if (right > safeStart && /[.!?\n;]/.test(text[right - 1])) {
    right = safeEnd;
  } else {
    while (right < text.length && !/[.!?\n;]/.test(text[right])) {
      if (
        text[right] === "," &&
        /^,\s*(but|however|though|although|yet|unless|actually|instead)\b/i.test(text.slice(right))
      ) {
        break;
      }
      right++;
    }
  }

  return text.slice(left, right).trim();
}

export function findExactOccurrences(haystack: string, needle: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (!needle) return out;
  let pos = 0;
  while (pos <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    out.push([idx, idx + needle.length]);
    pos = idx + 1;
  }
  return out;
}

export interface RecoveryOutcome {
  recovered: boolean;
  record: RequirementRecord;
  recoveryNote?: string;
}

function extractDistinctiveTokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter(
    (w) => !GENERIC_WORDS.has(w)
  );
}

/**
 * 7-step Intelligent Evidence Recovery before quarantine:
 * 1) Never manufactures a quote (recovered span MUST be exact `indexOf` substring).
 * 2) Trims trailing punctuation or leading vague modifiers when separating concrete deliverables.
 * 3) Resolves repeated quote ambiguity only when one occurrence uniquely matches context.
 */
export function attemptEvidenceRecovery(
  rec: RequirementRecord,
  originalText: string,
  failureReason:
    | "quote not found in original"
    | "ambiguous quote"
    | "vague aesthetic phrase cannot establish page count"
    | "mixed_proposition_scope",
  occurrences?: Array<[number, number]>
): RecoveryOutcome {
  const quote = rec.source_quote ?? "";

  // Case 0: Multi-proposition sentence quote spanning opposing polarities — narrow cleanly to supporting verbatim proposition
  if (failureReason === "mixed_proposition_scope" && occurrences && occurrences.length >= 1) {
    const [spanStart, spanEnd] = occurrences[0];
    const overlapping = findOverlappingPropositions(originalText, spanStart, spanEnd);
    const aligned = findBestAlignedProposition(overlapping, rec.statement, rec.polarity);
    if (
      aligned &&
      aligned.score > aligned.runnerUpScore &&
      aligned.best.negation.effectivePolarity === (rec.polarity === "excluded" ? "excluded" : "required")
    ) {
      const trimmedBest = aligned.best.text.replace(/[.,;!?]+$/, "").trim();
      const trimmedHits = trimmedBest.length >= 4 ? findExactOccurrences(originalText, trimmedBest) : [];
      const chosenQuote = trimmedHits.length === 1 ? trimmedBest : aligned.best.text;
      const subHits = trimmedHits.length === 1 ? trimmedHits : findExactOccurrences(originalText, aligned.best.text);
      const exactOffsets: [number, number] =
        subHits.length === 1 ? subHits[0] : [aligned.best.start, aligned.best.end];
      const condSummary = aligned.best.linkedConditionText
        ? aligned.best.linkedConditionText
        : aligned.best.dependencyParentText
        ? `Condition for: ${aligned.best.dependencyParentText}`
        : aligned.best.scopeQualifier ?? null;

      return {
        recovered: true,
        recoveryNote: "proposition_scoped",
        record: {
          ...rec,
          source_quote: chosenQuote,
          offsets: exactOffsets,
          clause_text: aligned.best.text,
          condition_text: condSummary,
          verification_method: "evidence_recovery",
          recovery_note: "proposition_scoped",
          verification_explanation: `Scoped multi-proposition quotation to exact verbatim clause "${chosenQuote}" (${aligned.best.relation}) without altering original meaning.`,
        },
      };
    }
    return { recovered: false, record: rec };
  }

  // Case 1: Vague modifier prefixed deliverable (e.g. "modern website for our restaurant" tagged scope_pages)
  if (failureReason === "vague aesthetic phrase cannot establish page count" && quote) {
    const stripped = quote.replace(VAGUE_MODIFIER_PREFIX, "").trim();
    const hasDeliverableNoun =
      /\b(website|site|web\s+app|portal|store|shop|app|dashboard|menu|booking|ordering|form|showcase|platform|landing\s+page|listing|cms|crm|workflow|tracker|catalog(?:ue)?|intake)\b/i.test(
        stripped
      );
    if (stripped.length >= 4 && hasDeliverableNoun) {
      const hits = findExactOccurrences(originalText, stripped);
      if (hits.length === 1) {
        return {
          recovered: true,
          recoveryNote: "modifier_separated",
          record: {
            ...rec,
            category: rec.category === "scope_pages" ? "features" : rec.category,
            source_quote: stripped,
            offsets: hits[0],
            verification_method: "evidence_recovery",
            recovery_note: "modifier_separated",
            verification_explanation: `Separated vague modifier from concrete deliverable ("${stripped}") without fabricating page counts.`,
          },
        };
      }
    }
    return { recovered: false, record: rec };
  }

  // Case 2: Repeated quote disambiguation using enclosing clause alignment
  if (failureReason === "ambiguous quote" && occurrences && occurrences.length > 1) {
    const stmtTokens = extractDistinctiveTokens(rec.statement);
    if (stmtTokens.length > 0) {
      const scored = occurrences.map((occ) => {
        const clause = getClauseAround(originalText, occ[0], occ[1]).toLowerCase();
        const hits = stmtTokens.filter((tok) => clause.includes(tok)).length;
        return { occ, clause, hits };
      });
      const maxHits = Math.max(...scored.map((s) => s.hits));
      const winners = scored.filter((s) => s.hits === maxHits && s.hits > 0);
      if (winners.length === 1) {
        const win = winners[0];
        return {
          recovered: true,
          recoveryNote: "context_disambiguated",
          record: {
            ...rec,
            offsets: win.occ,
            clause_text: getClauseAround(originalText, win.occ[0], win.occ[1]),
            verification_method: "evidence_recovery",
            recovery_note: "context_disambiguated",
            verification_explanation: `Disambiguated repeated quote (${occurrences.length} matches) using unique context alignment in clause "${win.clause.slice(0, 80)}".`,
          },
        };
      }
    }
    return { recovered: false, record: rec };
  }

  // Case 3: Punctuation/edge trim or vague-modifier trim when quote wasn't found verbatim
  if (failureReason === "quote not found in original" && quote) {
    const candidatesToTry = [
      quote.trim().replace(/^[.,;:!?"'()]+|[.,;:!?"'()]+$/g, "").trim(),
      quote.trim().replace(VAGUE_MODIFIER_PREFIX, "").trim(),
    ].filter((c) => c.length >= 4 && c !== quote);

    for (const alt of candidatesToTry) {
      const hits = findExactOccurrences(originalText, alt);
      if (hits.length === 1) {
        return {
          recovered: true,
          recoveryNote: "clause_trimmed",
          record: {
            ...rec,
            source_quote: alt,
            offsets: hits[0],
            verification_method: "evidence_recovery",
            recovery_note: "clause_trimmed",
            verification_explanation: `Recovered exact substring "${alt}" by trimming surrounding punctuation/modifiers.`,
          },
        };
      }
    }
  }

  return { recovered: false, record: rec };
}
