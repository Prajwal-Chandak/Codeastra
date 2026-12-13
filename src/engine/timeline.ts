import type {
  AcceptanceCondition,
  CrossMessageConflict,
  DecisionResolution,
  ReadinessReport,
  RequirementRecord,
  TimelineSnapshot,
  TimelineTrigger,
} from "./types.ts";

export const MAX_TIMELINE_SNAPSHOTS = 20;

export function createTimelineSnapshot(input: {
  trigger: TimelineTrigger;
  description: string;
  versionLabel?: string;
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  acceptanceConditions: AcceptanceCondition[];
  conflicts?: CrossMessageConflict[];
  readiness: ReadinessReport;
  previous: TimelineSnapshot[];
}): TimelineSnapshot[] {
  const confirmedCount = input.records.filter(
    (r) =>
      r.status === "confirmed" &&
      r.polarity === "required" &&
      !r.stale_evidence &&
      r.provenance !== "builder_proposed"
  ).length;
  const unclearCount = input.records.filter(
    (r) =>
      r.status === "unclear" ||
      r.stale_evidence ||
      (r.status === "confirmed" && r.provenance === "builder_proposed")
  ).length;
  const missingCount = input.records.filter((r) => r.status === "missing").length;
  const excludedCount = input.records.filter((r) => r.polarity === "excluded").length;

  const nextVersion = (input.previous[input.previous.length - 1]?.version ?? 0) + 1;

  const snap: TimelineSnapshot = {
    version: nextVersion,
    versionLabel: input.versionLabel ?? `v${nextVersion} — ${input.trigger.replace(/_/g, " ")}`,
    timestamp: new Date().toISOString(),
    trigger: input.trigger,
    description: input.description,
    readinessScore: input.readiness.score,
    readinessLabel: input.readiness.label,
    confirmedCount,
    unclearCount,
    missingCount,
    excludedCount,
    records: input.records.map((r) => ({
      ...r,
      flags: r.flags ? [...r.flags] : undefined,
      tags: r.tags ? [...r.tags] : undefined,
      edit_history: r.edit_history ? [...r.edit_history] : undefined,
    })),
    resolutions: { ...input.resolutions },
    acceptanceConditions: input.acceptanceConditions.map((a) => ({ ...a })),
    conflicts: input.conflicts ? input.conflicts.map((c) => ({ ...c })) : undefined,
  };

  const nextList = [...input.previous, snap];
  if (nextList.length <= MAX_TIMELINE_SNAPSHOTS) return nextList;
  // Preserve v1 initial baseline + latest snapshots inside MAX_TIMELINE_SNAPSHOTS limit
  return [nextList[0], ...nextList.slice(nextList.length - (MAX_TIMELINE_SNAPSHOTS - 1))];
}

export interface TimelineFieldChange {
  field: "statement" | "status" | "polarity" | "source_quote" | "approval_state";
  before: string;
  after: string;
}

export interface TimelineRequirementDiff {
  id: string;
  statement: string;
  changes: TimelineFieldChange[];
}

export interface TimelineDiffSummary {
  fromVersion: number;
  toVersion: number;
  addedRequirements: RequirementRecord[];
  removedRequirements: RequirementRecord[];
  modifiedRequirements: TimelineRequirementDiff[];
  resolvedDecisionsAdded: string[];
  reopenedDecisions: string[];
  changedDecisionAnswers: Array<{ decisionId: string; before: string; after: string }>;
  acceptanceChanges: {
    added: number;
    removed: number;
    statusChanged: number;
    flaggedForReview: number;
  };
  readinessDelta: number;
  confirmedDelta: number;
  unclearDelta: number;
  missingDelta: number;
  excludedDelta: number;
  impactSummary: string[];
}

/**
 * Field-level comparison between any two immutable timeline snapshots using stable IDs
 * rather than raw JSON diffs.
 */
