import type { DecisionGraph } from "./graph.ts";
import type { ProjectDependencyGraph } from "./projectGraph.ts";
import type {
  AcceptanceCondition,
  NegotiationPackage,
  PackageTierId,
  RequirementRecord,
  StressTestReport,
} from "./types.ts";

function buildNegotiationMessage(pkg: {
  name: string;
  includedLabels: string[];
  optionalLabels: string[];
  deferredLabels: string[];
  mandatoryWarnings: Array<{ statement: string; reason: string }>;
  tradeoffs: string[];
}): string {
  const lines: string[] = [
    `Hi! To keep launch aligned with your priorities, here is our proposed "${pkg.name}" delivery package (for review & explicit sign-off):`,
    "",
    `Included in ${pkg.name} (${pkg.includedLabels.length}):`,
    ...(pkg.includedLabels.length > 0
      ? pkg.includedLabels.map((l) => `- ${l}`)
      : ["- No confirmed deliverables yet"]),
  ];

  if (pkg.optionalLabels.length > 0) {
    lines.push("", `Optional / Nice-to-have (${pkg.optionalLabels.length}):`, ...pkg.optionalLabels.map((l) => `- ${l}`));
  }
  if (pkg.deferredLabels.length > 0) {
    lines.push("", `Deferred to follow-up release (${pkg.deferredLabels.length}):`, ...pkg.deferredLabels.map((l) => `- ${l}`));
  }
  if (pkg.mandatoryWarnings.length > 0) {
    lines.push(
      "",
      "Client Approval Needed (Defers previously requested scope):",
      ...pkg.mandatoryWarnings.map((w) => `- ${w.statement} (${w.reason})`)
    );
  }
  if (pkg.tradeoffs.length > 0) {
    lines.push("", "Key Trade-offs:", ...pkg.tradeoffs.map((t) => `- ${t}`));
  }
  lines.push("", "Please confirm if you approve this delivery split (or reply with adjustments).");
  return lines.join("\n");
}

function evaluatePackageWarnings(
  includedIds: string[],
  deferredIds: string[],
  records: RequirementRecord[],
  projectGraph: ProjectDependencyGraph
): {
  warnings: Array<{ deferredId: string; statement: string; reason: string }>;
  requiresClientApproval: boolean;
} {
  const recMap = new Map(records.map((r) => [r.id, r]));
  const includedSet = new Set(includedIds);
  const warnings: Array<{ deferredId: string; statement: string; reason: string }> = [];

  for (const defId of deferredIds) {
    const rec = recMap.get(defId);
    if (!rec) continue;

    // 1. Deferring an explicitly client-confirmed required capability ALWAYS requires approval
    if (rec.status === "confirmed" && rec.polarity === "required") {
      warnings.push({
        deferredId: rec.id,
        statement: rec.statement,
        reason: "Client explicitly requested this confirmed deliverable; deferring requires sign-off.",
      });
      continue;
    }

    // 2. Deferring any node that an Included item depends on breaks dependency closure
    const blockingIncluded = projectGraph.edges.find(
      (e) =>
        e.from &&
        e.to &&
        ((e.edgeType === "DEPENDS_ON" && includedSet.has(e.from) && e.to === defId) ||
          (e.edgeType === "ENABLES" && e.from === defId && includedSet.has(e.to)))
    );
    if (blockingIncluded) {
      warnings.push({
        deferredId: rec.id,
        statement: rec.statement,
        reason: `Included scope links to this item (${blockingIncluded.edgeType}); removing requires client agreement.`,
      });
    }
  }

  return {
    warnings,
    requiresClientApproval: warnings.length > 0,
  };
}

