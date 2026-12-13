import type { AcceptanceCondition, RequirementRecord } from "./types.ts";

interface DoDRule {
  pattern: RegExp;
  build: (rec: RequirementRecord) => Pick<AcceptanceCondition, "given" | "when" | "then">;
}

function extractActorLabel(text: string): string {
  const m = text.match(
    /\b(students?|organisers?|organizers?|customers?|patients?|doctors?|administrators?|admins?|owners?|drivers?|dispatchers?|members?|visitors?|users?)\b/i
  );
  if (!m) return "a user";
  const raw = m[1].toLowerCase();
  if (raw === "students") return "a student";
  if (raw === "customers") return "a customer";
  if (raw === "patients") return "a patient";
  if (raw === "administrators" || raw === "admins") return "an administrator";
  if (raw === "organisers" || raw === "organizers") return "an organiser";
  if (raw === "drivers") return "a driver";
  if (raw === "users" || raw === "visitors" || raw === "members") return "an authorised user";
  return `a ${raw.replace(/s$/, "")}`;
}

function extractNumericThreshold(text: string): {
  raw: string;
  valueNum: number | null;
  isPct: boolean;
  isCurrency: boolean;
} | null {
  const pct = text.match(/\b(\d+(?:\.\d+)?)\s*%/);
  if (pct) {
    return {
      raw: `${pct[1]}%`,
      valueNum: Number(pct[1]),
      isPct: true,
      isCurrency: false,
    };
  }
  const cur = text.match(/([₹$€£])\s*(\d+(?:,\d+)*(?:\.\d+)?)/);
  if (cur) {
    return {
      raw: `${cur[1]}${cur[2]}`,
      valueNum: Number(cur[2].replace(/,/g, "")),
      isPct: false,
      isCurrency: true,
    };
  }
  const qty = text.match(/\b(\d+)\s+(sessions?|pages?|screens?|days?|weeks?|hours?|items?|events?)\b/i);
  if (qty) {
    return {
      raw: `${qty[1]} ${qty[2]}`,
      valueNum: Number(qty[1]),
      isPct: false,
      isCurrency: false,
    };
  }
  return null;
}

const DOD_RULES: DoDRule[] = [
  {
    pattern: /\border(?:ing)?\b|\bcart\b|\be-?commerce\b/i,
    build: (rec) => {
      const targetText = `${rec.statement} ${rec.source_quote ?? ""}`;
      const num = extractNumericThreshold(targetText);
      return {
        given: num?.isCurrency
          ? `A customer has selected available items with a subtotal exceeding ${num.raw}`
          : "A customer has selected available items in their order",
        when: "The customer submits the order",
        then: num?.isCurrency
          ? `The system records the order and enforces the confirmed ${num.raw} rule consistently`
          : "The system records the submitted order and displays an order confirmation reference",
      };
    },
  },
  {
    pattern: /\bbooking\b|\bappointment\b|\breservation\b/i,
    build: () => ({
      given: "A visitor selects an available service and requested date/time",
      when: "They submit the booking request",
      then: "The system captures the request and confirms receipt according to the agreed workflow",
    }),
  },
  {
    pattern: /\bcontact\s+(?:form|info|page|details)\b|\benquiry\b/i,
    build: () => ({
      given: "A visitor enters valid required contact fields",
      when: "They submit the contact form",
      then: "The system validates the input, delivers the enquiry, and confirms submission",
    }),
  },
  {
    pattern: /\bpayment\b|\bcheckout\b|\bupi\b|\bgateway\b|\bpaid\s+workshops?\b|\bfree\s+events?\b/i,
    build: (rec) => {
      const text = `${rec.statement} ${rec.source_quote ?? ""}`;
      if (/\bfree\s+events?\b/i.test(text) && rec.polarity === "excluded") {
        return {
          given: "A user registers for an event marked free of charge",
          when: "They complete event registration",
          then: "No payment step is triggered and registration succeeds without collecting payment details",
        };
      }
      if (/\bpaid\s+workshops?\b/i.test(text)) {
        return {
          given: "A participant selects a paid workshop registration",
          when: "They proceed through workshop registration checkout",
          then: "Payment completion is required before registration confirmation without duplicating charges",
        };
      }
      return {
        given: "An order summary has a verified payable total",
        when: "The customer completes payment using the agreed method",
        then: "The system records the payment state without duplicating charges",
      };
    },
  },
  {
    pattern: /\bpage\s+scope\b|\bpages?\b/i,
    build: (rec) => ({
      given: `Approved copy and navigation routes for "${rec.statement}" are supplied`,
      when: "A visitor opens each scoped view across mobile and desktop viewports",
      then: "All agreed pages render cleanly without broken navigation links or horizontal overflow",
    }),
  },
  {
    pattern: /\bmenu\b|\bcatalogue\b|\bcatalog\b/i,
    build: () => ({
      given: "Published items and current prices exist in the catalogue",
      when: "A visitor opens the menu/catalogue view",
      then: "Each item displays its approved title, availability, and current price",
    }),
  },
  {
    pattern: /\bdashboard\b|\banalytics\b|\breporting\b/i,
    build: () => ({
      given: "An authorised user views the dashboard with active source data",
      when: "They apply a date filter or metric view",
      then: "Displayed figures match the underlying source records",
    }),
  },
  {
    pattern: /\bcopy\b|\bcontent\b|\bhosting\b|\bownership\b/i,
    build: (rec) => ({
      given: `Agreed ownership (${rec.statement}) is assigned before build freeze`,
      when: "Pre-launch handover checks run",
      then: "All assigned content assets and hosting credentials are verified in place",
    }),
  },
  {
    pattern: /\blaunch\b|\bdate\b|\bdeadline\b/i,
    build: (rec) => ({
      given: "All confirmed deliverables pass pre-launch review",
      when: `The target schedule (${rec.statement}) is reached`,
      then: "Approved scope is live and signed off with the client",
    }),
  },
];

