import type { Polarity, RequirementRecord } from "./types.ts";

export type PropositionRelation =
  | "unconditional"
  | "conditional_if"
  | "exception_unless"
  | "contrast_but"
  | "continuation";

export interface NegationScopeAnalysis {
  hasNegation: boolean;
  effectivePolarity: "required" | "excluded";
  isDoubleNegation: boolean;
  isOptionalDeferral?: boolean;
  negationTokens: string[];
  prerequisitePhrase: string | null;
}

export const OPTIONAL_DEFERRAL_RX =
  /\b(?:not\s+(?:strictly\s+)?(?:essential|necessary|mandatory|critical|urgent|a\s+(?:launch|v1|mvp)\s+priority)|not\s+(?:essential|needed|required)\s+(?:for|in)\s+(?:launch|v1|mvp|phase\s*1)|optional(?:ly)?|nice[- ]to[- ]have|if\s+budget\s+permits|if\s+time\s+allows|later\s+(?:phase|release|version)|phase\s*2|if\s+possible|maybe|might|perhaps|can\s+(?:wait|be\s+added\s+later))\b/i;

export const EXPLICIT_DISALLOWED_RX =
  /\b(?:do\s+not|don't|do\s+n't|must\s+not|mustn't|should\s+not|never|cannot|can't)\s+(?:want|allow|support|include|require|need|show|display|share|sell)|no\s+(?:ads?|advertisements?|mobile\s+apps?|native\s+apps?|social\s+media|third[- ]party)\b/i;

export function isPurelyContextualClause(text: string): boolean {
  const clean = text.trim();
  if (!clean) return true;
  if (/^(?:hi|hello|hey|dear\b|thanks|thank\s+you|regards|best\b|fyi|please\s+(?:find|note|see|let\s+us\s+know)|looking\s+forward)/i.test(clean)) {
    return clean.split(/\s+/).length <= 10;
  }
  return clean.split(/\s+/).length < 3 && !/\d/.test(clean);
}

export interface ActorActionObject {
  actorRole: string | null;
  passiveAgentRole: string | null;
  action: string | null;
  object: string | null;
  scopeQualifier: string | null;
}

export interface SemanticProposition {
  text: string;
  start: number;
  end: number;
  sentenceIndex: number;
  relation: PropositionRelation;
  marker: string | null;
  inheritedSubject: string | null;
  scopeQualifier: string | null;
  linkedConditionText: string | null;
  dependencyParentText: string | null;
  negation: NegationScopeAnalysis;
  aao: ActorActionObject;
}

const FALSE_NEGATION_IDIOM_RX =
  /\b(?:no,?\s+actually|not\s+only|nothing\s+more\s+than|no\s+problem|(?:have|has|had|are|is|were|was)?\s*not\s+(?:yet\s+)?(?:been\s+)?(?:decided|sure|certain|finalized|finalised|confirmed|chosen|settled|clear|selected|determined|picked|agreed|resolved)|haven't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|confirmed|chosen|selected|determined)|hasn't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|confirmed|chosen|selected|determined)|aren't\s+(?:yet\s+)?(?:decided|finalized|finalised|selected|determined)|isn't\s+(?:yet\s+)?(?:decided|finalized|finalised|selected|determined)|don't\s+know|do\s+not\s+know|no\s+decision(?:\s+yet)?|not\s+yet\s+known|yet\s+to\s+be\s+(?:decided|finalized|finalised|selected|determined|confirmed))\b/gi;

const NEGATION_TOKEN_RX =
  /\b(?:do\s+not|don't|do\s+n't|does\s+not|doesn't|did\s+not|didn't|should\s+not|shouldn't|cannot|can't|can\s+not|must\s+not|mustn't|need\s+not|needn't|will\s+not|won't|would\s+not|wouldn't|is\s+not|isn't|are\s+not|aren't|not|never|neither|nor|no|without|skip|exclude|excluding|omit|disable|exempt\s+from|free\s+of|waived?)\b/gi;

