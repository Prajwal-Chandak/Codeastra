import type { AcceptanceCondition, RequirementRecord } from "./types.ts";

interface DoDRule {
  pattern: RegExp;
  build: (rec: RequirementRecord) => Pick<AcceptanceCondition, "given" | "when" | "then">;
}

const DOD_RULES: DoDRule[] = [
  {
    pattern: /\border(?:ing)?\b|\bcart\b|\be-?commerce\b/i,
    build: () => ({
      given: "A customer has selected available items",
      when: "The customer submits an order",
      then: "The system records the submitted order and displays an order reference",
    }),
  },
  {
    pattern: /\bbooking\b|\bappointment\b|\breservation\b/i,
    build: () => ({
      given: "A visitor selects an available service and requested date/time",
      when: "They submit the booking request",
      then: "The system captures the request and confirms receipt according to agreed workflow",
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
    pattern: /\bpayment\b|\bcheckout\b|\bupi\b|\bgateway\b/i,
    build: () => ({
      given: "An order summary has a verified payable total",
      when: "The customer completes payment using the agreed method",
      then: "The system records the payment state without duplicating charges",
    }),
  },
  {
    pattern: /\bpage\s+scope\b|\bpages?\b/i,
    build: (rec) => ({
      given: `Navigation and content for "${rec.statement}" are supplied`,
      when: "A visitor opens each scoped page across mobile and desktop viewports",
      then: "All agreed pages render cleanly without broken links or horizontal overflow",
    }),
  },
  {
    pattern: /\bmenu\b|\bcatalogue\b|\bcatalog\b/i,
    build: () => ({
      given: "Published items and prices exist in the catalogue",
      when: "A visitor opens the menu/catalogue view",
      then: "Each item displays its approved title, availability, and current price",
    }),
  },
  {
    pattern: /\bdashboard\b|\banalytics\b|\breporting\b/i,
    build: () => ({
      given: "An authorized user views the dashboard with active source data",
      when: "They select a date filter or metric view",
      then: "Displayed figures match the underlying source records",
    }),
  },
  {
    pattern: /\bcopy\b|\bcontent\b|\bhosting\b|\bownership\b/i,
    build: (rec) => ({
      given: `Agreed ownership (${rec.statement}) is assigned before build freeze`,
      when: "Pre-launch handover checks run",
      then: "All assigned assets or hosting credentials are verified in place",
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

function checkUntestableReason(rec: RequirementRecord): string | undefined {
  if (rec.stale_evidence || (rec.user_edited && !rec.verified)) {
    return "Untestable until edited statement is re-verified with client.";
  }
  if (rec.provenance === "builder_proposed" && rec.approval_state !== "client_confirmed") {
    return "Untestable as final scope until client confirms Builder-Proposed requirement.";
  }
  if (rec.status !== "confirmed") {
    if (rec.flags?.includes("ALTERNATIVE")) {
      return "Untestable until client picks Option A vs B.";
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
 * Deterministically compiles compact Given–When–Then Acceptance Conditions linked
 * 1:1 to requirements. Never introduces unrequested features or performance SLAs.
 * Marks dependent conditions `needsReview = true` whenever a linked requirement changes.
 */
export function compileAcceptanceConditions(
  records: RequirementRecord[],
  existingConditions: AcceptanceCondition[] = []
): AcceptanceCondition[] {
  const prevByReqId = new Map(existingConditions.map((c) => [c.requirementId, c]));
  const result: AcceptanceCondition[] = [];

  for (const rec of records) {
    // Missing decisions and explicitly excluded items don't get feature build acceptance specs
    if (rec.status === "missing" || rec.polarity === "excluded") continue;

    const prev = prevByReqId.get(rec.id);
    const untestableReason = checkUntestableReason(rec);

    if (prev) {
      const statementChanged = prev.requirementStatement !== rec.statement;
      // Downgrade previously approved DoD to proposed if requirement becomes untestable or changes statement
      const nextStatus =
        untestableReason || statementChanged ? ("proposed" as const) : prev.status;
      result.push({
        ...prev,
        status: nextStatus,
        requirementStatement: rec.statement,
        untestableReason,
        needsReview: prev.needsReview || statementChanged,
      });
      continue;
    }

    const matchedRule = DOD_RULES.find((rule) => rule.pattern.test(rec.statement));
    const gwt = matchedRule
      ? matchedRule.build(rec)
      : {
          given: `Confirmed configuration for "${rec.statement}" is active`,
          when: "The user executes this workflow step",
          then: "The system completes the expected behaviour without errors",
        };

    result.push({
      id: `dod_${rec.id}`,
      requirementId: rec.id,
      requirementStatement: rec.statement,
      given: gwt.given,
      when: gwt.when,
      then: gwt.then,
      status: "proposed",
      needsReview: false,
      untestableReason,
    });
  }

  return result;
}
