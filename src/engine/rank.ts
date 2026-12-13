import { type DecisionGraph } from "./graph.ts";
import type {
  DecisionTier,
  QuestionTemplate,
  RankContribution,
  RankedQuestion,
  RankerOutput,
} from "./types.ts";

function normalizePromptKey(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getCoverageSignature(
  relevance: Record<string, number>,
  unresolvedIds: Set<string>
): string {
  return Object.entries(relevance)
    .filter(([dId, rel]) => unresolvedIds.has(dId) && rel > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dId, rel]) => `${dId}:${rel}`)
    .join("|");
}

function evaluateWithRemaining(
  q: QuestionTemplate,
  graph: DecisionGraph,
  unresolvedSet: Set<string>,
  resolvedSet: Set<string>,
  remainingImportance: Map<string, number>
): RankedQuestion | null {
  if (!(q.effort > 0)) {
    throw new Error(`Question "${q.id}" must have effort strictly > 0 (got ${q.effort})`);
  }

  const primaryTargets = Object.entries(q.relevance).filter(([, rel]) => rel >= 0.8);
  const hasUnresolvedPrimary =
    primaryTargets.length === 0 || primaryTargets.some(([dId]) => unresolvedSet.has(dId));
  if (!hasUnresolvedPrimary) return null;

  const contributions: RankContribution[] = [];
  let marginalNumerator = 0;
  let rawNumerator = 0;
  const suppressedBy = new Set<string>();
  let targetsAnyUnresolved = false;
  let targetsCriticalUnresolved = false;
  let unlocksCount = 0;

  for (const [dId, rel] of Object.entries(q.relevance)) {
    if (rel <= 0 || !unresolvedSet.has(dId)) continue;
    const node = graph.nodes.get(dId);
    if (!node) continue;
    targetsAnyUnresolved = true;

    if (rel >= 0.8) {
      for (const parentId of node.parents) {
        if (!resolvedSet.has(parentId)) {
          suppressedBy.add(parentId);
        }
      }
      const children = graph.childrenByParent.get(dId) ?? [];
      const unresolvedChildren = children.filter((cid) => unresolvedSet.has(cid)).length;
      unlocksCount += unresolvedChildren;
      if (node.importance >= 5 || unresolvedChildren > 0) {
        targetsCriticalUnresolved = true;
      }
    }

    const rem = remainingImportance.get(dId) ?? node.importance;
    const marginalProduct = rem * rel;
    const rawProduct = node.importance * rel;
    marginalNumerator += marginalProduct;
    rawNumerator += rawProduct;
    contributions.push({
      decisionId: dId,
      decisionLabel: node.label,
      importance: node.importance,
      remainingImportance: Number(rem.toFixed(2)),
      relevance: rel,
      product: Number(marginalProduct.toFixed(4)),
    });
  }

  if (!targetsAnyUnresolved) return null;

  const score = Number((marginalNumerator / q.effort).toFixed(4));
  const rawScore = Number((rawNumerator / q.effort).toFixed(4));
  const breakdownText = contributions
    .map(
      (c) =>
        `${c.decisionId}(rem=${c.remainingImportance}×${c.relevance}=${c.product.toFixed(2)})`
    )
    .join(" + ");

  const coveredDecisionLabels = contributions.map((c) => c.decisionLabel).join(", ");
  const whyMatters =
    unlocksCount > 0
      ? `Resolving ${coveredDecisionLabels} unlocks ${unlocksCount} downstream dependent decision(s) before implementation starts.`
      : targetsCriticalUnresolved
      ? `Resolves high-impact core scope decision (${coveredDecisionLabels}) needed to prevent rework.`
      : `Clarifies ${coveredDecisionLabels} so remaining implementation details are explicitly agreed.`;

  return {
    id: q.id,
    prompt: q.prompt,
    options: q.options,
    targetCategory: q.targetCategory,
    tier: "P2",
    score,
    rawScore,
    effort: q.effort,
    suppressed: suppressedBy.size > 0,
    suppressedBy: Array.from(suppressedBy),
    dedupedFrom: [],
    contributions,
    whyThisRank: `Marginal gain (${breakdownText}) / effort ${q.effort} = ${score.toFixed(2)} (raw=${rawScore.toFixed(2)})`,
    targetsCriticalUnresolved,
    unlocksCount,
    whyMatters,
    uncertaintyResolved: coveredDecisionLabels,
    affectedRequirements: contributions.map((c) => c.decisionId),
    blocksProgress: targetsCriticalUnresolved || unlocksCount > 0,
  };
}

/**
 * Ranks clarification questions using Greedy Marginal-Coverage Selection over
 * the validated Decision DAG:
 *   1. Child questions whose primary parent decisions are unresolved are suppressed.
 *   2. Exact/identical coverage duplicates are collapsed without marking decisions resolved.
 *   3. At each selection step, pick the question maximizing marginal gain
 *        SUM(remainingImportance[d] * relevance[q, d]) / effort[q]
 *      then discount covered decision uncertainty so subsequent questions covering
 *      the same decision drop below questions covering fresh uncertainty.
 *   4. P0 criticality reflects actual decision impact (importance >= 5 or unlocks children).
 */
