import { addManualRecord, editRecord, ensureUniqueRecordIds } from "./gate.ts";
import { buildDefaultProjectGraph, findAffectedDecisionIds, type DecisionGraph } from "./graph.ts";
import { buildProjectDependencyGraph, type ProjectDependencyGraph } from "./projectGraph.ts";
import { rankQuestions } from "./rank.ts";
import type {
  AcceptanceCondition,
  BlastRadiusImpactItem,
  BlastRadiusReport,
  Category,
  DecisionResolution,
  ProjectGraphEdge,
  ProjectGraphNode,
  RankedQuestion,
  RequirementRecord,
} from "./types.ts";

interface AdjacencyTarget {
  targetId: string;
  edge: ProjectGraphEdge;
  direction: "forward" | "reverse";
}

function buildImpactAdjacency(edges: ProjectGraphEdge[]): Map<string, AdjacencyTarget[]> {
  const adj = new Map<string, AdjacencyTarget[]>();
  const push = (from: string, item: AdjacencyTarget) => {
    const arr = adj.get(from) ?? [];
    arr.push(item);
    adj.set(from, arr);
  };

  for (const e of edges) {
    // Forward consequence propagation
    if (
      e.edgeType === "ENABLES" ||
      e.edgeType === "BLOCKS" ||
      e.edgeType === "TESTED_BY" ||
      e.edgeType === "REQUIRES_CLARIFICATION" ||
      e.edgeType === "REQUIRES_REVALIDATION" ||
      e.edgeType === "CONFLICTS_WITH" ||
      e.edgeType === "SUPERSEDES"
    ) {
      push(e.from, { targetId: e.to, edge: e, direction: "forward" });
    }
    // Reverse dependency propagation: if A changes, B which DEPENDS_ON A is impacted
    if (e.edgeType === "DEPENDS_ON") {
      push(e.to, { targetId: e.from, edge: e, direction: "reverse" });
    }
    // Also connect feature -> its payment/integration dependencies forward so adding/modifying feature surfaces linked integrations & questions
    if (e.edgeType === "DEPENDS_ON") {
      push(e.from, { targetId: e.to, edge: e, direction: "forward" });
    }
  }

  return adj;
}

function chooseActionRequired(
  node: ProjectGraphNode,
  edge: ProjectGraphEdge
): BlastRadiusImpactItem["actionRequired"] {
  if (edge.edgeType === "CONFLICTS_WITH") return "resolve_conflict";
  if (node.nodeType === "acceptance" || edge.edgeType === "TESTED_BY" || edge.edgeType === "REQUIRES_REVALIDATION") {
    return "revalidate_dod";
  }
  if (node.nodeType === "decision" || node.nodeType === "question") {
    return "reconfirm_decision";
  }
  return "review_required";
}

/**
 * Generates an exportable Markdown Change Intelligence Report from a BlastRadiusReport
 * using structural counts & dependency paths (zero fabricated monetary/hour estimates).
 */
export function generateChangeIntelligenceReport(
  report: BlastRadiusReport,
  previousScopeSummary?: string
): string {
  const lines: string[] = [
    "# Change Intelligence Report (Rework Blast Radius)",
    "",
    `**Trigger Node:** ${report.triggerLabel} (\`${report.triggerNodeId}\`)`,
    `**Proposed Change:** ${report.changeDescription}`,
  ];
  if (previousScopeSummary) {
    lines.push(`**Previous Scope Context:** ${previousScopeSummary}`);
  }
  if (report.cycleDetected) {
    lines.push("**Graph Notice:** Cycle detected during traversal — bounded cycle protection prevented infinite loops.");
  }
  if (report.truncated) {
    lines.push(
      `**Depth Truncation Notice:** Traversal stopped at depth ${report.maxDepthApplied}; ${report.truncatedNodeCount} deeper reachable node(s) were not expanded (${report.truncatedNodeIds.join(", ")}). Expand full depth to inspect cascading effects.`
    );
  }

  lines.push(
    "",
    "## Structural Impact Summary",
    `- Direct downstream items: ${report.directImpacts.length}`,
    `- Indirect downstream items: ${report.indirectImpacts.length}`,
    `- Affected deliverables: ${report.affectedDeliverables.length}`,
    `- Acceptance conditions requiring review: ${report.invalidatedAcceptanceIds.length}`,
    `- Decisions requiring confirmation/reopening: ${report.decisionsToReconfirm.length}`,
    `- Newly relevant clarification questions: ${report.newlyRelevantQuestionIds.length}`,
    `- Potential conflicts flagged: ${report.potentialConflicts.length}`,
    ""
  );

  if (report.directImpacts.length > 0) {
    lines.push("## Direct Impacts (Hop 1)");
    for (const item of report.directImpacts) {
      lines.push(
        `- **[${item.nodeType}] ${item.label}** (${item.actionRequired}) — Path: ${item.dependencyPath.join(" -> ")} — *${item.reason}*`
      );
    }
    lines.push("");
  }

  if (report.indirectImpacts.length > 0) {
    lines.push("## Indirect Impacts (Hop 2+)");
    for (const item of report.indirectImpacts) {
      lines.push(
        `- **[${item.nodeType}] ${item.label}** (hop ${item.hopDistance}, ${item.actionRequired}) — Path: ${item.dependencyPath.join(" -> ")} — *${item.reason}*`
      );
    }
    lines.push("");
  }

  lines.push("## Recommended Next Actions");
  if (report.decisionsToReconfirm.length > 0) {
    lines.push(`1. Confirm or clarify affected decisions: ${report.decisionsToReconfirm.join(", ")}.`);
  }
  if (report.invalidatedAcceptanceIds.length > 0) {
    lines.push(
      `2. Review and re-approve affected acceptance conditions: ${report.invalidatedAcceptanceIds.join(", ")}.`
    );
  }
  if (report.potentialConflicts.length > 0) {
    lines.push(`3. Resolve flagged conflicts before marking affected deliverables as build-ready.`);
  }
  if (
    report.decisionsToReconfirm.length === 0 &&
    report.invalidatedAcceptanceIds.length === 0 &&
    report.potentialConflicts.length === 0
  ) {
    lines.push("1. Review newly surfaced items with the client before moving them to Confirmed scope.");
  }

  return lines.join("\n");
}

