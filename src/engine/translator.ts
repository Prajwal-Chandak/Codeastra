import type {
  AcceptanceCondition,
  RequirementRecord,
  StakeholderHandoverReport,
  StakeholderPerspectiveId,
  TranslatedItemKind,
  TranslatedRequirementView,
} from "./types.ts";

const PERSPECTIVE_LABELS: Record<StakeholderPerspectiveId, string> = {
  client: "Client-Friendly Scope",
  developer: "Developer Implementation Considerations",
  designer: "Designer Experience Considerations",
  tester: "Tester Verification Considerations",
  pm: "Project Manager Delivery Considerations",
};

function deriveBaseItemKind(rec: RequirementRecord): TranslatedItemKind {
  if (rec.status === "confirmed" && rec.polarity === "required" && !rec.stale_evidence && rec.provenance !== "builder_proposed") {
    return "confirmed_requirement";
  }
  if (rec.status === "missing" || rec.status === "unclear" || rec.stale_evidence) {
    return "unresolved_decision";
  }
  if (rec.provenance === "builder_proposed") {
    return "suggested_approach";
  }
  return "derived_consideration";
}

function buildPerspectiveTranslation(
  rec: RequirementRecord,
  perspective: StakeholderPerspectiveId,
  linkedDod: AcceptanceCondition[]
): { summary: string; notes: string[]; kind: TranslatedItemKind } {
  const baseKind = deriveBaseItemKind(rec);
  const lower = rec.statement.toLowerCase();
  const isExcluded = rec.polarity === "excluded";
  const isConditional = Boolean(rec.flags?.includes("CONDITIONAL"));
  const isTentative = rec.polarity === "tentative";

  if (isExcluded) {
    const msg = `Explicitly excluded from build: ${rec.statement}`;
    return {
      kind: baseKind,
      summary: msg,
      notes: [
        perspective === "tester"
          ? "Verify negative guard / absence in QA checklist."
          : "Do not allocate design, implementation, or estimation effort here.",
      ],
    };
  }

  switch (perspective) {
    case "client": {
      const caveat = isConditional
        ? " (Conditional — depends on agreed budget/prerequisite)"
        : isTentative
        ? " (Tentative idea — optional unless confirmed)"
        : rec.status !== "confirmed"
        ? " (Needs your final decision before build)"
        : "";
      return {
        kind: baseKind,
        summary: `${rec.statement}${caveat}`,
        notes: [
          rec.source_quote
            ? `Based directly on your note: "${rec.source_quote}"`
            : "Needs confirmation from your team before we proceed.",
        ],
      };
    }

    case "developer": {
      const techHints: string[] = [];
      if (/\bpayment|checkout|upi|stripe|razorpay\b/.test(lower)) {
        techHints.push("Suggested approach: configure idempotent webhook verification, server-side order state checks, and refund states.");
      } else if (/\bbooking|appointment|slot\b/.test(lower)) {
        techHints.push("Suggested approach: prevent slot collision via server/atomic booking check or manual confirmation queue.");
      } else if (/\bform|contact|enquiry\b/.test(lower)) {
        techHints.push("Suggested approach: schema-validate inputs client + server side and log submission confirmation state.");
      } else if (/\bhosting|deploy\b/.test(lower)) {
        techHints.push("Suggested approach: confirm DNS, TLS, and environment secrets responsibility before provisioning.");
      } else {
        techHints.push("Derived implementation note: bind data model & state validation strictly to agreed scope.");
      }
      return {
        kind: rec.status === "confirmed" ? "derived_consideration" : "unresolved_decision",
        summary: rec.status === "confirmed" ? `${rec.statement} — engineering scope` : `[Unresolved] ${rec.statement}`,
        notes: techHints,
      };
    }

    case "designer": {
      const uxHints: string[] = [];
      if (/\bmenu|catalog|store|order\b/.test(lower)) {
        uxHints.push("Design item availability badges, responsive cards, and empty-cart/error feedback states.");
      } else if (/\bmodern|sleek|clean|mobile|design\b/.test(lower)) {
        uxHints.push("Awaiting brand tokens, typography hierarchy, and mobile breakpoint references (do not guess style).");
      } else {
        uxHints.push("Define loading, empty, error, and confirmation UI states across mobile (390px) & desktop.");
      }
      return {
        kind: rec.status === "confirmed" ? "derived_consideration" : "unresolved_decision",
        summary: `UX/UI Consideration — ${rec.statement}`,
        notes: uxHints,
      };
    }

    case "tester": {
      const testNotes =
        linkedDod.length > 0
          ? linkedDod.map(
              (ac) => `[${ac.status.toUpperCase()}] Given ${ac.given} -> When ${ac.when} -> Then ${ac.then}`
            )
          : ["Coverage gap: generate and approve Given–When–Then test condition before code complete."];
      return {
        kind: rec.status === "confirmed" ? "derived_consideration" : "unresolved_decision",
        summary: `Verification Plan — ${rec.statement}`,
        notes: testNotes,
      };
    }

    case "pm": {
      const pmNotes: string[] = [];
      if (rec.category === "content_owner") {
        pmNotes.push("Critical path dependency: track asset/credential handover owner & target date.");
      }
      if (rec.status !== "confirmed") {
        pmNotes.push("Open client blocker: keep out of frozen sprint backlog until confirmation arrives.");
      } else {
        pmNotes.push("Verified baseline: track checklist & linked acceptance sign-off.");
      }
      return {
        kind: rec.status === "confirmed" ? "confirmed_requirement" : "unresolved_decision",
        summary: `Delivery Tracking — ${rec.statement}`,
        notes: pmNotes,
      };
    }
  }
}