export function rankQuestions(
  graph: DecisionGraph,
  resolvedOverride?: Set<string>
): RankerOutput {
  const nodesList = Array.from(graph.nodes.values());
  const validation = graph.validation;

  const resolvedSet = new Set<string>(resolvedOverride ?? []);
  if (!resolvedOverride) {
    for (const n of nodesList) {
      if (n.resolved) resolvedSet.add(n.id);
    }
  }

  const unresolvedSet = new Set<string>(
    nodesList.filter((n) => !resolvedSet.has(n.id)).map((n) => n.id)
  );

  // Initialize remaining uncertainty map from node importance
  const initialRemaining = new Map<string, number>();
  for (const n of nodesList) {
    initialRemaining.set(n.id, resolvedSet.has(n.id) ? 0 : n.importance);
  }

  // First pass: evaluate raw scores & split suppressed vs candidate unsuppressed pool
  const initialEvaluated: Array<{ template: QuestionTemplate; ranked: RankedQuestion }> = [];
  for (const q of graph.questions) {
    const ranked = evaluateWithRemaining(q, graph, unresolvedSet, resolvedSet, initialRemaining);
    if (ranked) initialEvaluated.push({ template: q, ranked });
  }

  const suppressed = initialEvaluated
    .filter((x) => x.ranked.suppressed)
    .map((x) => x.ranked)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  // Deduplicate identical prompt or identical coverage signature in unsuppressed pool
  const poolInput = initialEvaluated
    .filter((x) => !x.ranked.suppressed)
    .sort((a, b) => b.ranked.rawScore - a.ranked.rawScore || a.ranked.id.localeCompare(b.ranked.id));

  const deduped: RankedQuestion[] = [];
  const seenPrompts = new Map<string, RankedQuestion>();
  const seenSigs = new Map<string, RankedQuestion>();
  const poolTemplates: QuestionTemplate[] = [];
  const poolMap = new Map<string, RankedQuestion>();

  for (const item of poolInput) {
    const promptKey = normalizePromptKey(item.ranked.prompt);
    const sig = getCoverageSignature(item.template.relevance, unresolvedSet);

    const dupOwner = seenPrompts.get(promptKey) ?? seenSigs.get(sig);
    if (dupOwner) {
      dupOwner.dedupedFrom.push(item.ranked.id);
      deduped.push(item.ranked);
      continue;
    }

    seenPrompts.set(promptKey, item.ranked);
    if (sig) seenSigs.set(sig, item.ranked);
    poolTemplates.push(item.template);
    poolMap.set(item.template.id, item.ranked);
  }

  // Greedy marginal-coverage selection loop
  const active: RankedQuestion[] = [];
  const remaining = new Map(initialRemaining);
  const selectedIds = new Set<string>();

  while (selectedIds.size < poolTemplates.length) {
    let bestTemplate: QuestionTemplate | null = null;
    let bestRanked: RankedQuestion | null = null;

    for (const tpl of poolTemplates) {
      if (selectedIds.has(tpl.id)) continue;
      const cand = evaluateWithRemaining(tpl, graph, unresolvedSet, resolvedSet, remaining);
      if (!cand) continue;
      // Preserve any dedupedFrom metadata attached during initial dedup pass
      cand.dedupedFrom = poolMap.get(tpl.id)?.dedupedFrom ?? [];

      if (
        !bestRanked ||
        cand.score > bestRanked.score + 1e-9 ||
        (Math.abs(cand.score - bestRanked.score) <= 1e-9 &&
          (cand.rawScore > bestRanked.rawScore ||
            (cand.rawScore === bestRanked.rawScore && cand.id.localeCompare(bestRanked.id) < 0)))
      ) {
        bestRanked = cand;
        bestTemplate = tpl;
      }
    }

    if (!bestRanked || !bestTemplate) break;
    selectedIds.add(bestTemplate.id);
    active.push(bestRanked);

    // Discount remaining uncertainty for every decision covered by bestTemplate
    // (Note: coverage reduces marginal value of redundant follow-ups, NEVER marks node resolved!)
    for (const [dId, rel] of Object.entries(bestTemplate.relevance)) {
      if (rel <= 0 || !unresolvedSet.has(dId)) continue;
      const cur = remaining.get(dId) ?? 0;
      const next = cur * Math.max(0.05, 1 - 0.85 * rel);
      remaining.set(dId, next);
    }
  }

  // Assign P0/P1/P2 strictly by decision impact (never merely index)
  for (const q of active) {
    let tier: DecisionTier = "P2";
    if (q.targetsCriticalUnresolved || q.rawScore >= 5.0) {
      tier = "P0";
    } else if (q.rawScore >= 3.0 || q.contributions.some((c) => c.importance >= 4 && c.relevance >= 0.8)) {
      tier = "P1";
    }
    q.tier = tier;
  }

  return {
    validation,
    active,
    suppressed,
    deduped,
  };
}

/**
 * Recomputes ranks when recorded DecisionResolutions change.
 */
export function recomputeWithResolved(
  graph: DecisionGraph,
  resolvedIds: Iterable<string>
): RankerOutput {
  const nextSet = new Set<string>();
  for (const n of graph.nodes.values()) {
    if (n.resolved) nextSet.add(n.id);
  }
  for (const id of resolvedIds) {
    nextSet.add(id);
  }
  return rankQuestions(graph, nextSet);
}