const NEGATIVE_LEXICAL_PREDICATE_RX =
  /\b(skip|omit|exclude|excluding|disable|disabled|remove|drop|ignore|prevent|bypass|unavailable|optional|unnecessary|excluded)\b/i;

const DOMAIN_ACTORS = [
  "administrators",
  "administrator",
  "admins",
  "admin",
  "owners",
  "owner",
  "students",
  "student",
  "customers",
  "customer",
  "users",
  "user",
  "clients",
  "client",
  "builders",
  "builder",
  "developers",
  "developer",
  "doctors",
  "doctor",
  "patients",
  "patient",
  "managers",
  "manager",
  "instructors",
  "instructor",
  "teachers",
  "teacher",
  "vendors",
  "vendor",
  "staff",
  "guests",
  "guest",
  "members",
  "member",
] as const;

const ACTOR_CANON: Record<string, string> = {
  administrators: "admin",
  administrator: "admin",
  admins: "admin",
  admin: "admin",
  owners: "owner",
  owner: "owner",
  students: "student",
  student: "student",
  customers: "customer",
  customer: "customer",
  users: "user",
  user: "user",
  clients: "client",
  client: "client",
  builders: "builder",
  builder: "builder",
  developers: "builder",
  developer: "builder",
  doctors: "doctor",
  doctor: "doctor",
  patients: "patient",
  patient: "patient",
  managers: "manager",
  manager: "manager",
  instructors: "instructor",
  instructor: "instructor",
  teachers: "teacher",
  teacher: "teacher",
  vendors: "vendor",
  vendor: "vendor",
  staff: "staff",
  guests: "guest",
  guest: "guest",
  members: "member",
  member: "member",
};

const ACTION_KEYWORDS =
  /\b(need|require|pay|delete|remove|edit|update|create|approve|authorise|authorize|sign\s*in|log\s*in|login|authenticate|verify|access|view|submit|proceed|upload|write|host|deploy|charge|refund)\b/i;

/**
 * Splits text into sentence spans respecting decimal numbers (99.9%) and abbreviations (Rs.).
 */
function segmentSentences(text: string): Array<{ text: string; start: number; end: number }> {
  const out: Array<{ text: string; start: number; end: number }> = [];
  if (!text) return out;

  const splitter = /(?:\.(?=\s|$)|[!?\n;]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = splitter.exec(text)) !== null) {
    // Do not split common currency/honorific abbreviations like "Rs. 500" or "Dr. Rao"
    const before = text.slice(Math.max(0, m.index - 4), m.index + 1);
    if (m[0] === "." && /\b(?:Rs|Dr|Mr|Ms|St|vs|e\.g|i\.e)\.$/i.test(before)) {
      continue;
    }
    const segEnd = m.index + m[0].length;
    const raw = text.slice(last, segEnd);
    const firstNonWs = raw.search(/\S/);
    if (firstNonWs !== -1) {
      const start = last + firstNonWs;
      const end = last + raw.trimEnd().length;
      out.push({ text: text.slice(start, end), start, end });
    }
    last = segEnd;
  }
  if (last < text.length) {
    const raw = text.slice(last);
    const firstNonWs = raw.search(/\S/);
    if (firstNonWs !== -1) {
      const start = last + firstNonWs;
      const end = last + raw.trimEnd().length;
      out.push({ text: text.slice(start, end), start, end });
    }
  }
  return out;
}

/**
 * Analyzes negation scope strictly within a single localized proposition,
 * resolving single negations vs double negations ("cannot ... without", "do not skip", "not optional").
 */
