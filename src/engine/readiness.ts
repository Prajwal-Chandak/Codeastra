import type {
  DecisionNode,
  DecisionResolution,
  RankedQuestion,
  ReadinessAxisDetail,
  ReadinessReport,
  RecordStatus,
  RequirementRecord,
} from "./types.ts";

const SIX_AXES: Array<{
  axis: ReadinessAxisDetail["axis"];
  label: string;
}> = [
  { axis: "scope_pages", label: "Scope / Pages" },
  { axis: "features", label: "Core Features" },
  { axis: "content_owner", label: "Content & Hosting Owner" },
  { axis: "design", label: "Design Baseline" },
  { axis: "timeline", label: "Timeline / Deadline" },
  { axis: "definition_of_done", label: "Definition of Done" },
];

function weightForStatus(
  status: RecordStatus | "not_applicable",
  partial?: boolean
): number {
  if (status === "not_applicable") return 1.0;
  if (status === "confirmed") return partial ? 0.65 : 1.0;
  if (status === "unclear") return 0.35;
  return 0.0;
}

function resolveAxisStatus(
  records: RequirementRecord[],
  axis: ReadinessAxisDetail["axis"],
  resolutions?: Record<string, DecisionResolution>,
  nodes?: DecisionNode[]
): { status: RecordStatus | "not_applicable"; partial: boolean } {
  const naResolution = resolutions
    ? Object.values(resolutions).find(
        (res) =>
          res.kind === "not_applicable" &&
          nodes?.some((n) => n.id === res.decisionId && n.category === axis)
      )
    : undefined;

  const matching = records.filter((r) => r.category === axis);
  if (matching.length === 0) {
    if (naResolution) return { status: "not_applicable", partial: false };
    return { status: "missing", partial: false };
  }

  const hasConflictOrStale = matching.some(
    (r) =>
      r.flags?.includes("CONTRADICTION") ||
      r.flags?.includes("SEMANTIC_MISMATCH") ||
      r.stale_evidence === true ||
      (r.user_edited === true && r.verified !== true)
  );
  if (hasConflictOrStale) return { status: "unclear", partial: false };

  const hasValidConfirmed = matching.some(
    (r) =>
      r.status === "confirmed" &&
      r.provenance !== "builder_proposed" &&
      r.evidence_valid !== false
  );
  const hasUnclearNonTentative = matching.some(
    (r) => r.status === "unclear" && r.polarity !== "tentative"
  );
  const hasTentativeUnclear = matching.some(
    (r) => r.status === "unclear" && r.polarity === "tentative"
  );

  if (axis === "timeline" || axis === "scope_pages" || axis === "design") {
    // Tentative optional wishes never drag down an explicitly confirmed timeline, layout, or page baseline
    if (hasUnclearNonTentative) return { status: "unclear", partial: false };
    if (hasValidConfirmed) return { status: "confirmed", partial: false };
    if (hasTentativeUnclear) return { status: "unclear", partial: false };
    return { status: "missing", partial: false };
  }

  // For features / content_owner / DoD:
  // If core item is confirmed AND there is non-tentative unresolved clarity/proposal on the same axis -> partial (0.65)
  if (hasValidConfirmed) {
    return { status: "confirmed", partial: hasUnclearNonTentative };
  }
  if (hasUnclearNonTentative || hasTentativeUnclear) {
    return { status: "unclear", partial: false };
  }
  if (naResolution) return { status: "not_applicable", partial: false };
  return { status: "missing", partial: false };
}

/**
 * Computes the 6-axis heuristic Scope Readiness Score:
 *   Confirmed = 1.0 (0.65 if mixed with open non-tentative caveats),
 *   Not Applicable (explicit) = 1.0,
 *   Unclear = 0.35, Missing = 0.0
 *   Score = Math.round((sum / 6) * 100)
 *
 * FORBIDDEN: Never allows "Ready to Build" while any P0, suppressed critical decision,
 * or unresolved evidence conflict remains open. Always labeled (Heuristic).
 */