interface BuiltPair {
  primary: Pick<AcceptanceCondition, "given" | "when" | "then">;
  boundary?: Pick<AcceptanceCondition, "given" | "when" | "then">;
}

function buildRequirementSpecificCriteria(rec: RequirementRecord): BuiltPair {
  const combined = `${rec.statement} ${rec.source_quote ?? ""} ${rec.condition_text ?? ""}`.trim();
  const actor = extractActorLabel(combined);
  const num = extractNumericThreshold(combined);

  // 1) Threshold / eligibility business rule (e.g. "at least 75% of sessions receive a completion certificate")
  if (num?.isPct || /\b(certificate|eligible|eligibility|attendance|minimum|at\s+least)\b/i.test(combined)) {
    const thresholdLabel = num?.raw ?? rec.condition_text ?? "the verified minimum threshold";
    const subjectOutcome = /\bcertificate\b/i.test(combined)
      ? "a completion certificate"
      : `the gated outcome stated in "${rec.statement}"`;
    const isAtLeast = !/\b(less\s+than|below|under|max(?:imum)?)\b/i.test(combined);
    const belowValue =
      num && num.valueNum !== null && num.valueNum > 1
        ? `${Math.max(0, num.valueNum - 1)}${num.isPct ? "%" : ""}`
        : `below ${thresholdLabel}`;

    return {
      primary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} meets ${
          isAtLeast ? "equal to or above" : "at or below"
        } ${thresholdLabel} (${rec.condition_text ?? rec.source_quote ?? rec.statement})`,
        when: "The system evaluates eligibility at threshold against all confirmed rules",
        then: `The ${thresholdLabel} eligibility check passes (provided any co-existing role/eligibility conditions are also met), granting ${subjectOutcome}`,
      },
      boundary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} records ${belowValue} (outside threshold ${thresholdLabel})`,
        when: "Eligibility verification executes on that record",
        then: `The system marks the record ineligible ${isAtLeast ? "below" : "above"} ${thresholdLabel} and withholds ${subjectOutcome} until ${thresholdLabel} is satisfied`,
      },
    };
  }

  // 2) Exception-gated RBAC / permission rule (e.g. "Administrators cannot delete records unless authorised by owner")
  if (rec.flags?.includes("EXCEPTION_GATED") || rec.flags?.includes("EXCEPTION_CONDITION") || /\bunless\b|\bauthoris(?:ed|e)|authorized?\b/i.test(combined)) {
    const conditionPhrase = rec.condition_text ?? rec.source_quote ?? "explicit owner authorisation";
    return {
      primary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} holds verified approval (${conditionPhrase})`,
        when: `They trigger the restricted action in "${rec.statement}"`,
        then: "The system permits the action and records an audit trail of the approval",
      },
      boundary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} lacks required approval (${conditionPhrase})`,
        when: `They attempt the restricted action in "${rec.statement}"`,
        then: "The system blocks the operation and leaves protected records unchanged",
      },
    };
  }

  // 3) Conditional pricing / fee waiver rule (e.g. "no delivery charges if order exceeds ₹500")
  if (num?.isCurrency && /\b(waiv|free\s+delivery|delivery\s+charges?|exceeds?|discount|fee)\b/i.test(combined)) {
    return {
      primary: {
        given: `An eligible order subtotal exceeds ${num.raw} (${rec.source_quote ?? rec.statement})`,
        when: "Shipping or fee calculation runs before checkout confirmation",
        then: `The conditional fee waiver applies cleanly for orders above ${num.raw}`,
      },
      boundary: {
        given: `An order subtotal is at or below ${num.raw}`,
        when: "Shipping or fee calculation runs before checkout confirmation",
        then: `The ${num.raw} waiver is not triggered automatically and standard pricing applies`,
      },
    };
  }

  // 4) Free vs paid workshop / tier split rule
  if (/\bfree\s+events?\b/i.test(combined) && rec.polarity === "excluded") {
    return {
      primary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} registers for a free event`,
        when: "Registration is submitted",
        then: "No payment step is requested and confirmation completes immediately",
      },
      boundary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} switches to a paid workshop instead`,
        when: "Registration proceeds to checkout",
        then: "Payment enforcement re-activates rather than skipping payment checks",
      },
    };
  }

  // 4b) General explicit client exclusion verification check (verify excluded functionality is NOT introduced)
  if (rec.polarity === "excluded" && rec.status === "confirmed" && !/\bfree\s+events?\b/i.test(combined)) {
    const excludedSubject = rec.statement
      .replace(/^(?:Excluded by client|Scoped exclusion|Conditional exclusion):\s*/i, "")
      .trim();
    return {
      primary: {
        given: `A complete release build is reviewed against out-of-scope exclusions ("${excludedSubject}")`,
        when: "All navigation, UI components, and integrations are inspected",
        then: `The excluded functionality (${excludedSubject}) is completely absent and cannot be triggered`,
      },
    };
  }

  // 5) Sign-in / SSO / college email / login rule
  if (/\b(login|sign\s*in|college\s+email|otp|sso|oauth|biometric|accounts?)\b/i.test(combined)) {
    const cleanQuote = rec.source_quote ?? rec.statement;
    return {
      primary: {
        given: `${actor.charAt(0).toUpperCase() + actor.slice(1)} initiates access matching "${cleanQuote}"`,
        when: "Valid credentials or approved domain identity are verified",
        then: "Access is granted under the client-confirmed role and sign-in policy",
      },
      boundary: {
        given: "Unverified credentials or unapproved access attempts are submitted",
        when: "Access verification runs",
        then: "Restricted views remain blocked with a clear sign-in error state",
      },
    };
  }

  // 6) Domain rule matches (ordering, booking, payment, dashboard, catalogue, pages, ownership, launch)
  const matchedRule = DOD_RULES.find((rule) => rule.pattern.test(combined));
  if (matchedRule) {
    return { primary: matchedRule.build(rec) };
  }

  // 7) Observable statement-specific fallback (using extracted actor + verbatim intent, no generic boilerplate)
  const cleanSummary = rec.statement
    .replace(/^(?:Core product deliverable|Confirmed conditional rule|Excluded by client|Scoped exclusion):\s*/i, "")
    .trim();
  const quoteAnchor = rec.source_quote ? ` (evidenced by "${rec.source_quote}")` : "";
  return {
    primary: {
      given: `Verified state and inputs required for "${cleanSummary}"${quoteAnchor} exist`,
      when: `${actor.charAt(0).toUpperCase() + actor.slice(1)} completes the ${cleanSummary.toLowerCase()} flow`,
      then: `The observable outcome matches "${cleanSummary}" without altering excluded scope`,
    },
  };
}