export function analyzeNegationScope(propositionText: string): NegationScopeAnalysis {
  const cleaned = propositionText
    .replace(FALSE_NEGATION_IDIOM_RX, " ")
    // "no longer needed" is a single exclusion cue, normalize to "not" so it does not double-count
    .replace(/\bno\s+longer\b/gi, "not");

  const tokens = Array.from(cleaned.matchAll(NEGATION_TOKEN_RX)).map((m) =>
    m[0].toLowerCase().trim()
  );

  if (tokens.length === 0) {
    return {
      hasNegation: false,
      effectivePolarity: "required",
      isDoubleNegation: false,
      isOptionalDeferral: OPTIONAL_DEFERRAL_RX.test(propositionText),
      negationTokens: [],
      prerequisitePhrase: null,
    };
  }

  // Pattern 1: Modal negation + "without <prerequisite>" -> mandatory prerequisite
  const withoutPrereq = propositionText.match(
    /\b(?:cannot|can't|can\s+not|must\s+not|mustn't|should\s+not|shouldn't|do\s+not|don't|never)\b[^.!?\n;]*\bwithout\s+(.+?)(?:[.,;!?]|$)/i
  );
  if (withoutPrereq) {
    return {
      hasNegation: true,
      effectivePolarity: "required",
      isDoubleNegation: true,
      negationTokens: tokens,
      prerequisitePhrase: withoutPrereq[1].trim(),
    };
  }

  // Pattern 2: Negator + negative verb/adjective predicate ("do not skip", "not optional", "cannot disable")
  const explicitNegatorPlusNegPred =
    /\b(?:not|n't|never|cannot|can't|no)\b(?:\s+\w+){0,3}\s+\b(skip|omit|exclude|excluding|disable|disabled|remove|drop|ignore|prevent|bypass|unavailable|optional|unnecessary|excluded)\b/i.test(
      cleaned
    );
  if (explicitNegatorPlusNegPred) {
    return {
      hasNegation: true,
      effectivePolarity: "required",
      isDoubleNegation: true,
      negationTokens: tokens,
      prerequisitePhrase: null,
    };
  }

  // Pattern 3: Two explicit non-redundant negative markers in same clause (ignoring "no/not ... or/without" pairs already handled)
  const hasWithout = tokens.includes("without");
  const distinctStructuralNegators = tokens.filter((t) => t !== "nor" && t !== "neither");
  if (distinctStructuralNegators.length >= 2 && !hasWithout && NEGATIVE_LEXICAL_PREDICATE_RX.test(cleaned)) {
    return {
      hasNegation: true,
      effectivePolarity: "required",
      isDoubleNegation: true,
      negationTokens: tokens,
      prerequisitePhrase: null,
    };
  }

  // Optional / non-essential deferral ("Multilingual support is not essential for launch")
  if (OPTIONAL_DEFERRAL_RX.test(propositionText) && !EXPLICIT_DISALLOWED_RX.test(propositionText)) {
    return {
      hasNegation: false,
      effectivePolarity: "required",
      isDoubleNegation: false,
      isOptionalDeferral: true,
      negationTokens: tokens,
      prerequisitePhrase: null,
    };
  }

  return {
    hasNegation: true,
    effectivePolarity: "excluded",
    isDoubleNegation: false,
    negationTokens: tokens,
    prerequisitePhrase: null,
  };
}

function extractLeadingSubject(text: string): string | null {
  const withoutMarker = text
    .replace(
      /^\s*(?:if|unless|but|however|though|although|yet|whereas|nevertheless|actually|instead|and)\b\s*/i,
      ""
    )
    .trimStart();
  const m = withoutMarker.match(
    /^([A-Z]?[a-z]+(?:\s+[a-z]+){0,2})\s+(?:should|must|do|does|did|can|cannot|can't|will|won't|need|pay|are|is|have|has)\b/i
  );
  if (!m) return null;
  const candidate = m[1].trim();
  if (/^(it|there|this|that|they|we|you|i|are|is|was|were|be|been|being|can|could|should|must|will|would|do|does|did|have|has|had|not|no)$/i.test(candidate)) {
    return null;
  }
  return candidate;
}

