import { optimizeClarificationsCounterfactual } from "./counterfactual.ts";
import type { DecisionGraph } from "./graph.ts";
import type { AssumptionAuctionResult, DecisionNode, RankedQuestion, RankerOutput } from "./types.ts";

/**
 * Assumption Auction: selects the highest marginal-gain + counterfactual lookahead batch of at most
 * `budget` clarification questions without making any AI call or falsely marking decisions resolved.
 * Critical unresolved decisions outside the selected batch remain explicitly surfaced.
 */
export function runAssumptionAuction(
  ranker: RankerOutput,
  graph: DecisionGraph,
  budget: number,
  resolvedIds: Set<string>,
  options?: { strategy?: "counterfactual" | "greedy" }
): AssumptionAuctionResult {
  const safeBudget = Math.max(1, Math.min(20, Math.floor(budget)));
  const cf = optimizeClarificationsCounterfactual({
    graph,
    ranker,
    budget: safeBudget,
    resolvedIds,
  });

  let activePool: RankedQuestion[];
  if (options?.strategy === "greedy") {
    activePool = ranker.active;
  } else {
    const qMap = new Map(ranker.active.map((q) => [q.id, q]));
    activePool = cf.analyses
      .map((a) => qMap.get(a.questionId))
      .filter((q): q is RankedQuestion => Boolean(q));
  }
  const selectedQuestions = activePool.slice(0, safeBudget);
  const deferredQuestions = [...activePool.slice(safeBudget), ...ranker.suppressed];

  const allNodes = Array.from(graph.nodes.values());
  const isResolved = (id: string) => resolvedIds.has(id) || Boolean(graph.nodes.get(id)?.resolved);
  const unresolvedNodes = allNodes.filter((n) => !isResolved(n.id));

  // Track max coverage weight achieved on each unresolved decision by the selected batch
  const maxRelByDecision = new Map<string, number>();
  for (const q of selectedQuestions) {
    for (const c of q.contributions) {
      if (isResolved(c.decisionId) || c.relevance <= 0) continue;
      const prev = maxRelByDecision.get(c.decisionId) ?? 0;
      if (c.relevance > prev) {
        maxRelByDecision.set(c.decisionId, Math.min(1, c.relevance));
      }
    }
  }

  let totalUnresolvedWeight = 0;
  let coveredWeight = 0;
  for (const node of unresolvedNodes) {
    totalUnresolvedWeight += node.importance;
    const cov = maxRelByDecision.get(node.id) ?? 0;
    coveredWeight += node.importance * cov;
  }

  const weightedUncertaintyCoveragePct =
    totalUnresolvedWeight > 0 ? Math.round((coveredWeight / totalUnresolvedWeight) * 100) : 100;

  const coveredDecisionIds = Array.from(maxRelByDecision.keys());

  // Critical unresolved decisions NOT strongly covered (>= 0.8 relevance) by selected batch
  const uncoveredCriticalDecisions: DecisionNode[] = unresolvedNodes.filter((node) => {
    const isCritical = node.importance >= 4 || (graph.childrenByParent.get(node.id)?.length ?? 0) > 0;
    if (!isCritical) return false;
    const cov = maxRelByDecision.get(node.id) ?? 0;
    return cov < 0.8;
  });

  const estimatedEffortPoints = Number(
    selectedQuestions.reduce((acc, q) => acc + q.effort, 0).toFixed(2)
  );

  const batchLines = [
    `Hi! To keep your review quick, here are our top ${selectedQuestions.length} priority clarification question(s):`,
    "",
    ...selectedQuestions.map((q, idx) => {
      const opts = q.options.length > 0 ? `\n   ${q.options.join("  |  ")}` : "";
      return `${idx + 1}. [${q.tier}] ${q.prompt}${opts}`;
    }),
  ];

  return {
    budget: safeBudget,
    maxEligibleCount: activePool.length,
    selectedQuestions,
    deferredQuestions,
    coveredDecisionIds,
    uncoveredCriticalDecisions,
    selectedButUnresolvedCount: coveredDecisionIds.length,
    weightedUncertaintyCoveragePct,
    estimatedEffortPoints,
    copyBatchText: selectedQuestions.length > 0 ? batchLines.join("\n") : "No open clarification questions.",
    counterfactualAnalyses: cf.analyses,
    totalExpectedUncertaintyReduced: cf.totalExpectedUncertaintyReduced,
  };
}