function detectMissingMeasurableTarget(rec: RequirementRecord): string | undefined {
  if (rec.flags?.includes("VAGUE_NFR")) {
    return "No measurable quantitative target (e.g., latency ms, throughput, or SLA %) was specified — confirm measurable benchmark instead of inventing one.";
  }
  const combined = `${rec.statement} ${rec.source_quote ?? ""}`;
  if (
    /\b(fast|high\s+performance|high\s+speed|latency|scalable|responsive\s+under\s+load)\b/i.test(combined) &&
    !/\b\d+(?:\.\d+)?\s*(?:ms|s|sec|seconds|%|users|req\/s)\b/i.test(combined)
  ) {
    return "Performance expectation lacks an explicit numeric metric — clarify acceptable response/load target with client.";
  }
  return undefined;
}

function checkUntestableReason(rec: RequirementRecord, missingTarget?: string): string | undefined {
  if (missingTarget) return missingTarget;
  if (rec.stale_evidence || (rec.user_edited && !rec.verified)) {
    return "Untestable until edited statement is re-verified with client.";
  }
  if (rec.provenance === "builder_proposed" && rec.approval_state !== "client_confirmed") {
    return "Untestable as final scope until client confirms Builder-Proposed requirement.";
  }
  if (rec.status !== "confirmed") {
    if (rec.flags?.includes("ALTERNATIVE")) {
      return "Untestable until client picks a concrete option or decision.";
    }
    if (rec.flags?.includes("CONDITIONAL")) {
      return "Untestable until conditional budget/scope dependency is resolved.";
    }
    if (rec.flags?.includes("CONTRADICTION")) {
      return "Untestable until contradictory statements are resolved.";
    }
    if (rec.flags?.includes("RELATIVE_DATE")) {
      return "Untestable against a schedule until an exact calendar date is confirmed.";
    }
    return "Untestable until ambiguous wording is clarified with client.";
  }
  return undefined;
}