/**
 * Computes cycle-safe BFS rework blast radius from a trigger node in the
 * unified ProjectDependencyGraph. Every impact item includes its exact
 * dependency path and provenance reason.
 */
export function computeBlastRadius(input: {
  triggerNodeId: string;
  changeDescription: string;
  graph: ProjectDependencyGraph;
  previousScopeSummary?: string;
  maxDepth?: number;
}): BlastRadiusReport {
  const maxDepth = input.maxDepth ?? 4;
  const triggerNode = input.graph.nodeMap.get(input.triggerNodeId);
  const triggerLabel = triggerNode?.label ?? input.triggerNodeId;

  const adj = buildImpactAdjacency(input.graph.edges);
  const visited = new Set<string>([input.triggerNodeId]);
  const queue: Array<{
    nodeId: string;
    hop: number;
    pathLabels: string[];
    reason: string;
    viaEdge?: ProjectGraphEdge;
  }> = [
    {
      nodeId: input.triggerNodeId,
      hop: 0,
      pathLabels: [triggerLabel],
      reason: "Origin of proposed scope change",
    },
  ];

  const items: BlastRadiusImpactItem[] = [];
  const potentialConflicts: string[] = [];
  const depthBoundaryFrontier: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.hop >= maxDepth) {
      for (const next of adj.get(current.nodeId) ?? []) {
        if (!visited.has(next.targetId) && input.graph.nodeMap.has(next.targetId)) {
          depthBoundaryFrontier.push(next.targetId);
        }
      }
      continue;
    }

    for (const next of adj.get(current.nodeId) ?? []) {
      const targetNode = input.graph.nodeMap.get(next.targetId);
      if (!targetNode) continue;

      if (next.edge.edgeType === "CONFLICTS_WITH") {
        const msg = `${current.pathLabels[current.pathLabels.length - 1]} conflicts with ${targetNode.label}`;
        if (!potentialConflicts.includes(msg)) potentialConflicts.push(msg);
      }

      if (visited.has(next.targetId)) continue;
      visited.add(next.targetId);

      const nextHop = current.hop + 1;
      const nextPath = [...current.pathLabels, targetNode.label];
      const provTag =
        next.edge.provenance === "source_supported"
          ? "[source-supported]"
          : next.edge.provenance === "user_defined"
          ? "[user-defined]"
          : "[rule-inferred]";

      items.push({
        nodeId: targetNode.id,
        label: targetNode.label,
        nodeType: targetNode.nodeType,
        hopDistance: nextHop,
        impactLevel: nextHop === 1 ? "direct" : "indirect",
        dependencyPath: nextPath,
        reason: `${provTag} ${next.edge.reason}`,
        actionRequired: chooseActionRequired(targetNode, next.edge),
      });

      queue.push({
        nodeId: targetNode.id,
        hop: nextHop,
        pathLabels: nextPath,
        reason: next.edge.reason,
        viaEdge: next.edge,
      });
    }
  }

  // Count all reachable deeper nodes beyond maxDepth without silently dropping them
  const deepReachableSet = new Set<string>();
  const deepQueue = [...depthBoundaryFrontier];
  while (deepQueue.length > 0) {
    const id = deepQueue.shift()!;
    if (visited.has(id) || deepReachableSet.has(id)) continue;
    deepReachableSet.add(id);
    for (const next of adj.get(id) ?? []) {
      if (!visited.has(next.targetId) && !deepReachableSet.has(next.targetId) && input.graph.nodeMap.has(next.targetId)) {
        deepQueue.push(next.targetId);
      }
    }
  }
  const truncatedNodeIds = Array.from(deepReachableSet);

  const directImpacts = items.filter((i) => i.impactLevel === "direct");
  const indirectImpacts = items.filter((i) => i.impactLevel === "indirect");
  const potentialImpacts = indirectImpacts.filter(
    (i) => i.hopDistance >= 2 && (i.actionRequired === "review_required" || i.actionRequired === "reconfirm_decision")
  );
  const impactedIds = new Set(items.map((i) => i.nodeId));
  impactedIds.add(input.triggerNodeId);
  const unaffectedCount = Math.max(0, input.graph.nodes.length - impactedIds.size);
  const affectedDeliverables = items.filter(
    (i) => i.nodeType === "deliverable" || i.nodeType === "feature" || i.nodeType === "integration"
  );
  const invalidatedAcceptanceIds = items
    .filter((i) => i.nodeType === "acceptance")
    .map((i) => i.nodeId);
  const decisionsToReconfirm = items
    .filter((i) => i.nodeType === "decision")
    .map((i) => i.nodeId);
  const newlyRelevantQuestionIds = items
    .filter((i) => i.nodeType === "question")
    .map((i) => i.nodeId);

  const partialReport: BlastRadiusReport = {
    triggerNodeId: input.triggerNodeId,
    triggerLabel,
    changeDescription: input.changeDescription,
    directImpacts,
    indirectImpacts,
    potentialImpacts,
    unaffectedCount,
    affectedDeliverables,
    invalidatedAcceptanceIds,
    decisionsToReconfirm,
    newlyRelevantQuestionIds,
    potentialConflicts,
    cycleDetected: input.graph.cycles.length > 0,
    truncated: truncatedNodeIds.length > 0,
    maxDepthApplied: maxDepth,
    truncatedNodeIds,
    truncatedNodeCount: truncatedNodeIds.length,
    reportMarkdown: "",
  };

  partialReport.reportMarkdown = generateChangeIntelligenceReport(
    partialReport,
    input.previousScopeSummary
  );

  return partialReport;
}

