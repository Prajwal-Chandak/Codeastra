import { validateDecisionGraph, type DecisionGraph } from "./graph.ts";
import type {
  DecisionTier,
  RankContribution,
  RankedQuestion,
  RankerOutput,
} from "./types";

function normalizePromptKey(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getCoverageSignature(relevance: Record<string, number>, unresolvedIds: Set<string>): string {
  return Object.entries(relevance)
    .filter(([dId, rel]) => unresolvedIds.has(dId) && rel > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dId, rel]) => `${dId}:${rel}`)
    .join("|");
}

/**
 * Ranks clarification questions using the exact weighted DAG formula:
 *   Priority(q) = SUM(importance[d] * relevance[q, d]) / effort[q]
 * over UNRESOLVED nodes d only.
 *
 * Rules enforced:
 * - effort strictly > 0
 * - child-decision questions suppressed until all parents of their target decision(s) are resolved
 * - covering a decision does NOT mark it resolved
 * - duplicate/overlapping questions deduplicated cleanly
 * - returns full contribution breakdown for "Why this rank" panel
 */
export function rankQuestions(
  graph: DecisionGraph,
  resolvedOverride?: Set<string>
): RankerOutput {
  const nodesList = Array.from(graph.nodes.values());
  const validation = validateDecisionGraph(nodesList);

  const resolvedSet = new Set<string>(resolvedOverride ?? []);
  if (!resolvedOverride) {
    for (const n of nodesList) {
      if (n.resolved) resolvedSet.add(n.id);
    }
  }

  const unresolvedSet = new Set<string>(
    nodesList.filter((n) => !resolvedSet.has(n.id)).map((n) => n.id)
  );

  const evaluated: RankedQuestion[] = [];

  for (const q of graph.questions) {
    if (!(q.effort > 0)) {
      throw new Error(`Question "${q.id}" must have effort strictly > 0 (got ${q.effort})`);
    }

    const contributions: RankContribution[] = [];
    let numerator = 0;
    const suppressedBy = new Set<string>();
    let targetsAnyUnresolved = false;
    const primaryTargets = Object.entries(q.relevance).filter(([, rel]) => rel >= 0.8);
    const hasUnresolvedPrimary =
      primaryTargets.length === 0 ||
      primaryTargets.some(([dId]) => unresolvedSet.has(dId));

    if (!hasUnresolvedPrimary) continue;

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
      }

      const product = node.importance * rel;
      numerator += product;
      contributions.push({
        decisionId: dId,
        decisionLabel: node.label,
        importance: node.importance,
        relevance: rel,
        product,
      });
    }

    if (!targetsAnyUnresolved) continue;

    const score = Number((numerator / q.effort).toFixed(4));
    const breakdownText = contributions
      .map((c) => `${c.decisionId}(${c.importance}×${c.relevance}=${c.product})`)
      .join(" + ");

    evaluated.push({
      id: q.id,
      prompt: q.prompt,
      options: q.options,
      targetCategory: q.targetCategory,
      tier: "P2",
      score,
      effort: q.effort,
      suppressed: suppressedBy.size > 0,
      suppressedBy: Array.from(suppressedBy),
      dedupedFrom: [],
      contributions,
      whyThisRank: `(${breakdownText}) / effort ${q.effort} = ${score.toFixed(2)}`,
    });
  }

  // Sort highest score first (tie-break deterministically by id)
  evaluated.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const suppressed = evaluated.filter((q) => q.suppressed);
  const unsuppressed = evaluated.filter((q) => !q.suppressed);

  // Deduplicate overlapping questions (same normalized prompt OR identical active coverage signature)
  const active: RankedQuestion[] = [];
  const deduped: RankedQuestion[] = [];
  const seenPrompts = new Map<string, RankedQuestion>();
  const seenSigs = new Map<string, RankedQuestion>();

  for (const q of unsuppressed) {
    const promptKey = normalizePromptKey(q.prompt);
    const rawTemplate = graph.questions.find((qt) => qt.id === q.id);
    const sig = rawTemplate ? getCoverageSignature(rawTemplate.relevance, unresolvedSet) : q.id;

    const dupOwner = seenPrompts.get(promptKey) ?? seenSigs.get(sig);
    if (dupOwner) {
      dupOwner.dedupedFrom.push(q.id);
      deduped.push(q);
      continue;
    }

    seenPrompts.set(promptKey, q);
    if (sig) seenSigs.set(sig, q);
    active.push(q);
  }

  // Assign tiers: top 2 active (or any covering importance=5) => P0, next => P1, rest => P2
  active.forEach((q, idx) => {
    const hasHighImportance = q.contributions.some((c) => c.importance >= 5 && c.relevance >= 0.8);
    let tier: DecisionTier = "P2";
    if (idx < 2 || hasHighImportance) {
      tier = "P0";
    } else if (idx < 5 || q.score >= 3.0) {
      tier = "P1";
    }
    q.tier = tier;
  });

  return {
    validation,
    active,
    suppressed,
    deduped,
  };
}

/**
 * Explicitly resolves a decision node and recomputes question ranks.
 * Covering a decision never resolves it; only explicit resolution does.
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
