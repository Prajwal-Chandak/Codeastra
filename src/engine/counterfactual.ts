import type { DecisionGraph } from "./graph.ts";
import type {
  CounterfactualBranch,
  CounterfactualQuestionAnalysis,
  RankedQuestion,
  RankerOutput,
} from "./types.ts";

const CONSERVATIVE_PRIOR = {
  A: 0.35,
  B: 0.35,
  "Not decided": 0.15,
  Other: 0.15,
} as const;

const WEIGHT_BASIS =
  "Conservative heuristic prior (0.35 / 0.35 / 0.15 / 0.15 — NOT measured probability)";

const MAX_BRANCHES_PER_QUESTION = 4;

/**
 * Generates hypothetical, strictly non-confirmed answer branches for a ranked question
 * and measures downstream activated/deactivated decisions within bounded lookahead depth.
 */
export function simulateQuestionBranches(
  question: RankedQuestion,
  graph: DecisionGraph,
  resolvedIds: Set<string>
): CounterfactualBranch[] {
  const primaryDecisions = question.contributions
    .filter((c) => c.relevance >= 0.8)
    .map((c) => c.decisionId);
  const targets =
    primaryDecisions.length > 0
      ? primaryDecisions
      : question.contributions.map((c) => c.decisionId).slice(0, 1);

  const unresolvedTotal = Array.from(graph.nodes.values()).filter(
    (n) => !n.resolved && !resolvedIds.has(n.id)
  ).length;

  // Gather direct child decisions (depth 1) + grandchildren (depth 2, bounded)
  const childIds = new Set<string>();
  for (const dId of targets) {
    for (const cid of graph.childrenByParent.get(dId) ?? []) {
      if (!resolvedIds.has(cid) && !graph.nodes.get(cid)?.resolved) {
        childIds.add(cid);
        for (const gcid of graph.childrenByParent.get(cid) ?? []) {
          if (!resolvedIds.has(gcid) && !graph.nodes.get(gcid)?.resolved) {
            childIds.add(gcid);
          }
        }
      }
    }
  }

  const childrenArr = Array.from(childIds);
  const childQuestions = graph.questions.filter((q) =>
    childrenArr.some((cid) => (q.relevance[cid] ?? 0) >= 0.5)
  );

  const optA = question.options[0] ?? "(A) Lightweight / minimal scope";
  const optB = question.options[1] ?? "(B) Full interactive / integrated scope";

  // Option A often simplifies or avoids downstream complexity (e.g., WhatsApp handoff skips gateway/auth setup)
  const aDeactivates = childrenArr.filter(
    (cid) =>
      cid === "D2_PAYMENTS" ||
      cid === "D3_AUTH" ||
      question.targetCategory === "features"
  );
  const aActivated = childrenArr.filter((cid) => !aDeactivates.includes(cid));
  const aWeightSum = aActivated.reduce(
    (sum, cid) => sum + (graph.nodes.get(cid)?.importance ?? 0) * 0.4,
    0
  );
  const aFollowUps = childQuestions
    .filter((q) => aActivated.some((cid) => (q.relevance[cid] ?? 0) >= 0.5))
    .map((q) => q.prompt);

  // Option B typically unlocks child configuration decisions (gateway, roles, SLAs)
  const bActivated = childrenArr;
  const bWeightSum = bActivated.reduce(
    (sum, cid) => sum + (graph.nodes.get(cid)?.importance ?? 0) * 0.6,
    0
  );
  const bFollowUps =
    childQuestions.length > 0
      ? childQuestions.map((q) => q.prompt)
      : ["Confirm integration ownership & acceptance criteria for full workflow."];

  const resolvedIfPicked = targets.length;
  const branches: CounterfactualBranch[] = [
    {
      id: `${question.id}_branch_A`,
      optionKey: "A",
      label: optA,
      weight: CONSERVATIVE_PRIOR.A,
      weightBasis: WEIGHT_BASIS,
      activatedDecisions: aActivated,
      deactivatedDecisions: aDeactivates,
      followUpQuestionPrompts: aFollowUps,
      remainingUnresolvedCount: Math.max(
        0,
        unresolvedTotal - resolvedIfPicked - aDeactivates.length
      ),
      downstreamReductionValue: Number((resolvedIfPicked * 1.5 + aDeactivates.length * 2.2 + aWeightSum).toFixed(2)),
    },
    {
      id: `${question.id}_branch_B`,
      optionKey: "B",
      label: optB,
      weight: CONSERVATIVE_PRIOR.B,
      weightBasis: WEIGHT_BASIS,
      activatedDecisions: bActivated,
      deactivatedDecisions: [],
      followUpQuestionPrompts: bFollowUps,
      remainingUnresolvedCount: Math.max(0, unresolvedTotal - resolvedIfPicked),
      downstreamReductionValue: Number((resolvedIfPicked * 1.5 + bWeightSum).toFixed(2)),
    },
    {
      id: `${question.id}_branch_unsure`,
      optionKey: "Not decided",
      label: "Client is not sure yet — keep branch open",
      weight: CONSERVATIVE_PRIOR["Not decided"],
      weightBasis: WEIGHT_BASIS,
      activatedDecisions: [],
      deactivatedDecisions: [],
      followUpQuestionPrompts: [
        `Send Option A vs B comparison preview for "${question.prompt.slice(0, 60)}"`,
      ],
      remainingUnresolvedCount: unresolvedTotal,
      downstreamReductionValue: 0,
    },
    {
      id: `${question.id}_branch_other`,
      optionKey: "Other",
      label: "Client specifies custom approach (Other)",
      weight: CONSERVATIVE_PRIOR.Other,
      weightBasis: WEIGHT_BASIS,
      activatedDecisions: [],
      deactivatedDecisions: [],
      followUpQuestionPrompts: [
        "Request written boundary rules so custom workflow stays verifiable.",
      ],
      remainingUnresolvedCount: Math.max(0, unresolvedTotal - resolvedIfPicked),
      downstreamReductionValue: 1.0,
    },
  ];

  return branches.slice(0, MAX_BRANCHES_PER_QUESTION);
}

