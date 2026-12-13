import {
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import type {
  QuarantinedRecord,
  RankerOutput,
  ReadinessReport,
  RequirementRecord,
  TimelineSnapshot,
} from "../engine/types";
import { TimeMachineDiffPanel } from "./TimeMachineDiffPanel";

interface OverviewSectionProps {
  readiness: ReadinessReport;
  records: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  ranker: RankerOutput;
  timeline: TimelineSnapshot[];
  inspectingSnapshotVersion: number | null;
  onInspectSnapshot: (version: number | null) => void;
  onRestoreSnapshot: (version: number) => void;
  onClearHistory: () => void;
  onNavigate: (
    section:
      | "evidence"
      | "stress"
      | "mutations"
      | "scope"
      | "questions"
      | "acceptance"
      | "negotiation"
      | "brief"
      | "blast"
      | "reliability"
  ) => void;
}

export function OverviewSection({
  readiness,
  records,
  quarantined,
  ranker,
  timeline,
  inspectingSnapshotVersion,
  onInspectSnapshot,
  onRestoreSnapshot,
  onClearHistory,
  onNavigate,
}: OverviewSectionProps) {

  const confirmedCount = records.filter(
    (r) =>
      r.status === "confirmed" &&
      r.polarity === "required" &&
      !r.stale_evidence &&
      r.provenance !== "builder_proposed"
  ).length;
  const unclearCount = records.filter(
    (r) =>
      r.status === "unclear" ||
      r.stale_evidence ||
      (r.status === "confirmed" && r.provenance === "builder_proposed")
  ).length;
  const missingCount = records.filter((r) => r.status === "missing").length;
  const excludedCount = records.filter((r) => r.polarity === "excluded").length;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Heuristic Readiness Summary Strip */}
      <div className="studio-panel p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div
              className="text-[11px] font-mono-code uppercase tracking-wider font-semibold"
              style={{ color: "var(--ink-muted)" }}
            >
              Scope Readiness Overview (Heuristic)
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl font-bold font-mono-code" style={{ color: "var(--ink)" }}>
                {readiness.score}%
              </span>
              <span className="text-xs font-medium" style={{ color: "var(--ink-secondary)" }}>
                {readiness.label}
              </span>
            </div>
          </div>

          {readiness.unresolvedP0Count > 0 || readiness.unresolvedConflictCount > 0 ? (
            <div
              className="px-2.5 py-1 rounded border text-xs font-mono-code flex items-center gap-1.5"
              style={{
                backgroundColor: "var(--vermilion-soft)",
                borderColor: "var(--vermilion)",
                color: "var(--vermilion)",
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {readiness.unresolvedP0Count} P0 blocker(s) &bull; {readiness.unresolvedConflictCount} conflict(s)
              </span>
            </div>
          ) : (
            <div
              className="px-2.5 py-1 rounded border text-xs font-mono-code"
              style={{
                backgroundColor: "var(--teal-soft)",
                borderColor: "var(--teal)",
                color: "var(--teal)",
              }}
            >
              No P0 blockers active
            </div>
          )}
        </div>

        {/* 6-Axis Breakdown Grid */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-3 border-t"
          style={{ borderColor: "var(--rule)" }}
        >
          {readiness.axes.map((ax) => (
            <div
              key={ax.axis}
              className="px-3 py-2 rounded border"
              style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
            >
              <div className="text-[11px] truncate" style={{ color: "var(--ink-muted)" }}>
                {ax.label}
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span
                  className="text-xs font-mono-code font-semibold uppercase"
                  style={{
                    color:
                      ax.status === "confirmed" || ax.status === "not_applicable"
                        ? "var(--teal)"
                        : ax.status === "unclear"
                        ? "var(--amber)"
                        : "var(--vermilion)",
                  }}
                >
                  {ax.status === "not_applicable"
                    ? "N/A"
                    : ax.partial
                    ? "Partial"
                    : ax.status}
                </span>
                <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  {ax.weight.toFixed(2)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Continuous Hairline Counts */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 border-t pt-3 gap-3 text-xs"
          style={{ borderColor: "var(--rule)" }}
        >
          <div>
            <div style={{ color: "var(--ink-muted)" }}>Confirmed</div>
            <div className="text-lg font-mono-code font-bold" style={{ color: "var(--teal)" }}>
              {confirmedCount}
            </div>
          </div>
          <div>
            <div style={{ color: "var(--ink-muted)" }}>Unclear / Pending</div>
            <div className="text-lg font-mono-code font-bold" style={{ color: "var(--amber)" }}>
              {unclearCount}
            </div>
          </div>
          <div>
            <div style={{ color: "var(--ink-muted)" }}>Missing / Excluded</div>
            <div className="text-lg font-mono-code font-bold" style={{ color: "var(--ink)" }}>
              {missingCount} / {excludedCount}
            </div>
          </div>
          <div>
            <div style={{ color: "var(--ink-muted)" }}>Blocked by Gates</div>
            <div className="text-lg font-mono-code font-bold" style={{ color: "var(--vermilion)" }}>
              {quarantined.length}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Studio Flow Jumps */}
      <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
        {[
          {
            title: "Evidence Review & Silent Assumptions",
            meta: `${records.length} requirement rows · verify quotes and catch unstated assumptions`,
            target: "evidence" as const,
          },
          {
            title: "Clarifications & Assumption Auction",
            meta: `${ranker.active.length} active question(s) · ${ranker.suppressed.length} suppressed`,
            target: "questions" as const,
          },
          {
            title: "Final Brief Document & Export",
            meta: "Edit brief, review acceptance conditions, and export Markdown/PDF",
            target: "brief" as const,
          },
        ].map((item) => (
          <button
            key={item.target}
            type="button"
            onClick={() => onNavigate(item.target)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left studio-row"
          >
            <div>
              <div className="text-xs font-semibold" style={{ color: "var(--ink)" }}>
                {item.title}
              </div>
              <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                {item.meta}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" style={{ color: "var(--ink-muted)" }} />
          </button>
        ))}
      </div>

      {/* Advanced Scope Time Machine with Field-Level Diff & Restore */}
      <TimeMachineDiffPanel
        timeline={timeline}
        inspectingSnapshotVersion={inspectingSnapshotVersion}
        onInspectSnapshot={onInspectSnapshot}
        onRestoreSnapshot={onRestoreSnapshot}
        onClearHistory={onClearHistory}
      />
    </div>
  );
}