export function diffTimelineSnapshots(
  fromSnap: TimelineSnapshot,
  toSnap: TimelineSnapshot
): TimelineDiffSummary {
  const fromReqMap = new Map(fromSnap.records.map((r) => [r.id, r]));
  const toReqMap = new Map(toSnap.records.map((r) => [r.id, r]));

  const addedRequirements = toSnap.records.filter((r) => !fromReqMap.has(r.id));
  const removedRequirements = fromSnap.records.filter((r) => !toReqMap.has(r.id));
  const modifiedRequirements: TimelineRequirementDiff[] = [];

  for (const nextReq of toSnap.records) {
    const prevReq = fromReqMap.get(nextReq.id);
    if (!prevReq) continue;
    const changes: TimelineFieldChange[] = [];
    if (prevReq.statement !== nextReq.statement) {
      changes.push({ field: "statement", before: prevReq.statement, after: nextReq.statement });
    }
    if (prevReq.status !== nextReq.status) {
      changes.push({ field: "status", before: prevReq.status, after: nextReq.status });
    }
    if (prevReq.polarity !== nextReq.polarity) {
      changes.push({ field: "polarity", before: prevReq.polarity, after: nextReq.polarity });
    }
    if ((prevReq.source_quote ?? "") !== (nextReq.source_quote ?? "")) {
      changes.push({
        field: "source_quote",
        before: prevReq.source_quote ?? "(none)",
        after: nextReq.source_quote ?? "(none)",
      });
    }
    if ((prevReq.approval_state ?? "unreviewed") !== (nextReq.approval_state ?? "unreviewed")) {
      changes.push({
        field: "approval_state",
        before: prevReq.approval_state ?? "unreviewed",
        after: nextReq.approval_state ?? "unreviewed",
      });
    }
    if (changes.length > 0) {
      modifiedRequirements.push({ id: nextReq.id, statement: nextReq.statement, changes });
    }
  }

  const fromDecIds = new Set(Object.keys(fromSnap.resolutions));
  const toDecIds = new Set(Object.keys(toSnap.resolutions));
  const resolvedDecisionsAdded = Array.from(toDecIds).filter((id) => !fromDecIds.has(id));
  const reopenedDecisions = Array.from(fromDecIds).filter((id) => !toDecIds.has(id));
  const changedDecisionAnswers: Array<{ decisionId: string; before: string; after: string }> = [];

  for (const dId of toDecIds) {
    if (!fromDecIds.has(dId)) continue;
    const before = fromSnap.resolutions[dId].answerText;
    const after = toSnap.resolutions[dId].answerText;
    if (before !== after) {
      changedDecisionAnswers.push({ decisionId: dId, before, after });
    }
  }

  const fromAcMap = new Map(fromSnap.acceptanceConditions.map((a) => [a.id, a]));
  const toAcMap = new Map(toSnap.acceptanceConditions.map((a) => [a.id, a]));
  const acAdded = toSnap.acceptanceConditions.filter((a) => !fromAcMap.has(a.id)).length;
  const acRemoved = fromSnap.acceptanceConditions.filter((a) => !toAcMap.has(a.id)).length;
  let acStatusChanged = 0;
  let acFlaggedReview = 0;
  for (const a of toSnap.acceptanceConditions) {
    const prev = fromAcMap.get(a.id);
    if (!prev) continue;
    if (prev.status !== a.status) acStatusChanged += 1;
    if (!prev.needsReview && a.needsReview) acFlaggedReview += 1;
  }

  const readinessDelta = toSnap.readinessScore - fromSnap.readinessScore;
  const confirmedDelta = toSnap.confirmedCount - fromSnap.confirmedCount;
  const unclearDelta = toSnap.unclearCount - fromSnap.unclearCount;
  const missingDelta = toSnap.missingCount - fromSnap.missingCount;
  const excludedDelta = toSnap.excludedCount - fromSnap.excludedCount;

  const impactSummary: string[] = [];
  if (addedRequirements.length > 0) {
    impactSummary.push(`${addedRequirements.length} requirement(s) added`);
  }
  if (removedRequirements.length > 0) {
    impactSummary.push(`${removedRequirements.length} requirement(s) removed`);
  }
  if (modifiedRequirements.length > 0) {
    impactSummary.push(`${modifiedRequirements.length} requirement(s) modified`);
  }
  if (resolvedDecisionsAdded.length > 0) {
    impactSummary.push(`${resolvedDecisionsAdded.length} decision(s) resolved`);
  }
  if (reopenedDecisions.length > 0) {
    impactSummary.push(`${reopenedDecisions.length} decision(s) reopened`);
  }
  if (readinessDelta !== 0) {
    impactSummary.push(
      `Heuristic readiness moved ${readinessDelta > 0 ? "+" : ""}${readinessDelta}%`
    );
  }
  if (impactSummary.length === 0) {
    impactSummary.push("No structural changes detected between selected snapshots.");
  }

  return {
    fromVersion: fromSnap.version,
    toVersion: toSnap.version,
    addedRequirements,
    removedRequirements,
    modifiedRequirements,
    resolvedDecisionsAdded,
    reopenedDecisions,
    changedDecisionAnswers,
    acceptanceChanges: {
      added: acAdded,
      removed: acRemoved,
      statusChanged: acStatusChanged,
      flaggedForReview: acFlaggedReview,
    },
    readinessDelta,
    confirmedDelta,
    unclearDelta,
    missingDelta,
    excludedDelta,
    impactSummary,
  };
}

/**
 * Safely restores a prior snapshot by creating a NEW revision (vN+1) so all
 * intermediate historical versions remain intact in the timeline.
 */
export function restoreTimelineSnapshot(input: {
  targetSnap: TimelineSnapshot;
  currentTimeline: TimelineSnapshot[];
  currentReadiness: ReadinessReport;
}): {
  restoredRecords: RequirementRecord[];
  restoredResolutions: Record<string, DecisionResolution>;
  restoredAcceptance: AcceptanceCondition[];
  restoredConflicts: CrossMessageConflict[];
  nextTimeline: TimelineSnapshot[];
} {
  const restoredRecords = input.targetSnap.records.map((r) => ({
    ...r,
    flags: r.flags ? [...r.flags] : undefined,
    tags: r.tags ? [...r.tags] : undefined,
    edit_history: r.edit_history ? [...r.edit_history] : undefined,
  }));
  const restoredResolutions = { ...input.targetSnap.resolutions };
  const restoredAcceptance = input.targetSnap.acceptanceConditions.map((a) => ({ ...a }));
  const restoredConflicts = (input.targetSnap.conflicts ?? []).map((c) => ({ ...c }));

  const nextTimeline = createTimelineSnapshot({
    trigger: "initial",
    versionLabel: `Restored from v${input.targetSnap.version}`,
    description: `Restored workspace state from snapshot v${input.targetSnap.version} (${input.targetSnap.description})`,
    records: restoredRecords,
    resolutions: restoredResolutions,
    acceptanceConditions: restoredAcceptance,
    conflicts: restoredConflicts,
    readiness: input.currentReadiness,
    previous: input.currentTimeline,
  });

  return {
    restoredRecords,
    restoredResolutions,
    restoredAcceptance,
    restoredConflicts,
    nextTimeline,
  };
}