/**
 * Generates tailored stakeholder handover reports using the exact same stable requirement IDs
 * without ever upgrading technical suggestions or unresolved assumptions into confirmed scope.
 */
export function translateScopeByPerspective(input: {
  perspective: StakeholderPerspectiveId;
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
}): StakeholderHandoverReport {
  const perspectiveLabel = PERSPECTIVE_LABELS[input.perspective];
  const activeRecords = input.records.filter((r) => !r.superseded_by);

  const items: TranslatedRequirementView[] = activeRecords.map((rec) => {
    const linkedDod = input.acceptanceConditions.filter(
      (ac) => ac.requirementId === rec.id && ac.status !== "rejected"
    );
    const translated = buildPerspectiveTranslation(rec, input.perspective, linkedDod);
    const constraintsAndExclusions: string[] = [];
    if (rec.polarity === "excluded") constraintsAndExclusions.push("EXCLUDED BY CLIENT");
    if (rec.polarity === "tentative") constraintsAndExclusions.push("TENTATIVE (NOT CONFIRMED)");
    if (rec.flags?.includes("CONDITIONAL")) constraintsAndExclusions.push("CONDITIONAL SCOPE");
    if (rec.stale_evidence) constraintsAndExclusions.push("EDITED — EVIDENCE INVALIDATED");
    if (rec.provenance === "builder_proposed") {
      constraintsAndExclusions.push("BUILDER-PROPOSED (UNCONFIRMED)");
    }

    return {
      requirementId: rec.id,
      category: rec.category,
      baseStatement: rec.statement,
      baseStatus: rec.status,
      basePolarity: rec.polarity,
      itemKind: translated.kind,
      translatedSummary: translated.summary,
      notes: translated.notes,
      constraintsAndExclusions,
      acceptanceConditionIds: linkedDod.map((d) => d.id),
    };
  });

  const confirmedCnt = items.filter((i) => i.baseStatus === "confirmed" && i.basePolarity === "required").length;
  const unresolvedCnt = items.filter((i) => i.itemKind === "unresolved_decision").length;

  const summary = `${perspectiveLabel}: ${confirmedCnt} confirmed deliverable(s), ${unresolvedCnt} open/unverified item(s). Technical considerations & suggestions remain distinct from confirmed client scope.`;

  const mdLines = [
    `# BriefReady Handover View — ${perspectiveLabel}`,
    "",
    `> ${summary}`,
    "",
    ...items.map((item) => {
      const badge = `[${item.requirementId} | ${item.itemKind.replace(/_/g, " ").toUpperCase()}]`;
      const caveats =
        item.constraintsAndExclusions.length > 0
          ? ` _(${item.constraintsAndExclusions.join(", ")})_`
          : "";
      const notes = item.notes.map((n) => `  - ${n}`).join("\n");
      return `- ${badge} **${item.translatedSummary}**${caveats}\n${notes}`;
    }),
  ];

  return {
    perspective: input.perspective,
    perspectiveLabel,
    summary,
    items,
    markdownExport: mdLines.join("\n"),
  };
}
