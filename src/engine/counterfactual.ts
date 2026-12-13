import type { DecisionGraph } from "./graph.ts";
import type {
  CounterfactualBranch,
  CounterfactualQuestionAnalysis,
  DecisionNode,
  RankedQuestion,
  RankerOutput,
} from "./types.ts";

const CONSERVATIVE_PRIOR_4 = [0.35, 0.35, 0.15, 0.15] as const;

const WEIGHT_BASIS =
  "Conservative uniform heuristic prior across answer branches — NOT empirical probability";

const UNCERTAIN_OPTION_RX =
  /(?:^|\b)(not\s+sure|not\s+decided|unsure|tbd|to\s+be\s+decided|other|custom\s+approach|skip|later)(?:\b|$)/i;

const MANUAL_OR_EXCLUDED_HANDOFF_RX =
  /\b(whatsapp|email\s+form|enquiry|inquiry|manual|static|1-page|single\s+page|guest\s+only|cash\s+on\s+delivery|offline|not\s+needed|no\s+login|none|csv|public\s+tracking\s+lookup|read-only|fee-free)\b/i;

const AUTOMATED_COMPLEX_OPTION_RX =
  /\b(full|cart|online\s+checkout|upi|card\s+gateway|payment\s+gateway|stripe|razorpay|live\s+slot|locking|customer\s+login|accounts?|saved\s+history|custom\s+interactive|multi[-\s]*role|real[-\s]*time|automated|check-in|sso|oauth|sync)\b/i;

interface AnswerRuleEvaluation {
  resolvesTarget: boolean;
  deactivatedDecisions: string[];
  activatedDecisions: string[];
  followUpQuestionPrompts: string[];
}

function doesOptionPruneChild(optionText: string, child: DecisionNode): boolean {
  const opt = optionText.toLowerCase();
  const childText = `${child.label} ${child.category}`.toLowerCase();

  // Payment/checkout child decisions are pruned only when the chosen answer
  // selects offline/WhatsApp/enquiry/COD/static/not-needed handling
  const isPaymentChild =
    child.category === "payments" || /\b(payment|checkout|gateway|refund|billing)\b/.test(childText);
  if (
    isPaymentChild &&
    /\b(whatsapp|enquiry|inquiry|manual|static|offline|cash\s+on\s+delivery|not\s+needed|no\s+payment|1-page)\b/.test(
      opt
    )
  ) {
    return true;
  }

  // Auth / login child decisions are pruned only when guest/no-login/static is selected
  const isAuthChild = /\b(login|account|auth|role|session|history)\b/.test(childText);
  if (
    isAuthChild &&
    /\b(guest\s+only|no\s+login|no\s+account|whatsapp|enquiry|inquiry|static|1-page)\b/.test(opt)
  ) {
    return true;
  }

  // Slot / live calendar child decisions are pruned only by static/manual enquiry answers
  const isLiveSlotChild = /\b(slot|calendar|availability|scheduling|sync)\b/.test(childText);
  if (
    isLiveSlotChild &&
    /\b(manual|enquiry|inquiry|request\s+form|static|whatsapp)\b/.test(opt)
  ) {
    return true;
  }

  return false;
}

function doesOptionActivateChild(optionText: string, child: DecisionNode): boolean {
  const opt = optionText.toLowerCase();
  const childText = `${child.label} ${child.category}`.toLowerCase();

  if (!AUTOMATED_COMPLEX_OPTION_RX.test(opt)) return false;

  if (
    /\b(checkout|cart|payment|gateway|upi|card|billing)\b/.test(opt) &&
    (child.category === "payments" || /\b(payment|checkout|gateway|refund|tax)\b/.test(childText))
  ) {
    return true;
  }
  if (
    /\b(login|account|history|role|interactive|custom|portal)\b/.test(opt) &&
    /\b(login|account|auth|role|portal|dashboard)\b/.test(childText)
  ) {
    return true;
  }
  if (
    /\b(slot|calendar|booking|locking|sync|real[-\s]*time)\b/.test(opt) &&
    /\b(slot|calendar|booking|reminder|payment)\b/.test(childText)
  ) {
    return true;
  }
  if (/\b(full\s+interactive|full\s+cart|custom\s+interactive|workflow)\b/.test(opt)) {
    return true;
  }
  return false;
}