/**
 * Deterministically compiles observable, requirement-specific Given–When–Then
 * Acceptance Conditions (including positive & negative boundary conditions and
 * exclusion verification where verified rules apply). Always starts `"proposed"`.
 */
export function compileAcceptanceConditions(
  records: RequirementRecord[],
  existingConditions: AcceptanceCondition[] = []
): AcceptanceCondition[] {
  const prevById = new Map(existingConditions.map((c) => [c.id, c]));
  const result: AcceptanceCondition[] = [];

  for (const rec of records) {
    if (rec.status === "missing") continue;
    // Allow explicit confirmed exclusions & verifiable conditional/exception rules to emit non-introduction verification criteria
    const isConfirmedExclusion = rec.polarity === "excluded" && rec.status === "confirmed";
    if (rec.polarity === "excluded" && !isConfirmedExclusion) continue;

    const missingMeasurableTarget = detectMissingMeasurableTarget(rec);
    const untestableReason = checkUntestableReason(rec, missingMeasurableTarget);
    const built = buildRequirementSpecificCriteria(rec);
    const variants: Array<{
      id: string;
      spec: Pick<AcceptanceCondition, "given" | "when" | "then">;
      labelSuffix?: string;
    }> = [{ id: `dod_${rec.id}`, spec: built.primary }];

    if (built.boundary) {
      variants.push({
        id: `dod_${rec.id}_boundary`,
        spec: built.boundary,
        labelSuffix: " [Boundary / Negative Case]",
      });
    }

    for (const v of variants) {
      const prev = prevById.get(v.id);
      const displayStmt = v.labelSuffix ? `${rec.statement}${v.labelSuffix}` : rec.statement;
      if (prev) {
        const statementChanged = prev.requirementStatement !== displayStmt;
        const nextStatus =
          untestableReason || statementChanged ? ("proposed" as const) : prev.status;
        result.push({
          ...prev,
          status: nextStatus,
          requirementStatement: displayStmt,
          given: statementChanged ? v.spec.given : prev.given,
          when: statementChanged ? v.spec.when : prev.when,
          then: statementChanged ? v.spec.then : prev.then,
          untestableReason,
          missingMeasurableTarget,
          needsReview: prev.needsReview || statementChanged,
        });
      } else {
        result.push({
          id: v.id,
          requirementId: rec.id,
          requirementStatement: displayStmt,
          given: v.spec.given,
          when: v.spec.when,
          then: v.spec.then,
          status: "proposed",
          needsReview: false,
          untestableReason,
          missingMeasurableTarget,
        });
      }
    }
  }

  return result;
}