function enrichPackage(
  id: PackageTierId,
  name: string,
  description: string,
  includedIds: string[],
  optionalIds: string[],
  deferredIds: string[],
  records: RequirementRecord[],
  acceptanceConditions: AcceptanceCondition[],
  decisionGraph: DecisionGraph,
  projectGraph: ProjectDependencyGraph,
  stressReport?: StressTestReport
): NegotiationPackage {
  const recMap = new Map(records.map((r) => [r.id, r]));
  const includedSet = new Set([...includedIds, ...optionalIds]);

  const { warnings, requiresClientApproval } = evaluatePackageWarnings(
    includedIds,
    deferredIds,
    records,
    projectGraph
  );

  const unresolvedDecisionIds = Array.from(decisionGraph.nodes.values())
    .filter((d) => !d.resolved)
    .filter((d) =>
      includedIds.some((id) => recMap.get(id)?.category === d.category)
    )
    .map((d) => d.id);

  const relevantAcceptance = acceptanceConditions.filter(
    (ac) => includedSet.has(ac.requirementId) && ac.status !== "rejected"
  );
  const acceptanceCoverageCount = relevantAcceptance.filter((ac) => ac.status === "approved").length;

  const relevantConstraints = [
    ...records
      .filter((r) => r.polarity === "excluded")
      .map((r) => `Excluded: ${r.statement}`),
    ...(stressReport?.findings
      .filter((f) => f.severity === "high")
      .map((f) => `Constraint: ${f.title}`) ?? []),
  ].slice(0, 4);

  const tradeoffs: string[] = [];
  if (id === "essential_launch") {
    tradeoffs.push("Focuses strictly on confirmed core deliverables and explicit ownership.");
    if (deferredIds.length > 0) {
      tradeoffs.push(`Defers ${deferredIds.length} optional/tentative or complex secondary item(s) to reduce initial delivery risk.`);
    }
  } else if (id === "balanced_delivery") {
    tradeoffs.push("Balances verified requirements with high-priority clarified features while isolating speculative Phase 2 additions.");
  } else {
    tradeoffs.push("Includes all extracted client wishes (confirmed + undecided + builder-proposed) pending explicit confirmation of unresolved decisions.");
  }

  const labelOf = (ids: string[]) =>
    ids.map((i) => recMap.get(i)?.statement).filter((s): s is string => Boolean(s));

  return {
    id,
    name,
    description,
    includedIds,
    optionalIds,
    deferredIds,
    mandatoryDependencyWarnings: warnings,
    requiresClientApproval,
    unresolvedDecisionIds,
    acceptanceCoverageCount,
    acceptanceTotalCount: relevantAcceptance.length,
    tradeoffs,
    relevantConstraints,
    negotiationMessage: buildNegotiationMessage({
      name,
      includedLabels: labelOf(includedIds),
      optionalLabels: labelOf(optionalIds),
      deferredLabels: labelOf(deferredIds),
      mandatoryWarnings: warnings,
      tradeoffs,
    }),
    approvalRecorded: false,
  };
}

/**
 * Builds 3 dependency-aware scope delivery packages without fabricating pricing or development hours.
 * Explicitly respects exclusions and never silently drops mandatory requirements.
 */
