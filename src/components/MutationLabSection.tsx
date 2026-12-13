import { AlertTriangle, CheckCircle2, Copy, FlaskConical, HelpCircle, PlusCircle } from "lucide-react";
import { useState } from "react";
import type { MutationCaseResult, MutationLabReport, RequirementRecord } from "../engine/types";

interface MutationLabSectionProps {
  records: RequirementRecord[];
  selectedTargetId: string;
  onChangeSelectedTargetId: (id: string) => void;
  report: MutationLabReport;
  readOnly: boolean;
  onAddSuggestedDoD: (item: MutationCaseResult) => void;
  onCopyText: (content: string, label: string) => void;
}

export function MutationLabSection({
  records,
  selectedTargetId,
  onChangeSelectedTargetId,
  report,
  readOnly,
  onAddSuggestedDoD,
  onCopyText,
}: MutationLabSectionProps) {
  const [filterClass, setFilterClass] = useState<"all" | "contradicted" | "allowed" | "undetermined" | "gaps">("all");
  const activeRecords = records.filter((r) => r.status !== "missing" && !r.superseded_by);

  const visibleCases = report.results.filter((c) => {
    if (filterClass === "gaps") return c.acceptanceCoverageGap;
    if (filterClass === "all") return true;
    return c.classification === filterClass;
  });

  const badgeStyle = (cls: MutationCaseResult["classification"]) => {
    if (cls === "contradicted") return { border: "var(--teal)", color: "var(--teal)", bg: "var(--teal-soft)", label: "CONTRADICTED" };
    if (cls === "allowed") return { border: "var(--amber)", color: "var(--amber)", bg: "var(--amber-soft)", label: "ALLOWED" };
    return { border: "var(--rule-strong)", color: "var(--ink-secondary)", bg: "var(--paper-bg)", label: "UNDETERMINED" };
  };

  const renderChangedWordDiff = (original: string, mutated: string) => {
    const origWords = original.split(/\s+/);
    const mutWords = mutated.split(/\s+/);
    const origSet = new Set(origWords.map((w) => w.toLowerCase()));
    return mutWords.map((w, idx) => {
      const changed = !origSet.has(w.toLowerCase());
      return (
        <span key={idx} className={changed ? "diff-mark-new" : undefined}>
          {w}{idx < mutWords.length - 1 ? " " : ""}
        </span>
      );
    });
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
              <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider">
                Requirement Mutation Laboratory
              </h2>
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--ink-muted)" }}>
              Applies 11 semantic &amp; boundary mutation operators (negation reversals, quantities, actor swaps, permission &amp; condition changes) to detect ambiguity and Acceptance Test gaps. Mutations never alter confirmed scope.
            </p>
          </div>
        </div>

        {/* Scope Selector & Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: "var(--rule)" }}>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="mutation-target-select" className="font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Scope target:
            </label>
            <select
              id="mutation-target-select"
              value={selectedTargetId}
              onChange={(e) => onChangeSelectedTargetId(e.target.value)}
              className="px-2.5 py-1.5 rounded border text-xs"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
            >
              <option value="all">Bounded Project Run (up to 8 active items)</option>
              {activeRecords.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.id}: {r.statement.slice(0, 48)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1 text-[11px]">
            {(
              [
                { id: "all", label: `All (${report.evaluatedCount})` },
                { id: "gaps", label: `DoD Gaps (${report.coverageGapCount})` },
                { id: "contradicted", label: `Contradicted (${report.contradictedCount})` },
                { id: "undetermined", label: `Undetermined (${report.undeterminedCount})` },
                { id: "allowed", label: `Allowed (${report.allowedCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterClass(opt.id)}
                className="px-2 py-1 rounded border font-medium"
                style={{
                  borderColor: filterClass === opt.id ? "var(--teal)" : "var(--rule)",
                  backgroundColor: filterClass === opt.id ? "var(--teal-soft)" : "var(--paper-bg)",
                  color: filterClass === opt.id ? "var(--teal)" : "var(--ink-secondary)",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Metrics & Honest Disclaimer */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t text-xs" style={{ borderColor: "var(--rule)" }}>
          <div>
            <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Evaluated Mutants</div>
            <div className="font-mono-code font-bold">{report.evaluatedCount}</div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Evaluated DoD Guard Rate</div>
            <div className="font-mono-code font-bold" style={{ color: "var(--teal)" }}>
              {report.evaluatedDetectionRatePct !== null ? `${report.evaluatedDetectionRatePct}%` : "N/A"}
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>DoD Coverage Gaps</div>
            <div className="font-mono-code font-bold" style={{ color: report.coverageGapCount > 0 ? "var(--vermilion)" : "var(--teal)" }}>
              {report.coverageGapCount}
            </div>
          </div>
          <div>
            <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Unresolved / Ambiguous</div>
            <div className="font-mono-code font-bold" style={{ color: "var(--amber)" }}>
              {report.undeterminedCount + report.allowedCount}
            </div>
          </div>
        </div>

        <p className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
          Disclaimer: {report.coverageDisclaimer}
        </p>
      </div>

      {/* Evaluated Mutation Cases */}
      <div className="space-y-2.5">
        {visibleCases.length === 0 ? (
          <div className="studio-panel p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
            No evaluated mutation cases match the selected filter.
          </div>
        ) : (
          visibleCases.map((mc) => {
            const st = badgeStyle(mc.classification);
            return (
              <div
                key={mc.id}
                className="studio-panel p-3.5 space-y-2 text-xs"
                style={{ borderLeft: `3px solid ${st.border}` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="px-1.5 py-0.5 rounded border text-[10px] font-mono-code font-bold"
                      style={{ borderColor: st.border, color: st.color, backgroundColor: st.bg }}
                    >
                      {st.label}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded border text-[10px] font-mono-code"
                      style={{ borderColor: "var(--rule)", color: "var(--ink-secondary)" }}
                    >
                      {mc.operatorLabel}
                    </span>
                    {mc.acceptanceCoverageGap && (
                      <span
                        className="px-1.5 py-0.5 rounded border text-[10px] font-mono-code font-bold flex items-center gap-1"
                        style={{ borderColor: "var(--vermilion)", color: "var(--vermilion)", backgroundColor: "var(--vermilion-soft)" }}
                      >
                        <AlertTriangle className="w-3 h-3" />
                        <span>DOD COVERAGE GAP</span>
                      </span>
                    )}
                  </div>
                  <span className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    #{mc.requirementId} ({mc.originalStatus})
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="p-2 rounded border" style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}>
                    <div className="text-[10px] font-mono-code uppercase" style={{ color: "var(--ink-muted)" }}>
                      Original Requirement
                    </div>
                    <div className="font-medium mt-0.5">{mc.originalStatement}</div>
                    {mc.supportingEvidence && (
                      <div className="font-serif-paper italic text-[11px] mt-0.5" style={{ color: "var(--ink-secondary)" }}>
                        "{mc.supportingEvidence}"
                      </div>
                    )}
                  </div>
                  <div className="p-2.5 rounded border" style={{ backgroundColor: "var(--paper-bg)", borderColor: st.border }}>
                    <div className="text-[10px] font-mono-code uppercase" style={{ color: st.color }}>
                      Mutated Interpretation (Changed wording highlighted)
                    </div>
                    <div className="font-medium mt-0.5 leading-relaxed">
                      {renderChangedWordDiff(mc.originalStatement, mc.mutatedInterpretation)}
                    </div>
                  </div>
                </div>

                <p className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  {mc.explanation}
                </p>

                {mc.gapExplanation && (
                  <div className="text-[11px] font-medium" style={{ color: "var(--vermilion)" }}>
                    {mc.gapExplanation}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {mc.clarificationSuggestion && (
                    <button
                      type="button"
                      onClick={() => onCopyText(mc.clarificationSuggestion!, "Mutation clarification")}
                      className="px-2.5 py-1 rounded border text-[11px] flex items-center gap-1 interactive-chip"
                      style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
                    >
                      <HelpCircle className="w-3 h-3" />
                      <span>Copy clarification: &ldquo;{mc.clarificationSuggestion}&rdquo;</span>
                      <Copy className="w-3 h-3 ml-1" />
                    </button>
                  )}

                  {!readOnly && mc.acceptanceCoverageGap && mc.suggestedDoD && (
                    <button
                      type="button"
                      onClick={() => onAddSuggestedDoD(mc)}
                      className="px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 interactive-chip"
                      style={{ borderColor: "var(--teal)", backgroundColor: "var(--teal-soft)", color: "var(--teal)" }}
                    >
                      <PlusCircle className="w-3 h-3" />
                      <span>Propose Guarding DoD Check</span>
                    </button>
                  )}

                  {!mc.acceptanceCoverageGap && mc.classification === "contradicted" && (
                    <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: "var(--teal)" }}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Covered by active/approved DoD criterion</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