function extractScopeQualifier(text: string): string | null {
  const m = text.match(
    /\b(?:for\s+(?:free|paid|verified|guest|registered|enterprise|annual|monthly)\s+[a-z0-9_-]+(?:\s+[a-z0-9_-]+)?|for\s+orders?\s+(?:above|over|under|below|exceeding)\s+[^\s,.;!?]+|(?:exceeds?|over|above|under|below)\s+[₹$€£]?\d[\d,]*(?:\.\d+)?)\b/i
  );
  return m ? m[0].trim() : null;
}

export function extractAaoTriple(
  propText: string,
  inheritedSubject: string | null = null
): ActorActionObject {
  const lower = propText.toLowerCase();

  // Passive agent ("authorised by the owner", "approved by admin")
  const passiveMatch = lower.match(/\bby\s+(?:the\s+|an?\s+)?([a-z]+)\b/);
  let passiveAgentRole: string | null = null;
  if (passiveMatch && ACTOR_CANON[passiveMatch[1]]) {
    passiveAgentRole = ACTOR_CANON[passiveMatch[1]];
  }

  // Subject actor before verb/modal
  let actorRole: string | null = null;
  for (const role of DOMAIN_ACTORS) {
    const rx = new RegExp(
      `^(?:if|unless|but|however|though|although|yet|and)?\\s*(?:the\\s+|all\\s+)?\\b${role}\\b`,
      "i"
    );
    if (rx.test(lower)) {
      actorRole = ACTOR_CANON[role];
      break;
    }
  }
  if (!actorRole && inheritedSubject) {
    const subLower = inheritedSubject.toLowerCase();
    for (const role of DOMAIN_ACTORS) {
      if (new RegExp(`\\b${role}\\b`, "i").test(subLower)) {
        actorRole = ACTOR_CANON[role];
        break;
      }
    }
  }

  const actionMatch = lower.match(ACTION_KEYWORDS);
  const action = actionMatch ? actionMatch[1].replace(/\s+/g, " ") : null;

  let object: string | null = null;
  if (actionMatch && actionMatch.index !== undefined) {
    const afterAction = propText
      .slice(actionMatch.index + actionMatch[0].length)
      .replace(/^(?:\s+(?:for|to|with|using|via|by|on))?\s+/i, "")
      .replace(/[.,;!?]+$/, "")
      .trim();
    if (afterAction.length >= 2) {
      object = afterAction;
    }
  }

  return {
    actorRole,
    passiveAgentRole,
    action,
    object,
    scopeQualifier: extractScopeQualifier(propText),
  };
}

/**
 * Splits a sentence into grammatical propositions (conditional `if`, exception `unless`,
 * contrastive `but/however`, multi-predicate `and`), preserving exact character offsets.
 */