export function generateNegotiationPackages(input: {
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
  decisionGraph: DecisionGraph;
  projectGraph: ProjectDependencyGraph;
  stressReport?: StressTestReport;
}): NegotiationPackage[] {
  const candidateReqs = input.records.filter(
    (r) => r.status !== "missing" && r.polarity !== "excluded" && !r.superseded_by
  );

  // Classify conservatively by confirmation state & complexity weight
  const confirmedCore = candidateReqs.filter(
    (r) =>
      r.status === "confirmed" &&
      r.polarity === "required" &&
      !r.stale_evidence &&
      r.provenance !== "builder_proposed"
  );
  const tentativeOrSecondary = candidateReqs.filter(
    (r) =>
      r.polarity === "tentative" ||
      Boolean(r.flags?.includes("CONDITIONAL")) ||
      Boolean(r.flags?.includes("ALTERNATIVE")) ||
      r.provenance === "builder_proposed"
  );
  const unclearActive = candidateReqs.filter(
    (r) =>
      !confirmedCore.some((c) => c.id === r.id) &&
      !tentativeOrSecondary.some((t) => t.id === r.id)
  );

  // Essential Launch: confirmed core deliverables first + dependency closure (never silent drop of confirmed parent deps)
  const essentialInc = confirmedCore.map((r) => r.id);
  const essentialOpt = unclearActive.slice(0, 1).map((r) => r.id);
  const essentialDef = [
    ...unclearActive.slice(1).map((r) => r.id),
    ...tentativeOrSecondary.map((r) => r.id),
  ];

  // Balanced Delivery: confirmed core + clarified non-tentative scope; tentative/phase-2 stays optional/deferred
  const balancedInc = [...confirmedCore.map((r) => r.id), ...unclearActive.map((r) => r.id)];
  const balancedOpt = tentativeOrSecondary.slice(0, 2).map((r) => r.id);
  const balancedDef = tentativeOrSecondary.slice(2).map((r) => r.id);

  // Complete Vision: includes all active scope (with clear unresolved warnings)
  const completeInc = candidateReqs.map((r) => r.id);

  return [
    enrichPackage(
      "essential_launch",
      "Essential Launch",
      "Fastest buildable slice focused on verified core requirements while deferring tentative or unconfirmed scope.",
      essentialInc,
      essentialOpt,
      essentialDef,
      input.records,
      input.acceptanceConditions,
      input.decisionGraph,
      input.projectGraph,
      input.stressReport
    ),
    enrichPackage(
      "balanced_delivery",
      "Balanced Delivery",
      "Confirmed MVP deliverables plus key resolved integrations, keeping speculative items optional.",
      balancedInc,
      balancedOpt,
      balancedDef,
      input.records,
      input.acceptanceConditions,
      input.decisionGraph,
      input.projectGraph,
      input.stressReport
    ),
    enrichPackage(
      "complete_vision",
      "Complete Vision",
      "All requested, conditional, and tentative capabilities bundled for comprehensive client sign-off.",
      completeInc,
      [],
      [],
      input.records,
      input.acceptanceConditions,
      input.decisionGraph,
      input.projectGraph,
      input.stressReport
    ),
  ];
}

export function moveRequirementInPackage(input: {
  packages: NegotiationPackage[];
  packageId: PackageTierId;
  requirementId: string;
  targetBucket: "included" | "optional" | "deferred";
  records: RequirementRecord[];
  acceptanceConditions: AcceptanceCondition[];
  decisionGraph: DecisionGraph;
  projectGraph: ProjectDependencyGraph;
  stressReport?: StressTestReport;
}): NegotiationPackage[] {
  return input.packages.map((pkg) => {
    if (pkg.id !== input.packageId) return pkg;
    const nextInc = pkg.includedIds.filter((id) => id !== input.requirementId);
    const nextOpt = pkg.optionalIds.filter((id) => id !== input.requirementId);
    const nextDef = pkg.deferredIds.filter((id) => id !== input.requirementId);

    if (input.targetBucket === "included") nextInc.push(input.requirementId);
    else if (input.targetBucket === "optional") nextOpt.push(input.requirementId);
    else nextDef.push(input.requirementId);

    return enrichPackage(
      pkg.id,
      pkg.name,
      pkg.description,
      nextInc,
      nextOpt,
      nextDef,
      input.records,
      input.acceptanceConditions,
      input.decisionGraph,
      input.projectGraph,
      input.stressReport
    );
  });
}

export function renameNegotiationPackage(input: {
  packages: NegotiationPackage[];
  packageId: PackageTierId;
  newName: string;
  records: RequirementRecord[];
}): NegotiationPackage[] {
  const trimmed = input.newName.trim();
  if (!trimmed) return input.packages;
  const recMap = new Map(input.records.map((r) => [r.id, r]));
  const labelOf = (ids: string[]) =>
    ids.map((id) => recMap.get(id)?.statement).filter((s): s is string => Boolean(s));

  return input.packages.map((pkg) => {
    if (pkg.id !== input.packageId) return pkg;
    return {
      ...pkg,
      name: trimmed,
      negotiationMessage: buildNegotiationMessage({
        name: trimmed,
        includedLabels: labelOf(pkg.includedIds),
        optionalLabels: labelOf(pkg.optionalIds),
        deferredLabels: labelOf(pkg.deferredIds),
        mandatoryWarnings: pkg.mandatoryDependencyWarnings,
        tradeoffs: pkg.tradeoffs,
      }),
    };
  });
}
