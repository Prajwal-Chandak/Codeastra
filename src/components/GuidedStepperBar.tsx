import { ArrowRight, CheckCircle2, Compass } from "lucide-react";

export type GuidedStepSection =
  | "evidence"
  | "scope"
  | "questions"
  | "acceptance"
  | "brief";

interface GuidedStepperBarProps {
  activeSection: string;
  nextBestAction: { label: string; section: "evidence" | "stress" | "mutations" | "scope" | "questions" | "acceptance" | "negotiation" | "brief" | "blast" | "reliability" };
  unresolvedConflictCount: number;
  quarantinedCount: number;
  openQuestionsCount: number;
  pendingDoDCount: number;
  onSelectSection: (sec: "overview" | "evidence" | "stress" | "mutations" | "scope" | "questions" | "acceptance" | "negotiation" | "brief" | "blast" | "reliability") => void;
}

const STEPS: Array<{ id: GuidedStepSection; step: number; label: string; hint: string }> = [
  { id: "evidence", step: 1, label: "Review Extracted Scope", hint: "Check quotes & resolve contradictions" },
  { id: "scope", step: 2, label: "Compare Ambiguous Choices", hint: "Preview A vs B options safely" },
  { id: "questions", step: 3, label: "Pick Client Questions", hint: "Send top questions & record answers" },
  { id: "acceptance", step: 4, label: "Approve Handover Checks", hint: "Confirm what 'done' means" },
  { id: "brief", step: 5, label: "Export Verified Brief", hint: "Copy brief & SHA-256 proof" },
];

export function GuidedStepperBar({
  activeSection,
  nextBestAction,
  unresolvedConflictCount,
  quarantinedCount,
  openQuestionsCount,
  pendingDoDCount,
  onSelectSection,
}: GuidedStepperBarProps) {
  const activeStepIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.id === activeSection)
  );

  return (
    <div
      className="no-print border-b px-3 sm:px-5 py-2.5 space-y-2"
      style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      aria-label="Guided 5-step scope review flow"
    >
      <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
        {/* 5-Step Progress Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1 min-w-0">
          {STEPS.map((st) => {
            const isCurrent = activeSection === st.id;
            const isDone =
              (st.id === "evidence" && unresolvedConflictCount === 0 && quarantinedCount === 0 && activeStepIdx > 0) ||
              (st.id === "questions" && openQuestionsCount === 0 && activeStepIdx > 2) ||
              (st.id === "acceptance" && pendingDoDCount === 0 && activeStepIdx > 3);

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectSection(st.id)}
                title={st.hint}
                className="shrink-0 px-2.5 py-1 rounded border text-xs flex items-center gap-1.5 interactive-chip"
                style={{
                  borderColor: isCurrent ? "var(--teal)" : "var(--rule)",
                  backgroundColor: isCurrent ? "var(--teal-soft)" : "var(--paper-bg)",
                  color: isCurrent ? "var(--teal)" : "var(--ink-secondary)",
                }}
              >
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
                ) : (
                  <span className="font-mono-code text-[10px] font-bold">{st.step}.</span>
                )}
                <span className="font-medium whitespace-nowrap">{st.label}</span>
              </button>
            );
          })}
        </div>

        {/* Next Best Action Pill + Direct Blast Radius Shortcut */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSection(nextBestAction.section)}
            className="px-2.5 py-1 rounded border text-xs font-semibold flex items-center gap-1.5 interactive-chip"
            style={{
              backgroundColor: "var(--amber-soft)",
              borderColor: "var(--amber)",
              color: "var(--amber)",
            }}
            title="Jump to recommended next workspace action"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[230px]">Next: {nextBestAction.label}</span>
            <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onSelectSection("blast")}
            className="px-2.5 py-1 rounded border text-[11px] font-mono-code interactive-chip hidden md:inline-flex"
            style={{
              borderColor: activeSection === "blast" ? "var(--teal)" : "var(--rule)",
              color: activeSection === "blast" ? "var(--teal)" : "var(--ink-muted)",
            }}
          >
            Blast Radius
          </button>
        </div>
      </div>
    </div>
  );
}