export interface ScopeChangeProposal {
  mode: "add_feature" | "edit_requirement" | "exclude_requirement";
  targetRecordId?: string;
  proposedStatement: string;
  proposedCategory: Category;
}

export interface ScopeSimulationResult {
  report: BlastRadiusReport;
  simulatedGraph: ProjectDependencyGraph;
  simulatedRecords: RequirementRecord[];
  simulatedDecisionGraph: DecisionGraph;
  simulatedQuestions: RankedQuestion[];
  reopenedDecisionIds: string[];
  alreadyApplied: boolean;
}

function buildUpdatedStateFromProposal(
  proposal: ScopeChangeProposal,
  input: {
    originalText: string;
    records: RequirementRecord[];
    resolutions: Record<string, DecisionResolution>;
    acceptanceConditions: AcceptanceCondition[];
    userEdges?: ProjectGraphEdge[];
  }
): {
  triggerId: string;
  previousSummary: string;
  nextRecords: RequirementRecord[];
  nextResolutions: Record<string, DecisionResolution>;
  reopenedDecisionIds: string[];
  alreadyApplied: boolean;
} {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  let triggerId = proposal.targetRecordId ?? `sim_${proposal.proposedCategory}`;
  let previousSummary = "New scope addition";
  let nextRecords = input.records.map((r) => ({ ...r }));
  let alreadyApplied = false;

  if (proposal.mode === "add_feature") {
    const existingSame = nextRecords.find(
      (r) =>
        norm(r.statement) === norm(proposal.proposedStatement) &&
        r.category === proposal.proposedCategory
    );
    if (existingSame) {
      triggerId = existingSame.id;
      alreadyApplied = true;
    } else {
      triggerId = `prop_${proposal.proposedCategory}_${Math.abs(
        Array.from(norm(proposal.proposedStatement)).reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7)
      )
        .toString(36)
        .slice(0, 6)}`;
      const manual = addManualRecord({
        id: triggerId,
        category: proposal.proposedCategory,
        statement: proposal.proposedStatement.trim(),
        polarity: "required",
        dependencies: proposal.targetRecordId ? [proposal.targetRecordId] : [],
      });
      nextRecords = ensureUniqueRecordIds([...nextRecords, manual]);
    }
  } else if (proposal.targetRecordId) {
    const idx = nextRecords.findIndex((r) => r.id === proposal.targetRecordId);
    if (idx !== -1) {
      const target = nextRecords[idx];
      previousSummary = target.statement;
      if (proposal.mode === "exclude_requirement") {
        if (target.polarity === "excluded" && target.user_edited) {
          alreadyApplied = true;
        } else {
          nextRecords[idx] = editRecord(target, { polarity: "excluded" });
        }
      } else {
        if (norm(target.statement) === norm(proposal.proposedStatement) && target.category === proposal.proposedCategory) {
          alreadyApplied = true;
        } else {
          nextRecords[idx] = editRecord(target, {
            statement: proposal.proposedStatement.trim(),
            category: proposal.proposedCategory,
          });
        }
      }
      triggerId = target.id;
    }
  }

  const probeGraph = buildDefaultProjectGraph(nextRecords, `${input.originalText}\n${proposal.proposedStatement}`, {
    resolutions: input.resolutions,
  });
  const changedRec = nextRecords.find((r) => r.id === triggerId);
  const reopenedDecisionIds = changedRec
    ? findAffectedDecisionIds(changedRec, Array.from(probeGraph.nodes.values()))
    : [];

  const nextResolutions = { ...input.resolutions };
  for (const dId of reopenedDecisionIds) {
    delete nextResolutions[dId];
  }

  return {
    triggerId,
    previousSummary,
    nextRecords,
    nextResolutions,
    reopenedDecisionIds,
    alreadyApplied,
  };
}