function evaluateOptionConsequences(
  optionText: string,
  childNodes: DecisionNode[],
  graph: DecisionGraph
): AnswerRuleEvaluation {
  if (UNCERTAIN_OPTION_RX.test(optionText)) {
    const isOther = /\bother\b/i.test(optionText);
    return {
      resolvesTarget: false,
      deactivatedDecisions: [],
      activatedDecisions: [],
      followUpQuestionPrompts: [
        isOther
          ? "Capture specific custom boundaries in writing — decision remains unresolved until specified."
          : "Keep branch open and share an A/B comparison preview with the client.",
      ],
    };
  }

  const deactivatedDecisions: string[] = [];
  const activatedDecisions: string[] = [];

  for (const child of childNodes) {
    if (doesOptionPruneChild(optionText, child)) {
      deactivatedDecisions.push(child.id);
    } else if (
      doesOptionActivateChild(optionText, child) ||
      (!MANUAL_OR_EXCLUDED_HANDOFF_RX.test(optionText) &&
        AUTOMATED_COMPLEX_OPTION_RX.test(optionText))
    ) {
      activatedDecisions.push(child.id);
    }
  }

  const activatedChildQs = graph.questions.filter((q) =>
    activatedDecisions.some((cid) => (q.relevance[cid] ?? 0) >= 0.5)
  );

  return {
    resolvesTarget: true,
    deactivatedDecisions,
    activatedDecisions,
    followUpQuestionPrompts: activatedChildQs.map((q) => q.prompt),
  };
}

function buildBranchCandidates(question: RankedQuestion): Array<{
  key: CounterfactualBranch["optionKey"];
  label: string;
}> {
  const rawOpts = question.options.slice(0, 4);
  const concreteOpts = rawOpts.filter((o) => !UNCERTAIN_OPTION_RX.test(o));

  const out: Array<{ key: CounterfactualBranch["optionKey"]; label: string }> = [];
  if (concreteOpts[0]) out.push({ key: "A", label: concreteOpts[0] });
  if (concreteOpts[1]) out.push({ key: "B", label: concreteOpts[1] });
  if (out.length === 0) {
    out.push({ key: "A", label: "(A) Confirm explicit scope option 1" });
    out.push({ key: "B", label: "(B) Confirm explicit scope option 2" });
  } else if (out.length === 1) {
    out.push({ key: "B", label: "(B) Alternative explicit client specification" });
  }

  const existingUnsure = rawOpts.find((o) => /\bnot\s+sure|not\s+decided|unsure\b/i.test(o));
  const existingOther = rawOpts.find((o) => /\bother\b/i.test(o));
  out.push({
    key: "Not decided",
    label: existingUnsure ?? "Not decided yet — keep branch unresolved",
  });
  out.push({
    key: "Other",
    label: existingOther ?? "Other custom client constraint (unconfirmed until detailed)",
  });

  return out;
}

/**
 * Generates semantic, answer-specific counterfactual branches without assuming Option A
 * is lightweight or Option B is complex. `Other` and `Not decided` NEVER imply resolution.
 */
