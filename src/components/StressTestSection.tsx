import { AlertTriangle, CheckCircle2, Copy, HelpCircle, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { StressConstraintProfile, StressTestReport } from "../engine/types";

interface StressTestSectionProps {
  report: StressTestReport;
  constraints: StressConstraintProfile;
  onChangeConstraints: (next: StressConstraintProfile) => void;
  onResetConstraints: () => void;
  onCopyText: (content: string, label: string) => void;
}

export function StressTestSection({
  report,
  constraints,
  onChangeConstraints,
  onResetConstraints,
  onCopyText,
}: StressTestSectionProps) {
  const statusStyle = (status: "compatible" | "risk" | "conflict" | "insufficient_info") => {
    if (status === "conflict") return { border: "var(--vermilion)", bg: "var(--vermilion-soft)", color: "var(--vermilion)", label: "CONFLICT" };
    if (status === "risk") return { border: "var(--amber)", bg: "var(--amber-soft)", color: "var(--amber)", label: "RISK" };
    if (status === "insufficient_info") return { border: "var(--rule-strong)", bg: "var(--paper-bg)", color: "var(--ink-muted)", label: "MISSING INFO" };
    return { border: "var(--teal)", bg: "var(--teal-soft)", color: "var(--teal)", label: "COMPATIBLE" };
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header + Honest Feasibility Status */}
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
              <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider">
                Scope Stress Test &amp; Constraint Feasibility
              </h2>
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--ink-muted)" }}>
              Tests whether requested deliverables can coexist with stated or hypothetical constraints.
              Adjusting controls here never mutates confirmed scope or invents cost/hour estimates.
            </p>
          </div>
          <span
            className="px-2 py-0.5 rounded border text-[10px] font-mono-code uppercase"
            style={{
              borderColor:
                report.overallStatus === "conflicts_detected"
                  ? "var(--vermilion)"
                  : report.overallStatus === "insufficient_info"
                  ? "var(--amber)"
                  : "var(--teal)",
              color:
                report.overallStatus === "conflicts_detected"
                  ? "var(--vermilion)"
                  : report.overallStatus === "insufficient_info"
                  ? "var(--amber)"
                  : "var(--teal)",
            }}
          >
            {report.feasibilityEstablished ? "Feasible with checks" : report.overallStatus.replace(/_/g, " ")}
          </span>
        </div>

        <div
          className="p-2.5 rounded border text-xs flex items-start gap-2"
          style={{
            backgroundColor:
              report.overallStatus === "conflicts_detected"
                ? "var(--vermilion-soft)"
                : report.overallStatus === "insufficient_info"
                ? "var(--amber-soft)"
                : "var(--paper-bg)",
            borderColor:
              report.overallStatus === "conflicts_detected"
                ? "var(--vermilion)"
                : report.overallStatus === "insufficient_info"
                ? "var(--amber)"
                : "var(--rule)",
          }}
        >
          {report.overallStatus === "feasible_with_caveats" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--teal)" }} />
          ) : (
            <AlertTriangle
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: report.overallStatus === "conflicts_detected" ? "var(--vermilion)" : "var(--amber)" }}
            />
          )}
          <span>{report.summaryNote}</span>
        </div>

        {/* Interactive Hypothetical Constraints */}
        <div className="pt-2 border-t space-y-2" style={{ borderColor: "var(--rule)" }}>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-code">
            <span style={{ color: "var(--ink-muted)" }}>
              Hypothetical What-If Constraint Profile (read-only simulation)
            </span>
            <button
              type="button"
              onClick={onResetConstraints}
              className="flex items-center gap-1 hover:underline"
              style={{ color: "var(--teal)" }}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset to detected defaults</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
                Budget Envelope
              </label>
              <select
                value={constraints.budgetTier}
                onChange={(e) =>
                  onChangeConstraints({
                    ...constraints,
                    budgetTier: e.target.value as StressConstraintProfile["budgetTier"],
                  })
                }
                aria-label="Hypothetical budget tier"
                className="w-full px-2 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <option value="unspecified">Unspecified</option>
                <option value="tight">Tight / Low-Cost</option>
                <option value="moderate">Moderate / Balanced</option>
                <option value="flexible">Flexible / Phased</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
                Target Deadline
              </label>
              <select
                value={constraints.timelineTarget}
                onChange={(e) =>
                  onChangeConstraints({
                    ...constraints,
                    timelineTarget: e.target.value as StressConstraintProfile["timelineTarget"],
                  })
                }
                aria-label="Hypothetical timeline target"
                className="w-full px-2 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <option value="unspecified">Unspecified</option>
                <option value="urgent_days">Urgent (Days / ASAP)</option>
                <option value="weeks_2_4">2–4 Weeks</option>
                <option value="multi_month">Multi-Month</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
                Team Capacity
              </label>
              <select
                value={constraints.teamSize}
                onChange={(e) =>
                  onChangeConstraints({
                    ...constraints,
                    teamSize: e.target.value as StressConstraintProfile["teamSize"],
                  })
                }
                aria-label="Hypothetical team capacity"
                className="w-full px-2 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <option value="unspecified">Unspecified</option>
                <option value="solo">Solo Builder</option>
                <option value="small_team">Small Team (2–3)</option>
                <option value="full_squad">Full Cross-Functional Squad</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
                Hosting &amp; Infra
              </label>
              <select
                value={constraints.hostingTier}
                onChange={(e) =>
                  onChangeConstraints({
                    ...constraints,
                    hostingTier: e.target.value as StressConstraintProfile["hostingTier"],
                  })
                }
                aria-label="Hypothetical hosting model"
                className="w-full px-2 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <option value="unspecified">Unspecified</option>
                <option value="static_free">Static-Only / Free Tier</option>
                <option value="managed_cloud">Managed Cloud (DB + API)</option>
                <option value="self_hosted">Client Self-Hosted / VPS</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
                Security &amp; Privacy
              </label>
              <select
                value={constraints.complianceNeed}
                onChange={(e) =>
                  onChangeConstraints({
                    ...constraints,
                    complianceNeed: e.target.value as StressConstraintProfile["complianceNeed"],
                  })
                }
                aria-label="Hypothetical compliance level"
                className="w-full px-2 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <option value="unspecified">Unspecified</option>
                <option value="basic_https">Public Showcase / Basic HTTPS</option>
                <option value="pii_sensitive">PII / Payments / Health / Legal</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono-code mb-1" style={{ color: "var(--ink-muted)" }}>
                Performance Expectation
              </label>
              <select
                value={constraints.concurrencyExpectation}
                onChange={(e) =>
                  onChangeConstraints({
                    ...constraints,
                    concurrencyExpectation: e.target.value as StressConstraintProfile["concurrencyExpectation"],
                  })
                }
                aria-label="Hypothetical performance load"
                className="w-full px-2 py-1.5 rounded border text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <option value="unspecified">Unspecified</option>
                <option value="standard">Standard Traffic</option>
                <option value="high_load">High Concurrency / Real-Time</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 6-Dimension Compatibility Matrix */}
      <div className="studio-panel p-4 space-y-3">
        <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
          Constraint Compatibility Matrix
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {report.compatibilityMatrix.map((cell) => {
            const st = statusStyle(cell.status);
            return (
              <div
                key={cell.dimension}
                className="p-3 rounded border space-y-1 text-xs min-w-0"
                style={{ borderColor: st.border, backgroundColor: st.bg }}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-semibold break-words">{cell.dimensionLabel}</span>
                  <span className="font-mono-code text-[10px] font-bold shrink-0" style={{ color: st.color }}>
                    {st.label}
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  {cell.summary}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Findings List */}
      <div className="studio-panel p-4 space-y-3">
        <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
          Feasibility Findings &amp; Suggested Questions ({report.findings.length})
        </h3>
        <div className="space-y-2.5">
          {report.findings.map((finding) => {
            const sevColor =
              finding.severity === "high"
                ? "var(--vermilion)"
                : finding.severity === "medium"
                ? "var(--amber)"
                : "var(--ink-muted)";
            return (
              <div
                key={finding.id}
                className="p-3 rounded border space-y-2 text-xs"
                style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-1.5 py-0.5 rounded border text-[10px] font-mono-code uppercase font-bold"
                      style={{ borderColor: sevColor, color: sevColor }}
                    >
                      {finding.severity} &bull; {finding.kind.replace(/_/g, " ")}
                    </span>
                    <span className="font-semibold">{finding.title}</span>
                  </div>
                </div>

                <p style={{ color: "var(--ink-secondary)" }}>{finding.explanation}</p>

                {finding.evidenceRefs.length > 0 && (
                  <div className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                    Anchored evidence:{" "}
                    {finding.evidenceRefs
                      .map((e) => `#${e.requirementId}${e.quote ? ` ("${e.quote}")` : ""}`)
                      .join(", ")}
                  </div>
                )}

                <div className="text-[11px]">
                  <strong>Recommended action:</strong> {finding.recommendedAction}
                </div>

                <div
                  className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  style={{ borderColor: "var(--rule)" }}
                >
                  <span className="flex items-center gap-1" style={{ color: "var(--ink-secondary)" }}>
                    <HelpCircle className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
                    <span>{finding.suggestedQuestion}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopyText(finding.suggestedQuestion, "Feasibility question")}
                    className="px-2 py-0.5 rounded border text-[10px] flex items-center gap-1 shrink-0"
                    style={{ borderColor: "var(--rule-strong)" }}
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Question</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