/**
 * Evaluates all active questions with branch-aware counterfactual utility:
 *   CounterfactualUtility(q) = (immediateValue + expectedDownstreamValue + redundancyReduction) / effort
 *
 * Simulated branches NEVER mutate `resolvedIds` or confirmed requirements.
 */
export function optimizeClarificationsCounterfactual(input: {
  graph: DecisionGraph;
  ranker: RankerOutput;
  budget: number;
  resolvedIds: Set<string>;
}): {
  analyses: CounterfactualQuestionAnalysis[];
  recommendedIds: string[];
  deferredIds: string[];
  totalExpectedUncertaintyReduced: number;
} {
  const safeBudget = Math.max(1, Math.min(20, Math.floor(input.budget)));
  const analyses: CounterfactualQuestionAnalysis[] = input.ranker.active.map((q) => {
    const branches = simulateQuestionBranches(q, input.graph, input.resolvedIds);
    const immediateValue = Number((q.score * q.effort).toFixed(4));
    const expectedDownstreamValue = Number(
      branches
        .reduce((acc, b) => acc + b.weight * (b.downstreamReductionValue * 0.45), 0)
        .toFixed(4)
    );
    const redundancyReduction = Number(
      branches
        .reduce((acc, b) => acc + b.weight * (b.deactivatedDecisions.length * 1.4), 0)
        .toFixed(4)
    );
    const counterfactualUtility = Number(
      ((immediateValue + expectedDownstreamValue + redundancyReduction) / q.effort).toFixed(4)
    );

    const maxDeactivated = Math.max(...branches.map((b) => b.deactivatedDecisions.length));
    const maxActivated = Math.max(...branches.map((b) => b.activatedDecisions.length));
    const branchNote =
      maxDeactivated > 0 && maxActivated > 0
        ? `Option A prunes ${maxDeactivated} downstream decision(s); Option B unlocks ${maxActivated}.`
        : maxActivated > 0
        ? `Resolving unlocks ${maxActivated} downstream dependent decision(s).`
        : "Direct standalone decision reduction.";

    return {
      questionId: q.id,
      prompt: q.prompt,
      immediateValue,
      expectedDownstreamValue,
      redundancyReduction,
      effort: q.effort,
      counterfactualUtility,
      branches,
      explanation: `(${immediateValue.toFixed(2)} immediate + ${expectedDownstreamValue.toFixed(2)} lookahead + ${redundancyReduction.toFixed(2)} pruning) / ${q.effort} effort = ${counterfactualUtility.toFixed(2)}. ${branchNote}`,
    };
  });

  // Sort deterministically by counterfactualUtility descending, tie-break by id
  analyses.sort(
    (a, b) => b.counterfactualUtility - a.counterfactualUtility || a.questionId.localeCompare(b.questionId)
  );

  const recommended = analyses.slice(0, safeBudget);
  const deferred = analyses.slice(safeBudget);
  const totalExpectedUncertaintyReduced = Number(
    recommended.reduce((acc, a) => acc + a.expectedDownstreamValue + a.redundancyReduction, 0).toFixed(2)
  );

  return {
    analyses,
    recommendedIds: recommended.map((a) => a.questionId),
    deferredIds: deferred.map((a) => a.questionId),
    totalExpectedUncertaintyReduced,
  };
}