export function computeReadiness(
  records: RequirementRecord[],
  activeQuestions: RankedQuestion[],
  options?: {
    suppressedQuestions?: RankedQuestion[];
    resolutions?: Record<string, DecisionResolution>;
    nodes?: DecisionNode[];
  }
): ReadinessReport {
  const axes: ReadinessAxisDetail[] = SIX_AXES.map(({ axis, label }) => {
    const resolved = resolveAxisStatus(records, axis, options?.resolutions, options?.nodes);
    return {
      axis,
      label,
      status: resolved.status,
      partial: resolved.partial,
      weight: weightForStatus(resolved.status, resolved.partial),
    };
  });

  const sum = axes.reduce((acc, a) => acc + a.weight, 0);
  const rawPct = (sum / SIX_AXES.length) * 100;
  const score = Math.round(rawPct);

  const unresolvedP0Count = activeQuestions.filter((q) => q.tier === "P0").length;
  const suppressedCriticalCount = (options?.suppressedQuestions ?? []).filter(
    (q) => q.targetsCriticalUnresolved || q.rawScore >= 4.0
  ).length;
  const unresolvedConflictCount = records.filter(
    (r) =>
      r.flags?.includes("CONTRADICTION") ||
      r.flags?.includes("SEMANTIC_MISMATCH") ||
      r.stale_evidence === true ||
      (r.user_edited === true && r.verified !== true)
  ).length;

  const readyToBuildAllowed =
    unresolvedP0Count === 0 &&
    suppressedCriticalCount === 0 &&
    unresolvedConflictCount === 0 &&
    score >= 85;

  let label = "Clarification Needed (Heuristic)";
  if (unresolvedConflictCount > 0) {
    label = `Evidence Conflicts / Stale Edits (${unresolvedConflictCount}) — Heuristic`;
  } else if (unresolvedP0Count > 0) {
    label = `P0 Blockers Open (${unresolvedP0Count}) — Heuristic`;
  } else if (suppressedCriticalCount > 0) {
    label = `Blocked Downstream Decisions (${suppressedCriticalCount}) — Heuristic`;
  } else if (readyToBuildAllowed) {
    label = "Scope Substantially Confirmed (Heuristic)";
  } else {
    label = "Partial Clarity — Confirm Remaining Gaps (Heuristic)";
  }

  const calculationFormula = `(${axes.map((a) => a.weight.toFixed(2)).join(" + ")}) / 6 × 100 = ${rawPct.toFixed(
    1
  )}% → ${score}% (Heuristic)`;

  const positiveContributors = axes
    .filter((a) => a.status === "confirmed" || a.status === "not_applicable")
    .map((a) =>
      a.partial
        ? `${a.label} partially confirmed (+${a.weight.toFixed(2)})`
        : `${a.label} confirmed (+${a.weight.toFixed(2)})`
    );
  const penalties = axes
    .filter((a) => a.status !== "confirmed" && a.status !== "not_applicable")
    .map((a) => ({
      axis: a.label,
      reason:
        a.status === "missing"
          ? `No verified ${a.label.toLowerCase()} decision found (0.00 / 1.00)`
          : `${a.label} remains unclear or conditional (0.35 / 1.00)`,
      severity: (a.status === "missing" ? "critical" : "moderate") as "critical" | "moderate" | "minor",
    }));
  if (unresolvedP0Count > 0) {
    penalties.unshift({
      axis: "P0 Critical Questions",
      reason: `${unresolvedP0Count} top-priority decision(s) remain unresolved — blocks 'Ready to Build'`,
      severity: "critical",
    });
  }
  if (unresolvedConflictCount > 0) {
    penalties.unshift({
      axis: "Conflicts / Edits",
      reason: `${unresolvedConflictCount} conflicting or edited item(s) await verification`,
      severity: "critical",
    });
  }
  const topImprovements = [
    ...(unresolvedConflictCount > 0
      ? ["Resolve flagged contradictions / edited quotes in Evidence Review."]
      : []),
    ...(unresolvedP0Count > 0
      ? [`Ask and confirm the ${unresolvedP0Count} P0 question(s) in Clarifications.`]
      : []),
    ...axes
      .filter((a) => a.status === "missing")
      .slice(0, 2)
      .map((a) => `Confirm missing ${a.label.toLowerCase()} with client.`),
  ];

  return {
    score,
    label,
    isHeuristic: true,
    readyToBuildAllowed,
    unresolvedP0Count,
    suppressedCriticalCount,
    unresolvedConflictCount,
    axes,
    calculationFormula,
    positiveContributors,
    penalties,
    topImprovements,
  };
}
