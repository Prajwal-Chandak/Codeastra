import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Compass,
  FileText,
  HelpCircle,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  AcceptanceCondition,
  QuarantinedRecord,
  RankerOutput,
  ReadinessReport,
  RequirementRecord,
  TimelineSnapshot,
} from "../engine/types";
import { GUIDED_GLOSSARY } from "../utils/plainEnglish";
import { TimeMachineDiffPanel } from "./TimeMachineDiffPanel";

interface OverviewSectionProps {
  uiMode?: "guided" | "expert";
  projectTitle?: string;
  readiness: ReadinessReport;
  records: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  acceptanceConditions?: AcceptanceCondition[];
  ranker: RankerOutput;
  timeline: TimelineSnapshot[];
  nextBestAction?: { label: string; section: "overview" | "evidence" | "stress" | "mutations" | "scope" | "questions" | "acceptance" | "negotiation" | "brief" | "blast" | "reliability" };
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
  uiMode = "guided",
  projectTitle = "Active Client Scope",
  readiness,
  records,
  quarantined,
  acceptanceConditions = [],
  ranker,
  timeline,
  nextBestAction,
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
  const approvedDodCount = acceptanceConditions.filter((a) => a.status === "approved" && !a.needsReview).length;

  const isGuided = uiMode === "guided";

