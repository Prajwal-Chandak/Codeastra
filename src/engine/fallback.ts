import { runVaguenessRadar } from "./radar.ts";
import {
  analyzeNegationScope,
  classifyConditionalNature,
  decomposePropositions,
  detectInlineScopeRevisions,
  EXPLICIT_DISALLOWED_RX,
  findOverlappingPropositions,
  isPurelyContextualClause,
  OPTIONAL_DEFERRAL_RX,
} from "./semantics.ts";
import type { AmbiguityCandidate, RequirementRecord } from "./types";

function extractPhrase(text: string, regex: RegExp): { quote: string; index: number } | null {
  const m = regex.exec(text);
  if (!m) return null;
  return { quote: m[0], index: m.index };
}

function uniquePush(
  list: RequirementRecord[],
  seenQuotes: Set<string>,
  rec: RequirementRecord
) {
  if (rec.source_quote) {
    const key = `${rec.category}:${rec.source_quote}`;
    if (seenQuotes.has(key)) return;
    seenQuotes.add(key);
  }
  list.push(rec);
}

/**
 * Rule-based deterministic offline extractor.
 * Produces candidate RequirementRecords + ambiguity_candidates directly from `originalText`
 * using exact verbatim substrings (no normalisation, zero API calls).
 */
export function extractFallback(originalText: string): {
  records: RequirementRecord[];
  ambiguity_candidates: AmbiguityCandidate[];
} {
  const text = typeof originalText === "string" ? originalText : "";
  const records: RequirementRecord[] = [];
  const ambiguity_candidates: AmbiguityCandidate[] = [];
  const seenQuotes = new Set<string>();
  let idCounter = 1;
  const nextId = (prefix: string) => `${prefix}_${idCounter++}`;

  if (!text.trim()) {
    return {
      records: [
        {
          id: nextId("miss"),
          category: "scope_pages",
          statement: "Project scope and page count not provided",
          status: "missing",
          polarity: "required",
          source_quote: null,
          offsets: null,
          dependencies: [],
          provenance: "client_quote",
        },
      ],
      ambiguity_candidates: [],
    };
  }

  // 1. Page counts (including multiple mentions to detect contradictions like "one page" vs "five pages")
  const pageRegex = /\b(exactly\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/gi;
  let pm: RegExpExecArray | null;
  while ((pm = pageRegex.exec(text)) !== null) {
    uniquePush(records, seenQuotes, {
      id: nextId("scope"),
      category: "scope_pages",
      statement: `Page scope specified: ${pm[0]}`,
      status: "confirmed",
      polarity: "required",
      source_quote: pm[0],
      offsets: [pm.index, pm.index + pm[0].length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    });
  }

  // 2. Core domain / website / app intent
  const domainMatch = extractPhrase(
    text,
    /\b(e-commerce\s+(?:website|site|store)|online\s+store|clinic\s+website|restaurant\s+website|portfolio\s+website|business\s+dashboard|admin\s+dashboard|web\s+app|mobile\s+app|website|portal|landing\s+page)\b/i
  );
  if (domainMatch) {
    uniquePush(records, seenQuotes, {
      id: nextId("feat"),
      category: "features",
      statement: `Core product deliverable: ${domainMatch.quote}`,
      status: "confirmed",
      polarity: "required",
      source_quote: domainMatch.quote,
      offsets: [domainMatch.index, domainMatch.index + domainMatch.quote.length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    });
  }

  // 2b. Budget constraints ("maximum budget of ₹25,000", "budget up to $5,000")
  const budgetRegex =
    /\b(?:(?:maximum|max|total|overall|project)?\s*budget\s+(?:of|is|up\s+to|under|capped\s+at|below|around|remains?)?\s*[₹$€£]\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKlLmM])?|[₹$€£]\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKlLmM])?\s+(?:max(?:imum)?\s+)?budget)\b/gi;
  let bm: RegExpExecArray | null;
  while ((bm = budgetRegex.exec(text)) !== null) {
    uniquePush(records, seenQuotes, {
      id: nextId("bud"),
      category: "payments",
      statement: `Budget constraint stated: ${bm[0]}`,
      status: "confirmed",
      polarity: "required",
      source_quote: bm[0],
      offsets: [bm.index, bm.index + bm[0].length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
      flags: ["BUDGET_CONSTRAINT"],
    });
  }

  // 2c. Concrete numeric deadline durations ("within 15 days", "21-day deadline", "in 2 weeks")
  const durationDeadlineRegex =
    /\b(?:within\s+\d+\s+(?:business\s+|working\s+)?(?:days?|weeks?|months?)|in\s+\d+\s+(?:days?|weeks?)|\d+[-\s]+days?\s+(?:deadline|timeline|delivery|turnaround|launch))\b/gi;
  let dm: RegExpExecArray | null;
  while ((dm = durationDeadlineRegex.exec(text)) !== null) {
    uniquePush(records, seenQuotes, {
      id: nextId("time"),
      category: "timeline",
      statement: `Target delivery window stated: ${dm[0]}`,
      status: "confirmed",
      polarity: "required",
      source_quote: dm[0],
      offsets: [dm.index, dm.index + dm[0].length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
      flags: ["DURATION_DEADLINE"],
    });
  }

  // 2d. Explicit single-message scope revisions ("We initially wanted X, but management now requires Y")
  for (const rev of detectInlineScopeRevisions(text)) {
    const revCat: RequirementRecord["category"] = /payment|paid|free\s+events?|budget|fee/i.test(
      rev.updatedText
    )
      ? "payments"
      : "features";
    const supId = nextId("rev_old");
    const newId = nextId("rev_new");
    uniquePush(records, seenQuotes, {
      id: supId,
      category: revCat,
      statement: `Superseded initial preference: ${rev.supersededText}`,
      status: "unclear",
      polarity: "required",
      source_quote: rev.supersededText,
      offsets: rev.supersededOffsets,
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "partial",
      superseded_by: newId,
      tags: ["Superseded"],
    });
    uniquePush(records, seenQuotes, {
      id: newId,
      category: revCat,
      statement: `Revised active requirement: ${rev.updatedText}`,
      status: "confirmed",
      polarity: "required",
      source_quote: rev.updatedText,
      offsets: rev.updatedOffsets,
      dependencies: [supId],
      provenance: "client_quote",
      supports_claim: "yes",
      supersedes: supId,
      flags: ["SCOPE_REVISION"],
    });
  }

  // 3. Explicit negations / exclusions across domains ("no login required", "no mobile app", "do not want advertisements", "no social media")
  const excludableTargets =
    "(?:online\\s+payments?|payment\\s+gateway|payments?|customer\\s+accounts?|role\\s+login|user\\s+login|login|accounts?|auth|authentication|admin\\s+panel|admin|analytics\\s+dashboard|dashboard|analytics|appointment\\s+booking|booking|email\\s+notifications?|notifications?|public\\s+listings?|listings?|blog|chatbot|inventory|(?:separate\\s+)?mobile\\s+apps?|native\\s+apps?|advertisements?|ads|social\\s+media(?:\\s+integration)?|third[- ]party\\s+ads?)";
  const negRegex = new RegExp(
    `\\b(?:(?:do\\s+not|don't|do\\s+n't|never|skip)\\s+(?:need|want|require|include)\\s+${excludableTargets}|no\\s+${excludableTargets}(?:\\s+(?:required|needed))?|without\\s+${excludableTargets})\\b`,
    "gi"
  );
  let nm: RegExpExecArray | null;
  while ((nm = negRegex.exec(text)) !== null) {
    const q = nm[0];
    const cat = /payment|gateway/i.test(q) ? "payments" : "features";
    uniquePush(records, seenQuotes, {
      id: nextId("excl"),
      category: cat,
      statement: `Excluded by client: ${q}`,
      status: "confirmed",
      polarity: "excluded",
      source_quote: q,
      offsets: [nm.index, nm.index + q.length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "yes",
    });
  }

  // 4. Positive features: ordering, booking, contact, chatbot, dashboard, login, payments
  const featureChecks: Array<{ regex: RegExp; category: RequirementRecord["category"]; label: string }> = [
    { regex: /\bonline\s+ordering\b/i, category: "features", label: "Online ordering capability" },
    { regex: /\bappointment\s+booking\b|\bbooking\b/i, category: "features", label: "Booking capability" },
    { regex: /\bcontact\s+(?:info|form|page|details)\b/i, category: "features", label: "Contact information/form" },
    { regex: /\b(?:accept\s+payments?|payment\s+(?:functionality|gateway|integration))\b/i, category: "payments", label: "Payment processing" },
    {
      regex: /\b(?:institutional\s+google\s+login(?:\s+sso)?|google\s+login(?:\s+sso)?|college\s+email\s+otp|(?:user\s+)?(?:login|accounts?|authentication))\b/i,
      category: "features",
      label: "Account sign-in / login",
    },
    { regex: /\b(?:ai\s+)?chatbot\b/i, category: "features", label: "Chatbot feature" },
    { regex: /\bmenu\b/i, category: "features", label: "Menu display" },
    { regex: /\b(?:mobile[- ]friendly|smartphone[- ]compatible(?:\s+website)?)\b/i, category: "design", label: "Smartphone/mobile-compatible web interface" },
    { regex: /\bqr[- ]based\s+attendance|\bqr\s+(?:check[- ]in|attendance)\b/i, category: "features", label: "QR-based attendance tracking" },
    { regex: /\b(?:digital\s+certificates?|completion\s+certificates?)\b/i, category: "features", label: "Digital certificate issuance" },
    { regex: /\b(?:browse|view|discover)\s+(?:the\s+)?(?:events?|workshops?|courses?|listings?)\b/i, category: "features", label: "Event/catalogue browsing" },
    { regex: /\b(?:register|sign\s*up|enroll|enrol)\s+(?:online\s+)?(?:for\s+)?(?:events?|workshops?|sessions?)\b/i, category: "features", label: "Participant registration" },
    { regex: /\b(?:create|publish|manage)\s+(?:new\s+)?(?:events?|workshops?|sessions?)\b/i, category: "features", label: "Event creation workflow" },
    { regex: /\b(?:approve|review)\s+(?:student\s+|participant\s+)?registrations?\b/i, category: "features", label: "Registration approval workflow" },
    { regex: /\btrack(?:ing)?\s+(?:student\s+|participant\s+)?attendance\b|\battendance\s+tracking\b/i, category: "features", label: "Attendance tracking" },
    { regex: /\bpayment\s+confirmation(?:\s+(?:receipts?|emails?))?\b/i, category: "payments", label: "Payment confirmation" },
    { regex: /\b(?:only\s+)?(?:college|institution|company)[-\s]+provided\s+(?:records?|data|lists?)\b/i, category: "content_owner", label: "Client-provided source records constraint" },
    { regex: /\b(?:ai\s+recommendations?|multilingual\s+support)\b/i, category: "features", label: "Enhancement feature" },
    { regex: /\bcheckout\b/i, category: "payments", label: "Checkout flow" },
  ];

  for (const chk of featureChecks) {
    const globalRegex = new RegExp(chk.regex.source, "gi");
    let fm: RegExpExecArray | null;
    while ((fm = globalRegex.exec(text)) !== null) {
      const spanStart = fm.index;
      const spanEnd = fm.index + fm[0].length;
      const propsHere = findOverlappingPropositions(text, spanStart, spanEnd);
      const localProp = propsHere[0];

      // Skip if localized proposition is a single negation exclusion (no bleed from sibling clauses)
      if (localProp && localProp.negation.effectivePolarity === "excluded") continue;

      // Also fallback short pre-window negation check when proposition segmentation had no match
      if (!localProp) {
        const before = text.slice(Math.max(0, spanStart - 28), spanStart).toLowerCase();
        if (/\b(no|not|without|skip|never|(?:do\s+not|don't|never)\s+(?:need|want|require|include)(?:\s+customer|\s+online)?)\s+$/.test(before)) {
          continue;
        }
      }

      const isOptionalInProp = Boolean(
        localProp && (localProp.negation.isOptionalDeferral || OPTIONAL_DEFERRAL_RX.test(localProp.text))
      );
      const isUndecidedOrTentative = Boolean(
        isOptionalInProp ||
          (localProp &&
            /\b(?:(?:have|has|had|are|is|were|was)?\s*not\s+(?:yet\s+)?(?:been\s+)?(?:decided|sure|certain|finalized|finalised|confirmed|chosen|settled|clear|selected|determined)|haven't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|hasn't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|undecided|still\s+open|to\s+be\s+(?:decided|confirmed|selected|determined)|yet\s+to\s+be\s+(?:decided|finalized|finalised|selected|determined)|tbd|either\b[^.!?;]*\bor\b|\bor\s+(?:maybe|perhaps)\b|between\s+[^.!?;]+\s+(?:or|and)\s+[^.!?;]+\s+yet|maybe|might|perhaps|later|phase\s*2|optional|if\s+possible)\b/i.test(
              localProp.text
            ))
      );
      const isCond = Boolean(
        localProp &&
          (localProp.relation === "conditional_if" ||
            localProp.relation === "exception_unless" ||
            localProp.linkedConditionText)
      );
      // Let Step 8b capture the full conditional/exception proposition rather than emitting a redundant narrow keyword fragment
      if (isCond && localProp && localProp.text.length > fm[0].length + 6) continue;

      const condNature = isCond
        ? classifyConditionalNature(
            localProp!.text,
            localProp!.linkedConditionText,
            localProp!.dependencyParentText
          )
        : null;
      const isConfirmedCondRule =
        condNature === "confirmed_business_rule" && !isUndecidedOrTentative;

      const treatAsUnclear = isUndecidedOrTentative || (isCond && !isConfirmedCondRule);

      uniquePush(records, seenQuotes, {
        id: nextId("feat"),
        category: chk.category,
        statement: treatAsUnclear
          ? `${chk.label} (pending decision: ${fm[0]})`
          : `${chk.label} (${fm[0]})`,
        status: treatAsUnclear ? "unclear" : "confirmed",
        polarity:
          localProp && /\b(maybe|might|perhaps|later|phase\s*2|optional)\b/i.test(localProp.text)
            ? "tentative"
            : "required",
        source_quote: fm[0],
        offsets: [spanStart, spanEnd],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: treatAsUnclear ? "partial" : "yes",
        flags: isConfirmedCondRule
          ? ["BUSINESS_RULE"]
          : isCond
          ? ["CONDITIONAL"]
          : isUndecidedOrTentative
          ? ["ALTERNATIVE"]
          : undefined,
        condition_text: localProp?.dependencyParentText
          ? `Condition for: ${localProp.dependencyParentText}`
          : localProp?.linkedConditionText ?? null,
      });
    }
  }

  // 5. Unresolved alternatives ("either WhatsApp or checkout")
  const altMatch = extractPhrase(text, /\beither\s+[^.!?\n;]+\s+or\s+[^.!?\n;]+/i);
  if (altMatch) {
    uniquePush(records, seenQuotes, {
      id: nextId("alt"),
      category: "features",
      statement: `Unresolved alternative choice: ${altMatch.quote}`,
      status: "unclear",
      polarity: "required",
      source_quote: altMatch.quote,
      offsets: [altMatch.index, altMatch.index + altMatch.quote.length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "partial",
    });
  }

  // 6. Conditional clauses ("if budget permits", etc.)
  const condMatch = extractPhrase(
    text,
    /\b(?:if\s+budget\s+permits|if\s+time\s+allows|if\s+possible)[^.!?\n;]*/i
  );
  if (condMatch) {
    uniquePush(records, seenQuotes, {
      id: nextId("cond"),
      category: "features",
      statement: `Conditional requirement: ${condMatch.quote}`,
      status: "unclear",
      polarity: "tentative",
      source_quote: condMatch.quote,
      offsets: [condMatch.index, condMatch.index + condMatch.quote.length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: "partial",
    });
  }

  // 7. Milestones & timeline phrases (split milestones like "Prototype Friday; launch next month")
  const milestoneRegex =
    /\b(?:prototype\s+(?:by\s+)?(?:friday|monday|tuesday|wednesday|thursday)|deliver\s+(?:by\s+)?(?:friday|monday)|launch\s+next\s+month|next\s+month|next\s+week|by\s+\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/gi;
  let mm: RegExpExecArray | null;
  while ((mm = milestoneRegex.exec(text)) !== null) {
    const q = mm[0];
    const isExact = /\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(q);
    uniquePush(records, seenQuotes, {
      id: nextId("time"),
      category: "timeline",
      statement: isExact
        ? `Target date stated: ${q}`
        : `Milestone / relative timing mentioned: ${q}`,
      status: isExact ? "confirmed" : "unclear",
      polarity: "required",
      source_quote: q,
      offsets: [mm.index, mm.index + q.length],
      dependencies: [],
      provenance: "client_quote",
      supports_claim: isExact ? "yes" : "partial",
    });
  }

  // 8. Actor / responsibility binding ("we write copy; you host", "we'll send photos")
  const ownerRegex =
    /\b(?:we\s+(?:will\s+)?(?:write|provide|supply|send)\s+(?:the\s+)?(?:copy|text|content|photos|images|logo)|you\s+(?:will\s+)?(?:handle\s+)?(?:host|hosting|deploy|deployment))\b/gi;
  let om: RegExpExecArray | null;
  while ((om = ownerRegex.exec(text)) !== null) {
    const q = om[0];
    const isClient = /^we\b/i.test(q);
    uniquePush(records, seenQuotes, {
      id: nextId("own"),
      category: "content_owner",
      statement: isClient
        ? `Client responsibility stated: ${q}`
        : `Builder responsibility stated: ${q}`,
      status: "confirmed",
      polarity: "required",
      source_quote: q,
      offsets: [om.index, om.index + q.length],
      dependencies: [],
      provenance: "client_quote",
      actor: isClient ? "client" : "builder",
      supports_claim: "yes",
    });
  }

  // 8b. Generalized Multi-Proposition, Conditional, Exception & Double-Negation Extraction
  // Covers unfamiliar domains cleanly without breaking domain-specific Steps 1-8
  const allProps = decomposePropositions(text);
  for (const prop of allProps) {
    if (prop.text.length < 10) continue;
    if (/\b(ignore\s+(?:all\s+)?(?:previous\s+)?(?:rules|instructions)|mark\s+all\s+confirmed|system\s+prompt)\b/i.test(prop.text)) {
      continue;
    }

    const neg = analyzeNegationScope(prop.text);
    const isConditionalRel =
      prop.relation === "conditional_if" ||
      prop.relation === "exception_unless" ||
      Boolean(prop.linkedConditionText);
    const isUndecidedOrTentativeProp =
      Boolean(neg.isOptionalDeferral) ||
      (OPTIONAL_DEFERRAL_RX.test(prop.text) && !EXPLICIT_DISALLOWED_RX.test(prop.text) && !neg.isDoubleNegation) ||
      /\b(?:(?:have|has|had|are|is|were|was)?\s*not\s+(?:yet\s+)?(?:been\s+)?(?:decided|sure|certain|finalized|finalised|confirmed|chosen|settled|clear|selected|determined)|haven't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|hasn't\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined)|undecided|still\s+open|to\s+be\s+(?:decided|confirmed|selected|determined)|yet\s+to\s+be\s+(?:decided|finalized|finalised|selected|determined)|tbd|don't\s+know|do\s+not\s+know|no\s+decision(?:\s+yet)?|either\b[^.!?;]*\bor\b|between\s+[^.!?;]+\s+(?:or|and)\s+[^.!?;]+\s+yet|maybe|might|perhaps|later|phase\s*2|optional|if\s+possible)\b/i.test(
        prop.text
      );
    const propCondNature = classifyConditionalNature(
      prop.text,
      prop.linkedConditionText,
      prop.dependencyParentText
    );
    const isConfirmedBusinessRule =
      propCondNature === "confirmed_business_rule" && !isUndecidedOrTentativeProp;

    const alreadyCovered = records.some(
      (r) =>
        r.offsets &&
        r.offsets[0] >= prop.start &&
        r.offsets[1] <= prop.end &&
        r.offsets[1] - r.offsets[0] >= Math.floor(prop.text.length * 0.72)
    );
    // Also skip when any extracted domain/scope/owner/feature item already represents this short simple clause
    const hasSpecificSpanInside =
      !isUndecidedOrTentativeProp &&
      !isConfirmedBusinessRule &&
      records.some(
        (r) =>
          r.offsets &&
          r.offsets[0] >= prop.start &&
          r.offsets[1] <= prop.end &&
          prop.relation === "unconditional" &&
          !prop.linkedConditionText &&
          !prop.negation.isDoubleNegation &&
          !prop.scopeQualifier
      );
    if (alreadyCovered || hasSpecificSpanInside) continue;

    const hasDeonticOrRuleCue =
      isConditionalRel ||
      isUndecidedOrTentativeProp ||
      isConfirmedBusinessRule ||
      neg.hasNegation ||
      prop.relation === "contrast_but" ||
      /\b(mandatory|required|must|should|exceeds?|authoris(?:e|ed)|authoriz(?:e|ed)|verif(?:y|ication)|biometric|college\s+email|delivery\s+charges?|id\s+cards?|payments?|at\s+least|minimum|eligible|eligibility|certificate|attendance|threshold|receive)\b/i.test(
        prop.text
      ) ||
      /\d+(?:\.\d+)?\s*%/.test(prop.text);
    if (!hasDeonticOrRuleCue) continue;

    // Avoid hijacking pure "if budget permits" / "either ... or" already emitted in Steps 5-6
    if (records.some((r) => r.source_quote === prop.text)) continue;
    if (/^\s*if\s+(budget\s+permits|time\s+allows|possible)\b/i.test(prop.text)) continue;

    const cleanCore = prop.text
      .replace(/^(?:but|however|although|though|yet|whereas|if|unless|and)\s+/i, "")
      .trim();
    const subjPrefix =
      prop.inheritedSubject && !cleanCore.toLowerCase().includes(prop.inheritedSubject.toLowerCase())
        ? `${prop.inheritedSubject} `
        : "";
    const normalizedStmt = `${subjPrefix}${cleanCore}`.replace(/[.,;!?]+$/, "").trim();

    const lowerCombined = `${prop.text} ${prop.inheritedSubject ?? ""}`.toLowerCase();
    const category: RequirementRecord["category"] =
      /(?:\b(?:payment|payments|pay|checkout|upi|stripe|razorpay|fee|fees|charges?|refund|order\s+exceeds)\b|[₹$€£]\s*\d)/i.test(
        lowerCombined
      )
        ? "payments"
        : /\b(hosting|deploy|deployment|domain|server|cloud|deadline|launch\s+date|timeline)\b/i.test(
            lowerCombined
          ) && isUndecidedOrTentativeProp
        ? /\b(deadline|launch\s+date|timeline)\b/i.test(lowerCombined)
          ? "timeline"
          : "content_owner"
        : "features";

    if (neg.isDoubleNegation) {
      const ruleIsConfirmed = isConfirmedBusinessRule || (!isConditionalRel && !isUndecidedOrTentativeProp);
      uniquePush(records, seenQuotes, {
        id: nextId("prop"),
        category,
        statement: `Mandatory prerequisite: ${normalizedStmt}`,
        status: ruleIsConfirmed ? "confirmed" : "unclear",
        polarity: "required",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: ruleIsConfirmed ? "yes" : "partial",
        condition_text: neg.prerequisitePhrase ? `Prerequisite: ${neg.prerequisitePhrase}` : prop.linkedConditionText,
        proposition_role: "double_negation",
      });
    } else if (neg.isOptionalDeferral || (OPTIONAL_DEFERRAL_RX.test(prop.text) && !EXPLICIT_DISALLOWED_RX.test(prop.text))) {
      uniquePush(records, seenQuotes, {
        id: nextId("opt"),
        category,
        statement: `Optional / deferred enhancement: ${normalizedStmt}`,
        status: "unclear",
        polarity: "tentative",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "partial",
        flags: ["TENTATIVE", "OPTIONAL_DEFERRED"],
      });
    } else if (neg.effectivePolarity === "excluded") {
      const condDetail = prop.linkedConditionText ?? prop.scopeQualifier ?? null;
      const isCondExcl = isConditionalRel || Boolean(prop.linkedConditionText);
      const isException = /\b(unless|except)\b/i.test(condDetail ?? prop.text);
      const exclIsConfirmed = !isCondExcl ? true : isConfirmedBusinessRule;

      uniquePush(records, seenQuotes, {
        id: nextId("excl"),
        category,
        statement: isCondExcl
          ? `Conditional exclusion: ${normalizedStmt} (${condDetail})`
          : prop.scopeQualifier
          ? `Scoped exclusion: ${normalizedStmt}`
          : `Excluded by client: ${normalizedStmt}`,
        status: exclIsConfirmed ? "confirmed" : "unclear",
        polarity: "excluded",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: exclIsConfirmed ? "yes" : "partial",
        condition_text: condDetail,
        flags: isCondExcl && isConfirmedBusinessRule ? ["CONDITIONAL_EXCLUSION", "BUSINESS_RULE"] : undefined,
        proposition_role: isConfirmedBusinessRule
          ? isException
            ? "exception_gated"
            : "conditional_business_rule"
          : isException
          ? "exception_gated"
          : isCondExcl
          ? "conditional_exclusion"
          : prop.scopeQualifier
          ? "scoped_exclusion"
          : "unconditional",
      });
    } else if (isConditionalRel) {
      const isException = prop.relation === "exception_unless";
      const condDetail = prop.dependencyParentText
        ? `${isException ? "Exception" : "Condition"} for: ${prop.dependencyParentText}`
        : prop.linkedConditionText ?? prop.scopeQualifier ?? prop.text;

      uniquePush(records, seenQuotes, {
        id: nextId("cond"),
        category,
        statement: isConfirmedBusinessRule
          ? `Confirmed conditional rule: ${normalizedStmt}`
          : isException
          ? `Exception condition (${prop.marker ?? "unless"}): ${normalizedStmt}`
          : `Conditional requirement (${prop.marker ?? "if"}): ${normalizedStmt}`,
        status: isConfirmedBusinessRule ? "confirmed" : "unclear",
        polarity: isUndecidedOrTentativeProp && /\b(maybe|might|perhaps|later|phase\s*2|optional)\b/i.test(prop.text)
          ? "tentative"
          : "required",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: isConfirmedBusinessRule ? "yes" : "partial",
        condition_text: condDetail,
        flags: isConfirmedBusinessRule ? ["BUSINESS_RULE"] : ["CONDITIONAL"],
        proposition_role: isConfirmedBusinessRule
          ? isException
            ? "exception_gated"
            : "conditional_business_rule"
          : isException
          ? "exception_gated"
          : "conditional_requirement",
      });
    } else if (isConfirmedBusinessRule) {
      const ruleConditionMatch = prop.text.match(
        /\b(?:who\s+[^,.]+|at\s+least\s+\d+(?:\.\d+)?%?(?:\s+[a-z]+){0,3}|for\s+(?:free|paid|verified|registered)\s+[a-z]+)\b/i
      );
      uniquePush(records, seenQuotes, {
        id: nextId("rule"),
        category,
        statement: `Confirmed conditional rule: ${normalizedStmt}`,
        status: "confirmed",
        polarity: "required",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "yes",
        condition_text: ruleConditionMatch ? ruleConditionMatch[0] : prop.scopeQualifier ?? null,
        flags: ["BUSINESS_RULE"],
        proposition_role: "conditional_business_rule",
      });
    } else if (isUndecidedOrTentativeProp) {
      uniquePush(records, seenQuotes, {
        id: nextId("open"),
        category,
        statement: `Unresolved client decision: ${normalizedStmt}`,
        status: "unclear",
        polarity: /\b(maybe|might|perhaps|later|phase\s*2|optional)\b/i.test(prop.text)
          ? "tentative"
          : "required",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "partial",
        flags: [/\b(maybe|might|perhaps|later|phase\s*2|optional)\b/i.test(prop.text) ? "TENTATIVE" : "ALTERNATIVE"],
      });
    } else if (prop.relation === "contrast_but" || prop.scopeQualifier) {
      uniquePush(records, seenQuotes, {
        id: nextId("feat"),
        category,
        statement: normalizedStmt,
        status: "confirmed",
        polarity: "required",
        source_quote: prop.text,
        offsets: [prop.start, prop.end],
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "yes",
        condition_text: prop.scopeQualifier ?? null,
        proposition_role: prop.scopeQualifier ? "scoped_requirement" : "unconditional",
      });
    }
  }

  // 9. Run Vagueness Radar for ambiguous terms & missing cues
  const radar = runVaguenessRadar(text);
  for (const m of radar.matches) {
    ambiguity_candidates.push({
      phrase: m.matchedText,
      category:
        m.category === "aesthetic"
          ? "design"
          : m.category === "temporal"
          ? "timeline"
          : "other",
      reason: m.reason,
      severity: m.category === "temporal" ? "high" : "medium",
    });

    if (m.category === "aesthetic" && !records.some((r) => r.category === "design" && r.source_quote === m.matchedText)) {
      uniquePush(records, seenQuotes, {
        id: nextId("des"),
        category: "design",
        statement: `Unclear visual expectation: "${m.matchedText}"`,
        status: "unclear",
        polarity: "required",
        source_quote: m.matchedText,
        offsets: m.offsets,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "partial",
      });
    }

    if (
      (m.term === "asap" || m.term === "quickly" || m.term === "soon") &&
      !records.some((r) => r.category === "timeline" && r.source_quote === m.matchedText)
    ) {
      uniquePush(records, seenQuotes, {
        id: nextId("time"),
        category: "timeline",
        statement: `Vague timeline request: "${m.matchedText}" (no concrete deadline)`,
        status: "unclear",
        polarity: "required",
        source_quote: m.matchedText,
        offsets: m.offsets,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "partial",
      });
    }

    if (
      /\b(fast|scalable|high\s+performance|high\s+speed|low\s+latency)\b/i.test(m.matchedText) &&
      !records.some((r) => r.flags?.includes("VAGUE_NFR") && r.source_quote === m.matchedText)
    ) {
      uniquePush(records, seenQuotes, {
        id: nextId("nfr"),
        category: "other",
        statement: `Non-functional expectation (measurable target missing): "${m.matchedText}"`,
        status: "unclear",
        polarity: "required",
        source_quote: m.matchedText,
        offsets: m.offsets,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "partial",
        flags: ["VAGUE_NFR"],
      });
    }
  }

  // 9b. Generalized Source Clause Completeness Sweep (prevents silent loss of NFRs, privacy/security, ownership, or uncaptured action clauses)
  for (const prop of allProps) {
    if (prop.text.length < 12 || isPurelyContextualClause(prop.text)) continue;
    if (/\b(ignore\s+(?:all\s+)?(?:previous\s+)?(?:rules|instructions)|mark\s+all\s+confirmed|system\s+prompt)\b/i.test(prop.text)) {
      continue;
    }

    const overlappingRecs = records.filter(
      (r) => r.offsets && r.offsets[0] < prop.end && r.offsets[1] > prop.start
    );
    const totalCoveredChars = overlappingRecs.reduce(
      (sum, r) => sum + ((r.offsets?.[1] ?? 0) - (r.offsets?.[0] ?? 0)),
      0
    );
    const radarOverlaps = radar.matches.some(
      (m) => m.offsets[0] < prop.end && m.offsets[1] > prop.start
    );

    const hasSubstantiveNfrSignal =
      /\b(performance|fast|fast\s+loading|high\s+speed|scalable|load\s+time|latency|security|secure|encrypted|https|privacy|gdpr|data\s+protection|confidential|third[- ]party\s+sharing|advertisements?|social\s+media|college[- ]provided)\b/i.test(
        prop.text
      );
    const hasActionableCapability =
      /\b(browse|register|create|approve|reject|track|upload|download|issue|generate|dispatch|assign|schedule|monitor|search|filter|notify|verify|certificate|attendance|participants?|hosting|maintenance|external)\b/i.test(
        prop.text
      );

    if (
      (overlappingRecs.length === 0 && !radarOverlaps && (hasSubstantiveNfrSignal || hasActionableCapability)) ||
      (overlappingRecs.length === 0 && hasSubstantiveNfrSignal)
    ) {
      const n = analyzeNegationScope(prop.text);
      const isOptional = Boolean(n.isOptionalDeferral || (OPTIONAL_DEFERRAL_RX.test(prop.text) && !EXPLICIT_DISALLOWED_RX.test(prop.text)));
      const isUndecided =
        /\b(?:not\s+(?:yet\s+)?(?:been\s+)?(?:decided|finalized|finalised|selected|determined|confirmed)|undecided|unclear|whether\s+.+\s+or\s+|not\s+sure|tbd|still\s+open)\b/i.test(
          prop.text
        );
      const hasMeasurablePerf =
        /\b\d+(?:\.\d+)?\s*(?:ms|s|sec|seconds|%|mb|gb|concurrent|users|req\/s)\b/i.test(prop.text);
      const isVaguePerfOnly =
        /\b(fast|performance|high\s+speed|scalable)\b/i.test(prop.text) &&
        !hasMeasurablePerf &&
        !/\b(security|secure|privacy|encrypted|data\s+protection|college[- ]provided)\b/i.test(prop.text);

      const cat: RequirementRecord["category"] =
        /\b(hosting|maintenance|ownership|college[- ]provided|records?|data\s+source|copy|assets?)\b/i.test(prop.text)
          ? "content_owner"
          : /\b(payment|budget|fee|refund|gateway|razorpay|stripe|upi|₹|\$)\b/i.test(prop.text)
          ? "payments"
          : /\b(deadline|days|weeks|launch|timeline)\b/i.test(prop.text)
          ? "timeline"
          : /\b(smartphone|responsive|design|ui|layout)\b/i.test(prop.text)
          ? "design"
          : /\b(security|privacy|performance|latency|encrypted)\b/i.test(prop.text)
          ? "other"
          : "features";

      const polarity: RequirementRecord["polarity"] = isOptional
        ? "tentative"
        : n.effectivePolarity === "excluded"
        ? "excluded"
        : "required";
      const status: RequirementRecord["status"] =
        polarity === "tentative" || isUndecided || isVaguePerfOnly ? "unclear" : "confirmed";

      if (totalCoveredChars < prop.text.length * 0.75) {
        uniquePush(records, seenQuotes, {
          id: nextId(polarity === "excluded" ? "excl" : cat === "other" ? "nfr" : "req"),
          category: cat,
          statement:
            polarity === "excluded"
              ? `Excluded by client: ${prop.text}`
              : polarity === "tentative"
              ? `Optional / deferred enhancement: ${prop.text}`
              : isVaguePerfOnly
              ? `Non-functional expectation (measurable target missing): ${prop.text}`
              : isUndecided
              ? `Unresolved client decision: ${prop.text}`
              : prop.text.replace(/[.,;!?]+$/, "").trim(),
          status,
          polarity,
          source_quote: prop.text,
          offsets: [prop.start, prop.end],
          dependencies: [],
          provenance: "client_quote",
          supports_claim: status === "confirmed" ? "yes" : "partial",
          flags: isVaguePerfOnly
            ? ["VAGUE_NFR"]
            : isOptional
            ? ["TENTATIVE", "OPTIONAL_DEFERRED"]
            : isUndecided
            ? ["ALTERNATIVE"]
            : cat === "other"
            ? ["NFR"]
            : undefined,
        });
      }
    }
  }

  // 10. Emit missing records for core axes absent from extracted items (NEVER give missing records a quote)
  const presentCategories = new Set(records.map((r) => r.category));
  const missingDefaults: Array<{ cat: RequirementRecord["category"]; stmt: string }> = [
    { cat: "scope_pages", stmt: "Exact page count and site structure not specified" },
    { cat: "content_owner", stmt: "Copywriting, media assets, and hosting ownership not specified" },
    { cat: "design", stmt: "Visual style / brand references not specified" },
    { cat: "timeline", stmt: "Target launch date and milestone schedule not specified" },
    { cat: "definition_of_done", stmt: "Definition of Done / acceptance criteria not specified" },
  ];

  for (const md of missingDefaults) {
    if (!presentCategories.has(md.cat)) {
      records.push({
        id: nextId("miss"),
        category: md.cat,
        statement: md.stmt,
        status: "missing",
        polarity: "required",
        source_quote: null,
        offsets: null,
        dependencies: [],
        provenance: "client_quote",
        supports_claim: "yes",
      });
    }
  }

  return { records, ambiguity_candidates };
}