export function decomposePropositions(text: string): SemanticProposition[] {
  const sentences = segmentSentences(text);
  const allProps: SemanticProposition[] = [];

  const splitJunctionRx =
    /(?:,\s*|\s+)(?=(?:but|however|although|though|whereas|nevertheless|unless|except\s+(?:when|if|for)|provided\s+that|assuming\s+that|as\s+long\s+as|only\s+if|only\s+when|whenever|depending\s+on|subject\s+to|if)\b)|,\s+(?=(?:yet|actually|instead)\b)|,\s+(?=and\s+(?:(?:[a-z]+\s+)?(?:do\s+not|don't|cannot|can't|should\s+not|must\s+not|are\s+not|is\s+not|must|should|add|require|need|include|support))\b)|\s+(?=and\s+(?:add|require|include|enable|support)\b)/gi;

  sentences.forEach((sent, sentenceIndex) => {
    const rawText = sent.text;
    const rawBoundaries: number[] = [0];

    // Special check for leading conditional clause followed by comma main clause:
    // "If students can sign in..., they should not need separate accounts."
    const leadingIf = /^(?:if|unless|when|provided\s+that|as\s+long\s+as)\b[^,]+,\s+/i.exec(rawText);
    if (leadingIf) {
      rawBoundaries.push(leadingIf[0].length - 1);
    }

    splitJunctionRx.lastIndex = 0;
    let jm: RegExpExecArray | null;
    while ((jm = splitJunctionRx.exec(rawText)) !== null) {
      const boundary = jm.index + (jm[0].startsWith(",") ? 1 : 0);
      if (boundary > 0 && boundary < rawText.length) {
        rawBoundaries.push(boundary);
      }
    }
    rawBoundaries.push(rawText.length);

    const uniqBounds = Array.from(new Set(rawBoundaries)).sort((a, b) => a - b);
    const sentProps: SemanticProposition[] = [];
    let lastSubject: string | null = null;

    for (let i = 0; i < uniqBounds.length - 1; i++) {
      const segStartRel = uniqBounds[i];
      const segEndRel = uniqBounds[i + 1];
      const slice = rawText.slice(segStartRel, segEndRel);
      const firstNonWs = slice.search(/\S/);
      if (firstNonWs === -1) continue;

      const absStart = sent.start + segStartRel + firstNonWs;
      const absEnd = sent.start + segStartRel + slice.trimEnd().length;
      const propText = text.slice(absStart, absEnd);
      if (propText.length < 2) continue;

      const markerMatch = propText.match(
        /^(but|however|although|though|yet|whereas|nevertheless|actually|instead|unless|except\s+(?:when|if|for)|provided\s+that|assuming\s+that|as\s+long\s+as|only\s+if|only\s+when|whenever|depending\s+on|subject\s+to|if|and)\b/i
      );
      const marker = markerMatch ? markerMatch[1].toLowerCase() : null;

      let relation: PropositionRelation = "unconditional";
      if (marker && /^(unless|except)/.test(marker)) {
        relation = "exception_unless";
      } else if (
        marker &&
        /^(if|provided|assuming|as\s+long|only\s+if|only\s+when|whenever|depending|subject)/.test(
          marker
        )
      ) {
        relation = "conditional_if";
      } else if (marker && /^(but|however|although|though|yet|whereas|nevertheless|actually|instead)$/.test(marker)) {
        relation = "contrast_but";
      } else if (marker === "and") {
        relation = "continuation";
      }

      const ownSubject = extractLeadingSubject(propText);
      const startsWithElidedPredicate =
        /^(?:but|and|yet|however)\s+(?:are|is|will|must|should|can|cannot|can't|do|does|need)\b/i.test(
          propText
        );
      const inheritedSubject =
        !ownSubject && startsWithElidedPredicate ? lastSubject : null;
      if (ownSubject) lastSubject = ownSubject;

      const negation = analyzeNegationScope(propText);
      const aao = extractAaoTriple(propText, inheritedSubject);

      sentProps.push({
        text: propText,
        start: absStart,
        end: absEnd,
        sentenceIndex,
        relation,
        marker,
        inheritedSubject,
        scopeQualifier: aao.scopeQualifier,
        linkedConditionText: null,
        dependencyParentText: null,
        negation,
        aao,
      });
    }

    // Link conditional/exception dependencies within the sentence (handles BOTH trailing & leading clauses)
    for (let i = 0; i < sentProps.length; i++) {
      const p = sentProps[i];
      if (p.relation === "conditional_if" || p.relation === "exception_unless") {
        if (i > 0) {
          // Trailing: "X not needed if/unless Y"
          sentProps[i - 1].linkedConditionText = p.text;
          p.dependencyParentText = sentProps[i - 1].text;
        } else if (sentProps.length > 1) {
          // Leading: "If Y, X not needed"
          sentProps[i + 1].linkedConditionText = p.text;
          p.dependencyParentText = sentProps[i + 1].text;
        }
      }
    }

    allProps.push(...sentProps);
  });

  return allProps;
}

/**
 * Returns all propositions from `text` overlapping [start, end].
 */