export function simulateQuestionBranches(
  question: RankedQuestion,
  graph: DecisionGraph,
  resolvedIds: Set<string>,
  remainingImportance?: Map<string, number>,
  coveredDownstream?: Set<string>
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

  // Bounded depth-2 child decision discovery from DAG edges
  const childNodes: DecisionNode[] = [];
  const seenChild = new Set<string>();
  const addChild = (cid: string) => {
    if (seenChild.has(cid)) return;
    const node = graph.nodes.get(cid);
    if (!node || node.resolved || resolvedIds.has(cid)) return;
    seenChild.add(cid);
    childNodes.push(node);
  };
  for (const dId of targets) {
    for (const cid of graph.childrenByParent.get(dId) ?? []) {
      addChild(cid);
      for (const gcid of graph.childrenByParent.get(cid) ?? []) {
        addChild(gcid);
      }
    }
  }

  const branchSpecs = buildBranchCandidates(question);
  const weightSum = branchSpecs.reduce((_, __, i) => _ + CONSERVATIVE_PRIOR_4[i], 0);

  return branchSpecs.map((spec, idx) => {
    const evalRes = evaluateOptionConsequences(spec.label, childNodes, graph);
    const weight = Number((CONSERVATIVE_PRIOR_4[idx] / (weightSum || 1)).toFixed(4));

    // Remaining unresolved count: ONLY concrete answers resolve target / prune deactivated scope.
    // "Other" and "Not decided" NEVER reduce remainingUnresolvedCount.
    const resolvedDelta = evalRes.resolvesTarget ? targets.length : 0;
    const prunedDelta = evalRes.resolvesTarget ? evalRes.deactivatedDecisions.length : 0;
    const remainingUnresolvedCount = Math.max(0, unresolvedTotal - resolvedDelta - prunedDelta);

    // Discount children already covered by earlier selected questions to prevent double-counting
    const marginWeight = (cid: string, baseFactor: number) => {
      const rem = remainingImportance?.get(cid) ?? graph.nodes.get(cid)?.importance ?? 1;
      const dupDiscount = coveredDownstream?.has(cid) ? 0.15 : 1.0;
      return rem * baseFactor * dupDiscount;
    };

    const downstreamReductionValue = evalRes.resolvesTarget
      ? Number(
          (
            resolvedDelta * 1.4 +
            evalRes.deactivatedDecisions.reduce((s, cid) => s + marginWeight(cid, 0.55), 0) +
            evalRes.activatedDecisions.reduce((s, cid) => s + marginWeight(cid, 0.35), 0)
          ).toFixed(2)
        )
      : 0;

    return {
      id: `${question.id}_branch_${spec.key.replace(/\s+/g, "_")}`,
      optionKey: spec.key,
      label: spec.label,
      resolvesTarget: evalRes.resolvesTarget,
      weight,
      weightBasis: WEIGHT_BASIS,
      activatedDecisions: evalRes.activatedDecisions,
      deactivatedDecisions: evalRes.deactivatedDecisions,
      followUpQuestionPrompts: evalRes.followUpQuestionPrompts,
      remainingUnresolvedCount,
      downstreamReductionValue,
    };
  });
}

function evaluateCandidateCounterfactual(
  question: RankedQuestion,
  graph: DecisionGraph,
  resolvedIds: Set<string>,
  remainingImportance: Map<string, number>,
  coveredDownstream: Set<string>,
  coveredDeactivations: Set<string>
): CounterfactualQuestionAnalysis {
  const branches = simulateQuestionBranches(
    question,
    graph,
    resolvedIds,
    remainingImportance,
    coveredDownstream
  );

  // Iterative marginal immediate value over remaining uncovered decision importance
  let immediateValue = 0;
  for (const c of question.contributions) {
    if (resolvedIds.has(c.decisionId) || graph.nodes.get(c.decisionId)?.resolved) continue;
    const rem = remainingImportance.get(c.decisionId) ?? c.importance;
    immediateValue += rem * c.relevance;
  }
  immediateValue = Number(immediateValue.toFixed(4));

  const expectedDownstreamValue = Number(
    branches
      .reduce(
        (acc, b) => acc + (b.resolvesTarget ? b.weight * (b.downstreamReductionValue * 0.45) : 0),
        0
      )
      .toFixed(4)
  );

  const redundancyReduction = Number(
    branches
      .reduce((acc, b) => {
        if (!b.resolvesTarget) return acc;
        const freshPruned = b.deactivatedDecisions.filter((id) => !coveredDeactivations.has(id)).length;
        return acc + b.weight * (freshPruned * 1.35);
      }, 0)
      .toFixed(4)
  );

  const counterfactualUtility = Number(
    ((immediateValue + expectedDownstreamValue + redundancyReduction) / question.effort).toFixed(4)
  );

  const maxDeactivated = Math.max(0, ...branches.map((b) => b.deactivatedDecisions.length));
  const maxActivated = Math.max(0, ...branches.map((b) => b.activatedDecisions.length));
  const branchNote =
    maxDeactivated > 0 && maxActivated > 0
      ? `Answer-conditional: simplifies up to ${maxDeactivated} downstream node(s) or activates ${maxActivated}.`
      : maxDeactivated > 0
      ? `Answer-conditional: can deactivate ${maxDeactivated} downstream node(s).`
      : maxActivated > 0
      ? `Answer-conditional: unlocks up to ${maxActivated} downstream decision(s).`
      : "Standalone direct decision impact; Other/Not decided keep decision unresolved.";

  return {
    questionId: question.id,
    prompt: question.prompt,
    immediateValue,
    expectedDownstreamValue,
    redundancyReduction,
    effort: question.effort,
    counterfactualUtility,
    branches,
    explanation: `(${immediateValue.toFixed(2)} marginal + ${expectedDownstreamValue.toFixed(2)} lookahead + ${redundancyReduction.toFixed(2)} pruning) / ${question.effort} effort = ${counterfactualUtility.toFixed(2)}. ${branchNote}`,
  };
}

