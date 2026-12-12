import { ArrowRight, Clock, Eye, GitCompare, RotateCcw, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { diffTimelineSnapshots } from "../engine/timeline";
import type { TimelineSnapshot } from "../engine/types";

interface TimeMachineDiffPanelProps {
  timeline: TimelineSnapshot[];
  inspectingSnapshotVersion: number | null;
  onInspectSnapshot: (version: number | null) => void;
  onRestoreSnapshot: (version: number) => void;
  onClearHistory: () => void;
}

export function TimeMachineDiffPanel({
  timeline,
  inspectingSnapshotVersion,
  onInspectSnapshot,
  onRestoreSnapshot,
  onClearHistory,
}: TimeMachineDiffPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmRestoreVersion, setConfirmRestoreVersion] = useState<number | null>(null);
  const [compareFromVer, setCompareFromVer] = useState<number>(timeline[0]?.version ?? 1);
  const [compareToVer, setCompareToVer] = useState<number>(
    timeline[timeline.length - 1]?.version ?? 1
  );

  const fromSnap =
    timeline.find((s) => s.version === compareFromVer) ?? timeline[0] ?? null;
  const toSnap =
    timeline.find((s) => s.version === compareToVer) ?? timeline[timeline.length - 1] ?? null;

  const diff = useMemo(() => {
    if (!fromSnap || !toSnap || fromSnap.version === toSnap.version) return null;
    return diffTimelineSnapshots(fromSnap, toSnap);
  }, [fromSnap, toSnap]);

  return (
    <div className="studio-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <div>
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Scope Time Machine ({timeline.length} version(s))
            </h3>
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Compare any two snapshots at field level or safely restore a version as a new revision.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {inspectingSnapshotVersion !== null && (
            <button
              type="button"
              onClick={() => onInspectSnapshot(null)}
              className="px-2.5 py-1 rounded border text-xs font-semibold flex items-center gap-1"
              style={{
                backgroundColor: "var(--amber-soft)",
                borderColor: "var(--amber)",
                color: "var(--amber)",
              }}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Exit Preview</span>
            </button>
          )}
          {timeline.length > 1 &&
            (confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="px-2 py-1 rounded text-[11px] font-semibold text-white"
                  style={{ backgroundColor: "var(--vermilion-solid)" }}
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 rounded border text-[11px]"
                  style={{ borderColor: "var(--rule)" }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-2 py-1 rounded border text-[11px] flex items-center gap-1"
                style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
              >
                <Trash2 className="w-3 h-3" />
                <span>Reset history</span>
              </button>
            ))}
        </div>
      </div>

      {/* Snapshot Rows */}
      <div className="space-y-1.5">
        {timeline.map((snap) => {
          const isInspecting = inspectingSnapshotVersion === snap.version;
          const isLatest = snap.version === timeline[timeline.length - 1]?.version;
          return (
            <div
              key={snap.version}
              className="px-3 py-2 rounded border flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                borderColor: isInspecting ? "var(--amber)" : "var(--rule)",
                backgroundColor: isInspecting ? "var(--amber-soft)" : "var(--paper-bg)",
              }}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-code font-bold" style={{ color: "var(--teal)" }}>
                    {snap.versionLabel ?? `v${snap.version}`}
                  </span>
                  {isLatest && (
                    <span
                      className="text-[10px] font-mono-code px-1.5 rounded border"
                      style={{ borderColor: "var(--teal)", color: "var(--teal)" }}
                    >
                      LIVE
                    </span>
                  )}
                  <span className="font-medium truncate">{snap.description}</span>
                </div>
                <div className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  Readiness {snap.readinessScore}% &bull; Confirmed {snap.confirmedCount} &bull; Unclear{" "}
                  {snap.unclearCount} &bull; Missing {snap.missingCount}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {!isLatest && (
                  <button
                    type="button"
                    onClick={() => onInspectSnapshot(isInspecting ? null : snap.version)}
                    className="px-2 py-1 rounded border text-[11px] flex items-center gap-1"
                    style={{
                      borderColor: isInspecting ? "var(--amber)" : "var(--rule)",
                      color: isInspecting ? "var(--amber)" : "var(--ink-secondary)",
                    }}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{isInspecting ? "Previewing" : "Inspect"}</span>
                  </button>
                )}

                {!isLatest &&
                  (confirmRestoreVersion === snap.version ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreSnapshot(snap.version);
                          setConfirmRestoreVersion(null);
                        }}
                        className="px-2 py-1 rounded text-[11px] font-semibold btn-mint-primary"
                      >
                        Restore as v{timeline[timeline.length - 1].version + 1}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreVersion(null)}
                        className="px-1.5 py-1 rounded border text-[11px]"
                        style={{ borderColor: "var(--rule)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreVersion(snap.version)}
                      className="px-2 py-1 rounded border text-[11px]"
                      style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                    >
                      Restore
                    </button>
                  ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Field-Level Comparison View */}
      {timeline.length >= 2 && (
        <div
          className="p-3 rounded border space-y-2.5 text-xs"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono-code text-[11px] font-semibold">
              <GitCompare className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} />
              <span>Compare Versions (Field-Level Diff)</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              <select
                value={fromSnap?.version ?? 1}
                onChange={(e) => setCompareFromVer(Number(e.target.value))}
                aria-label="Compare from version"
                className="px-2 py-1 rounded border"
                style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
              >
                {timeline.map((s) => (
                  <option key={s.version} value={s.version}>
                    v{s.version} ({s.readinessScore}%)
                  </option>
                ))}
              </select>
              <ArrowRight className="w-3.5 h-3.5" />
              <select
                value={toSnap?.version ?? 1}
                onChange={(e) => setCompareToVer(Number(e.target.value))}
                aria-label="Compare to version"
                className="px-2 py-1 rounded border"
                style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
              >
                {timeline.map((s) => (
                  <option key={s.version} value={s.version}>
                    v{s.version} ({s.readinessScore}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!diff ? (
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Select two distinct versions above to compare requirement, decision, and DoD diffs.
            </p>
          ) : (
            <div className="space-y-2 text-[11px]">
              <div className="flex flex-wrap gap-2 font-mono-code">
                {diff.impactSummary.map((line, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded border"
                    style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}
                  >
                    {line}
                  </span>
                ))}
              </div>
              {diff.addedRequirements.map((r) => (
                <div key={r.id} style={{ color: "var(--teal)" }}>
                  + Added [{r.category}] {r.statement}
                </div>
              ))}
              {diff.removedRequirements.map((r) => (
                <div key={r.id} style={{ color: "var(--vermilion)" }}>
                  - Removed [{r.category}] {r.statement}
                </div>
              ))}
              {diff.modifiedRequirements.map((m) => (
                <div key={m.id} style={{ color: "var(--amber)" }}>
                  ~ Modified {m.id}:{" "}
                  {m.changes.map((c) => `${c.field}: "${c.before}" -> "${c.after}"`).join("; ")}
                </div>
              ))}
              {diff.resolvedDecisionsAdded.length > 0 && (
                <div style={{ color: "var(--teal)" }}>
                  + Decisions resolved: {diff.resolvedDecisionsAdded.join(", ")}
                </div>
              )}
              {diff.reopenedDecisions.length > 0 && (
                <div style={{ color: "var(--vermilion)" }}>
                  ! Decisions reopened: {diff.reopenedDecisions.join(", ")}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
