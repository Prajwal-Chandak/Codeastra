import type {
  AcceptanceCondition,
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
  records: RequirementRecord[];
  resolutions: Record<string, DecisionResolution>;
  acceptanceConditions: AcceptanceCondition[];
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
    (r) => r.status === "unclear" || r.stale_evidence || (r.status === "confirmed" && r.provenance === "builder_proposed")
  ).length;
  const missingCount = input.records.filter((r) => r.status === "missing").length;
  const excludedCount = input.records.filter((r) => r.polarity === "excluded").length;

  const nextVersion = (input.previous[input.previous.length - 1]?.version ?? 0) + 1;

  const snap: TimelineSnapshot = {
    version: nextVersion,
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
  };

  const nextList = [...input.previous, snap];
  if (nextList.length <= MAX_TIMELINE_SNAPSHOTS) return nextList;
  // Preserve v1 initial baseline + latest snapshots inside MAX_TIMELINE_SNAPSHOTS limit
  return [nextList[0], ...nextList.slice(nextList.length - (MAX_TIMELINE_SNAPSHOTS - 1))];
}