/**
 * Iterative Greedy Marginal-Coverage + Counterfactual Clarification Optimiser:
 * After picking each top question, discounts covered decision importance AND
 * covered downstream nodes so subsequent picks avoid redundant overlap and double-counting.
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
  const pool = [...input.ranker.active];
  const remainingImportance = new Map<string, number>();

  for (const node of input.graph.nodes.values()) {
    const resolved = node.resolved || input.resolvedIds.has(node.id);
    remainingImportance.set(node.id, resolved ? 0 : node.importance);
  }

  const coveredDownstream = new Set<string>();
  const coveredDeactivations = new Set<string>();
  const selectedIds = new Set<string>();
  const analyses: CounterfactualQuestionAnalysis[] = [];

  while (selectedIds.size < pool.length) {
    let bestQ: RankedQuestion | null = null;
    let bestAnalysis: CounterfactualQuestionAnalysis | null = null;

    for (const q of pool) {
      if (selectedIds.has(q.id)) continue;
      const cand = evaluateCandidateCounterfactual(
        q,
        input.graph,
        input.resolvedIds,
        remainingImportance,
        coveredDownstream,
        coveredDeactivations
      );
      if (
        !bestAnalysis ||
        cand.counterfactualUtility > bestAnalysis.counterfactualUtility + 1e-9 ||
        (Math.abs(cand.counterfactualUtility - bestAnalysis.counterfactualUtility) <= 1e-9 &&
          cand.questionId.localeCompare(bestAnalysis.questionId) < 0)
      ) {
        bestAnalysis = cand;
        bestQ = q;
      }
    }

    if (!bestQ || !bestAnalysis) break;
    selectedIds.add(bestQ.id);
    analyses.push(bestAnalysis);

    // Discount covered decision importance & child lookahead targets for next iteration
    for (const c of bestQ.contributions) {
      if (c.relevance <= 0) continue;
      const cur = remainingImportance.get(c.decisionId) ?? 0;
      remainingImportance.set(c.decisionId, cur * Math.max(0.05, 1 - 0.85 * c.relevance));
      coveredDownstream.add(c.decisionId);
    }
    for (const b of bestAnalysis.branches) {
      if (!b.resolvesTarget) continue;
      for (const act of b.activatedDecisions) coveredDownstream.add(act);
      for (const deact of b.deactivatedDecisions) {
        coveredDeactivations.add(deact);
        coveredDownstream.add(deact);
      }
    }
  }

  const recommended = analyses.slice(0, safeBudget);
  const deferred = analyses.slice(safeBudget);
  const totalExpectedUncertaintyReduced = Number(
    recommended
      .reduce((acc, a) => acc + a.expectedDownstreamValue + a.redundancyReduction, 0)
      .toFixed(2)
  );

  return {
    analyses,
    recommendedIds: recommended.map((a) => a.questionId),
    deferredIds: deferred.map((a) => a.questionId),
    totalExpectedUncertaintyReduced,
  };
}