  const scrollToTimeline = () => {
    document.getElementById("time-machine-section")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Project Header + Explainable Readiness Gauge */}
      <div className="studio-panel p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: "var(--ink-muted)" }}>
              <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
              <span>{projectTitle}</span>
              <span>&bull;</span>
              <span>Readiness Score (Heuristic Estimate)</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-bold tracking-tight" style={{ color: "var(--ink)" }}>
                {readiness.score}%
              </span>
              <span className="text-sm font-medium" style={{ color: "var(--ink-secondary)" }}>
                {readiness.label}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {readiness.unresolvedP0Count > 0 || readiness.unresolvedConflictCount > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate(readiness.unresolvedConflictCount > 0 ? "evidence" : "questions")}
                className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 interactive-chip"
                style={{
                  backgroundColor: "var(--vermilion-soft)",
                  borderColor: "var(--vermilion)",
                  color: "var(--vermilion)",
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {readiness.unresolvedP0Count} critical blocker(s) &bull; {readiness.unresolvedConflictCount} conflict(s)
                </span>
              </button>
            ) : (
              <div
                className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5"
                style={{
                  backgroundColor: "var(--teal-soft)",
                  borderColor: "var(--teal)",
                  color: "var(--teal)",
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>No critical blockers active</span>
              </div>
            )}
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="space-y-1">
          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--paper-bg)" }}>
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${readiness.score}%`,
                backgroundColor:
                  readiness.score >= 70
                    ? "var(--teal-solid)"
                    : readiness.score >= 35
                    ? "var(--amber)"
                    : "var(--vermilion-solid)",
              }}
            />
          </div>
          {(!readiness.readyToBuildAllowed || !isGuided) && (
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              {!readiness.readyToBuildAllowed
                ? `Notice: 'Ready to Build' stays locked while ${readiness.unresolvedP0Count} P0 decision(s), ${readiness.suppressedCriticalCount} suppressed critical node(s), or ${readiness.unresolvedConflictCount} conflict(s) remain unresolved.`
                : readiness.calculationFormula}
            </p>
          )}
        </div>

        {/* 6-Axis Visual Breakdown */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-3 border-t"
          style={{ borderColor: "var(--rule)" }}
        >
          {readiness.axes.map((ax) => {
            const pct = Math.round(ax.weight * 100);
            const axisColor =
              ax.status === "confirmed" || ax.status === "not_applicable"
                ? "var(--teal)"
                : ax.status === "unclear"
                ? "var(--amber)"
                : "var(--vermilion)";
            return (
              <button
                key={ax.axis}
                type="button"
                onClick={() => onNavigate("evidence")}
                className="px-3 py-2 rounded border text-left space-y-1.5 studio-card"
                style={{ backgroundColor: "var(--paper-bg)" }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium truncate" style={{ color: "var(--ink)" }}>
                    {ax.label}
                  </span>
                  <span className="text-[11px] font-semibold capitalize" style={{ color: axisColor }}>
                    {ax.status === "not_applicable" ? "N/A" : ax.partial ? "Partial" : ax.status}
                  </span>
                </div>
                <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: "var(--paper-elevated)" }}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${Math.max(8, pct)}%`, backgroundColor: axisColor }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Transparent Positive Contributors, Penalties & Next Actions (Phase 6) */}
        {(readiness.positiveContributors?.length || readiness.penalties?.length) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t text-xs" style={{ borderColor: "var(--rule)" }}>
            <div className="space-y-1.5">
              <div className="font-semibold" style={{ color: "var(--teal)" }}>
                What contributes positively ({readiness.positiveContributors?.length ?? 0})
              </div>
              {readiness.positiveContributors && readiness.positiveContributors.length > 0 ? (
                <ul className="space-y-1">
                  {readiness.positiveContributors.map((pos) => (
                    <li key={pos} className="leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                      &bull; {pos}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ color: "var(--ink-muted)" }}>No full axes confirmed yet.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold" style={{ color: "var(--amber)" }}>
                What reduces readiness &amp; top actions
              </div>
              {readiness.penalties && readiness.penalties.length > 0 ? (
                <ul className="space-y-1">
                  {readiness.penalties.slice(0, 4).map((pen, idx) => (
                    <li key={`${pen.axis}_${idx}`} className="flex items-start gap-1.5 leading-relaxed">
                      <span
                        className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded border mt-0.5"
                        style={{
                          borderColor: pen.severity === "critical" ? "var(--vermilion)" : "var(--amber)",
                          color: pen.severity === "critical" ? "var(--vermilion)" : "var(--amber)",
                        }}
                      >
                        {pen.severity}
                      </span>
                      <span style={{ color: "var(--ink-secondary)" }}>{pen.reason}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ color: "var(--teal)" }}>No readiness penalties remaining.</p>
              )}
              {readiness.topImprovements && readiness.topImprovements.length > 0 && (
                <div className="pt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  Highest impact next step: {readiness.topImprovements[0]}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recommended Next Action Banner */}
      {nextBestAction && (
        <button
          type="button"
          onClick={() => onNavigate(nextBestAction.section === "overview" ? "evidence" : nextBestAction.section)}
          className="w-full studio-panel p-4 flex items-center justify-between gap-3 text-left studio-card"
          style={{ borderColor: "var(--amber)", backgroundColor: "var(--amber-soft)" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Compass className="w-5 h-5 shrink-0" style={{ color: "var(--amber)" }} />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--amber)" }}>
                Recommended Next Step
              </div>
              <div className="text-sm font-semibold truncate" style={{ color: "var(--ink)" }}>
                {nextBestAction.label}
              </div>
            </div>
          </div>
          <span className="shrink-0 px-3 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1">
            <span>Go now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* Actionable Clickable Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
        <button
          type="button"
          onClick={() => onNavigate("evidence")}
          className="studio-card p-3.5 text-left space-y-1"
        >
          <div className="flex items-center justify-between" style={{ color: "var(--ink-muted)" }}>
            <span>Confirmed Scope</span>
            <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} />
          </div>
          <div className="text-2xl font-bold" style={{ color: "var(--teal)" }}>
            {confirmedCount}
          </div>
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {excludedCount} explicitly excluded
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("questions")}
          className="studio-card p-3.5 text-left space-y-1"
        >
          <div className="flex items-center justify-between" style={{ color: "var(--ink-muted)" }}>
            <span>Open Decisions</span>
            <HelpCircle className="w-3.5 h-3.5" style={{ color: "var(--amber)" }} />
          </div>
          <div className="text-2xl font-bold" style={{ color: "var(--amber)" }}>
            {unclearCount + missingCount}
          </div>
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {ranker.active.length} key questions ready
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("reliability")}
          className="studio-card p-3.5 text-left space-y-1"
        >
          <div className="flex items-center justify-between" style={{ color: "var(--ink-muted)" }}>
            <span>{isGuided ? GUIDED_GLOSSARY.quarantined.plain : "Blocked by Gates"}</span>
            <ShieldAlert className="w-3.5 h-3.5" style={{ color: "var(--vermilion)" }} />
          </div>
          <div className="text-2xl font-bold" style={{ color: "var(--vermilion)" }}>
            {quarantined.length}
          </div>
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Click to review blocked claims
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("acceptance")}
          className="studio-card p-3.5 text-left space-y-1"
        >
          <div className="flex items-center justify-between" style={{ color: "var(--ink-muted)" }}>
            <span>Launch Checks</span>
            <CheckSquare className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} />
          </div>
          <div className="text-2xl font-bold" style={{ color: "var(--ink)" }}>
            {approvedDodCount}/{acceptanceConditions.length}
          </div>
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Acceptance tests approved
          </div>
        </button>

        <button
          type="button"
          onClick={scrollToTimeline}
          className="studio-card p-3.5 text-left space-y-1 col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between" style={{ color: "var(--ink-muted)" }}>
            <span>Saved Versions</span>
            <FileText className="w-3.5 h-3.5" style={{ color: "var(--ink-muted)" }} />
          </div>
          <div className="text-2xl font-bold" style={{ color: "var(--ink)" }}>
            {timeline.length}
          </div>
          <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Jump to change history &darr;
          </div>
        </button>
      </div>

      {/* Quick Studio Flow Jumps */}
      <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
        {[
          {
            title: isGuided ? "See What We Understood & Hidden Assumptions" : "Evidence Review & Silent Assumptions",
            meta: `${records.length} requirements · verify quotes, catch unstated assumptions & resolve conflicts`,
            target: "evidence" as const,
          },
          {
            title: isGuided ? GUIDED_GLOSSARY.counterfactual.plain : "Clarifications & Counterfactual Optimiser",
            meta: `${ranker.active.length} active question(s) · ${ranker.suppressed.length} waiting on parent decisions`,
            target: "questions" as const,
          },
          {
            title: isGuided ? GUIDED_GLOSSARY.proofBrief.plain : "Final Brief Document & Handover Capsule",
            meta: "Read clean Client Document, edit requirements, switch 5 stakeholder views, and export Capsule",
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

      {/* Chronological Revision Timeline (Scope Time Machine) */}
      <div id="time-machine-section">
        <TimeMachineDiffPanel
          timeline={timeline}
          inspectingSnapshotVersion={inspectingSnapshotVersion}
          onInspectSnapshot={onInspectSnapshot}
          onRestoreSnapshot={onRestoreSnapshot}
          onClearHistory={onClearHistory}
        />
      </div>
    </div>
  );
}