export function findOverlappingPropositions(
  text: string,
  start: number,
  end: number
): SemanticProposition[] {
  const props = decomposePropositions(text);
  const overlapping = props.filter((p) => p.end > start && p.start < end);
  if (overlapping.length > 0) return overlapping;
  // Fallback if span fell only on boundary whitespace
  const containingSent = props.filter((p) => Math.abs(p.start - start) <= 2 || Math.abs(p.end - end) <= 2);
  return containingSent.slice(0, 1);
}

const ALIGN_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "are",
  "not",
  "can",
  "should",
  "must",
  "will",
  "need",
  "have",
  "their",
  "they",
  "existing",
  "using",
  "feature",
  "requirement",
  "scope",
  "required",
  "excluded",
  "conditional",
]);

function contentTokens(str: string): string[] {
  return (str.toLowerCase().match(/[a-z0-9₹$€£]{3,}/g) ?? []).filter(
    (t) => !ALIGN_STOPWORDS.has(t)
  );
}

/**
 * Scores overlapping propositions against a candidate requirement's statement and polarity
 * to recover a precise verbatim sub-clause when an over-broad whole-sentence quote contains mixed polarities.
 */
export function findBestAlignedProposition(
  overlapping: SemanticProposition[],
  statement: string,
  targetPolarity: Polarity
): { best: SemanticProposition; score: number; runnerUpScore: number } | null {
  if (overlapping.length <= 1) return null;

  const stmtTokens = contentTokens(statement);
  const stmtHasAuthHint = /\b(login|sign\s*in|auth|email|sso|biometric|verification|digital|passkey)\b/i.test(
    statement
  );
  const stmtHasPayHint = /\b(payment|pay|checkout|upi|stripe|workshop|fee|charge)\b/i.test(statement);

  const scored = overlapping.map((p) => {
    const pLower = `${p.text} ${p.inheritedSubject ?? ""}`.toLowerCase();
    let score = 0;

    for (const tok of stmtTokens) {
      if (pLower.includes(tok)) score += 3;
    }

    // Synonym bridge for auth/payment phrases without fabricating text
    if (stmtHasAuthHint && /\b(sign\s*in|email|biometric|digital\s+verif|sso|auth)\b/i.test(pLower)) {
      score += 2;
    }
    if (stmtHasPayHint && /\b(payment|pay|paid|workshop|fee|charge|₹|\$)\b/i.test(pLower)) {
      score += 2;
    }

    // Polarity compatibility bonus when statement polarity aligns with local clause polarity
    if (targetPolarity === "excluded" && p.negation.effectivePolarity === "excluded") {
      score += 2;
    } else if (targetPolarity !== "excluded" && p.negation.effectivePolarity === "required") {
      score += 2;
    }

    return { p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    best: scored[0].p,
    score: scored[0].score,
    runnerUpScore: scored[1]?.score ?? 0,
  };
}

/**
 * Detects incompatible domain actor roles across clause vs statement
 * (e.g. "Administrators cannot delete" mutated to "Customers cannot delete",
 * or "authorised by the owner" mutated to "authorised by student").
 */
export function checkDomainActorRoleMismatch(
  prop: SemanticProposition,
  statement: string
): boolean {
  const lowerStmt = statement.toLowerCase();
  const mentionedInStmt = new Set<string>();
  for (const role of DOMAIN_ACTORS) {
    if (new RegExp(`\\b${role}\\b`, "i").test(lowerStmt)) {
      mentionedInStmt.add(ACTOR_CANON[role]);
    }
  }
  if (mentionedInStmt.size === 0) return false;

  const clauseActors = new Set<string>();
  const propLower = `${prop.text} ${prop.inheritedSubject ?? ""}`.toLowerCase();
  for (const role of DOMAIN_ACTORS) {
    if (new RegExp(`\\b${role}\\b`, "i").test(propLower)) {
      clauseActors.add(ACTOR_CANON[role]);
    }
  }

  // Keep client/builder check dedicated in checkActorMismatch to avoid duplicates
  if (
    mentionedInStmt.size > 0 &&
    clauseActors.size > 0 &&
    Array.from(mentionedInStmt).some((r) => r !== "client" && r !== "builder" && !clauseActors.has(r))
  ) {
    // Only mismatch if clause had a concrete role for that domain action and stmt replaced it with another domain role
    const nonGenericClauseActors = Array.from(clauseActors).filter((r) => r !== "client" && r !== "builder");
    if (nonGenericClauseActors.length > 0 && !nonGenericClauseActors.some((r) => mentionedInStmt.has(r))) {
      return true;
    }
  }

  return false;
}

/**
 * Determines whether two opposing-polarity records belong to complementary conditional/scoped
 * partitions (e.g. "not required for free events" vs "mandatory for paid workshops", or "no separate
 * accounts if college email sign-in") rather than an actual requirement contradiction.
 */
export function areComplementaryConditionalPair(
  a: Pick<RequirementRecord, "condition_text" | "clause_text" | "source_quote" | "statement" | "flags">,
  b: Pick<RequirementRecord, "condition_text" | "clause_text" | "source_quote" | "statement" | "flags">
): boolean {
  const condA = (a.condition_text ?? "").toLowerCase();
  const condB = (b.condition_text ?? "").toLowerCase();
  const quoteA = (a.source_quote ?? "").toLowerCase();
  const quoteB = (b.source_quote ?? "").toLowerCase();

  // 1. Disjoint scope qualifiers ("for free events" vs "for paid workshops")
  if (condA && condB && condA !== condB) {
    return true;
  }

  // 2. Conditional exclusion referencing the sibling positive requirement ("if they can sign in using college email")
  if (
    condA &&
    quoteB &&
    (condA.includes(quoteB) ||
      quoteB.split(/\s+/).filter((w) => w.length >= 4).some((w) => condA.includes(w)))
  ) {
    return true;
  }
  if (
    condB &&
    quoteA &&
    (condB.includes(quoteA) ||
      quoteA.split(/\s+/).filter((w) => w.length >= 4).some((w) => condB.includes(w)))
  ) {
    return true;
  }

  // 3. Disjoint explicit scope patterns directly inside quotes
  const scopePairs: Array<[RegExp, RegExp]> = [
    [/\bfree\s+events?\b/i, /\bpaid\s+workshops?\b/i],
    [/\bunauthenticated|guest\b/i, /\bauthenticated|logged[- ]in\b/i],
    [/\bexceeds?\s+/i, /\bunder|below\b/i],
  ];
  for (const [rx1, rx2] of scopePairs) {
    if ((rx1.test(quoteA) && rx2.test(quoteB)) || (rx2.test(quoteA) && rx1.test(quoteB))) {
      return true;
    }
  }

  return false;
}

export type ConditionalClassification =
  | "confirmed_business_rule"
  | "uncertain_conditional";

const UNCERTAIN_CONTINGENCY_RX =
  /\b(?:if\s+(?:budget|time|resources?|scope|funding|team)\s+(?:permits?|allows?|works?)|if\s+possible|if\s+feasible|if\s+needed|if\s+requested|depending\s+on|subject\s+to|pending\s+(?:approval|review|confirmation|decision|selection)|maybe|might|perhaps|could|possibly|optional|optionally|later|phase\s*2|nice\s+to\s+have|(?:have|has|had|are|is)?\s*not\s+(?:yet\s+)?(?:been\s+)?(?:decided|sure|certain|finalized|finalised|confirmed|chosen|settled|clear|selected|determined)|haven't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|hasn't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|undecided|tbd|to\s+be\s+(?:decided|confirmed|selected|determined)|yet\s+to\s+be\s+(?:decided|finalized|finalised|selected|determined))\b/i;

const CAPABILITY_HEDGE_RX =
  /\bif\s+(?:(?:they|we|users?|students?|customers?)\s+can\b|[^\n.!?;]*\b(?:is\s+available|are\s+available|is\s+supported|are\s+supported|is\s+approved|works\s+with)\b)/i;

const OPEN_ALTERNATIVE_RX =
  /\b(?:either\s+.+\s+or\s+|not\s+sure\s+whether)\b|\b[a-z0-9]+\s+or\s+(?:maybe\s+)?[a-z0-9]+(?:\s+[a-z0-9]+)?\s+(?:login|auth|authentication|payments?|checkout|hosting)\b/i;

const CONCRETE_BUSINESS_RULE_RX =
  /(?:\b(?:at\s+least|minimum|min|maximum|max|more\s+than|less\s+than|under|over|exceeds?|above|below|within|>=|<=)\b\s*[^\s,.]+|\b\d+(?:\.\d+)?\s*%|[₹$€£]\s*\d+|\b(?:unless|only\s+if|only\s+when|except\s+when)\s+(?:authoris(?:ed|e)|authorized?|approved|verified|confirmed)\s+by\b|\bunless\s+authoris(?:ed|e)\b|\bfor\s+(?:free|paid|verified|guest|registered|annual|monthly|completed)\s+[a-z0-9_-]+|\b(?:if|when)\s+(?:attendance|score|grade|order|cart|payment|status|event|workshop|students?|users?|customers?)\b[^\n.!?;]*\b(?:is\s+(?:marked|paid|completed|verified|cancelled|confirmed|approved|active|valid|recorded)|reaches|exceeds|meets|attend(?:s|ed)?\s+(?:at\s+least\s+)?\d+))/i;

/**
 * Distinguishes deterministic conditional business rules (e.g. "75% attendance for certificate",
 * "waive delivery charges if order exceeds ₹500", "cannot delete unless authorised by owner")
 * from genuinely uncertain/contingent conditionals ("if budget permits", "if biometric auth is
 * available", "if they can sign in using college email", undecided options).
 */
export function classifyConditionalNature(
  propText: string,
  linkedConditionText?: string | null,
  parentText?: string | null
): ConditionalClassification {
  const combined = [propText, linkedConditionText ?? "", parentText ?? ""].join(" ").trim();
  if (!combined) return "uncertain_conditional";

  if (
    UNCERTAIN_CONTINGENCY_RX.test(combined) ||
    CAPABILITY_HEDGE_RX.test(combined) ||
    OPEN_ALTERNATIVE_RX.test(combined)
  ) {
    return "uncertain_conditional";
  }

  // Single/initial-message scope revision cues: "initially/originally wanted X, but management now requires Y"
  if (CONCRETE_BUSINESS_RULE_RX.test(combined)) {
    return "confirmed_business_rule";
  }

  return "uncertain_conditional";
}

export interface InlineScopeRevision {
  supersededText: string;
  supersededOffsets: [number, number];
  updatedText: string;
  updatedOffsets: [number, number];
}

/**
 * Detects explicit historical scope revisions inside a single message
 * (e.g. "We initially wanted free events, but management now requires paid workshops.").
 */
export function detectInlineScopeRevisions(text: string): InlineScopeRevision[] {
  const results: InlineScopeRevision[] = [];
  const sentences = segmentSentences(text);
  for (const s of sentences) {
    const revMatch = s.text.match(
      /^(.+?\b(?:initially|originally|earlier|previously|at\s+first)\b.+?)(?:,\s*|\s+)(?:but|however|though)\s+(.+\b(?:now|instead|updated\s+to|changed\s+to|switched\s+to|management\s+now\s+requires?)\b.+)$/i
    );
    if (!revMatch) continue;
    const prevPart = revMatch[1].trim();
    const nextPart = revMatch[2].trim();
    const prevIdx = text.indexOf(prevPart, s.start);
    const nextIdx = text.indexOf(nextPart, s.start + prevPart.length);
    if (prevIdx >= 0 && nextIdx >= 0) {
      results.push({
        supersededText: prevPart,
        supersededOffsets: [prevIdx, prevIdx + prevPart.length],
        updatedText: nextPart,
        updatedOffsets: [nextIdx, nextIdx + nextPart.length],
      });
    }
  }
  return results;
}