/**
 * Pure non-mutating simulator: previews rework blast radius for a proposed change
 * without modifying the caller's live project state.
 */
export function simulateScopeChange(
  proposal: ScopeChangeProposal,
  input: {
    originalText: string;
    records: RequirementRecord[];
    resolutions: Record<string, DecisionResolution>;
    acceptanceConditions: AcceptanceCondition[];
    userEdges?: ProjectGraphEdge[];
    maxDepth?: number;
  }
): ScopeSimulationResult {
  const built = buildUpdatedStateFromProposal(proposal, input);
  const combinedText = `${input.originalText}\n${proposal.proposedStatement}`;

  const simDecisionGraph = buildDefaultProjectGraph(built.nextRecords, combinedText, {
    resolutions: built.nextResolutions,
  });
  const rankOut = rankQuestions(simDecisionGraph);
  const allQuestions = [...rankOut.active, ...rankOut.suppressed];

  const simulatedGraph = buildProjectDependencyGraph({
    originalText: combinedText,
    records: built.nextRecords,
    decisionGraph: simDecisionGraph,
    rankedQuestions: allQuestions,
    acceptanceConditions: input.acceptanceConditions,
    userEdges: input.userEdges,
  });

  const report = computeBlastRadius({
    triggerNodeId: built.triggerId,
    changeDescription: proposal.proposedStatement,
    graph: simulatedGraph,
    previousScopeSummary: built.previousSummary,
    maxDepth: input.maxDepth,
  });

  return {
    report,
    simulatedGraph,
    simulatedRecords: built.nextRecords,
    simulatedDecisionGraph: simDecisionGraph,
    simulatedQuestions: allQuestions,
    reopenedDecisionIds: built.reopenedDecisionIds,
    alreadyApplied: built.alreadyApplied,
  };
}

/**
 * Applies a proposed change to live project state idempotently:
 * - Applying the same proposal twice will NOT duplicate records or dependencies.
 * - Flags affected Acceptance Conditions as `needsReview: true`.
 * - Reopens affected resolved decisions instead of deleting historical messages.
 */
export function applyScopeChange(
  proposal: ScopeChangeProposal,
  input: {
    originalText: string;
    records: RequirementRecord[];
    resolutions: Record<string, DecisionResolution>;
    acceptanceConditions: AcceptanceCondition[];
    userEdges?: ProjectGraphEdge[];
  }
): {
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  acceptanceConditions: AcceptanceCondition[];
  report: BlastRadiusReport;
  alreadyApplied: boolean;
} {
  const sim = simulateScopeChange(proposal, input);
  if (sim.alreadyApplied) {
    return {
      records: input.records,
      resolutions: input.resolutions,
      acceptanceConditions: input.acceptanceConditions,
      report: sim.report,
      alreadyApplied: true,
    };
  }

  const built = buildUpdatedStateFromProposal(proposal, input);
  const affectedAcIds = new Set(sim.report.invalidatedAcceptanceIds);
  const nextAcceptance = input.acceptanceConditions.map((ac) =>
    affectedAcIds.has(ac.id) || ac.requirementId === built.triggerId
      ? { ...ac, needsReview: true }
      : ac
  );

  return {
    records: built.nextRecords,
    resolutions: built.nextResolutions,
    acceptanceConditions: nextAcceptance,
    report: sim.report,
    alreadyApplied: false,
  };
}
