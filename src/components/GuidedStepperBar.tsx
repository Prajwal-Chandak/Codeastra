import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles } from "lucide-react";

type AnyStudioSection =
  | "overview"
  | "evidence"
  | "stress"
  | "mutations"
  | "scope"
  | "questions"
  | "acceptance"
  | "negotiation"
  | "brief"
  | "blast"
  | "reliability";

export interface GuidedStageDef {
  step: number;
  id: "stage1" | "stage2" | "stage3" | "stage4" | "stage5" | "stage6";
  primarySection: AnyStudioSection;
  sections: AnyStudioSection[];
  title: string;
  shortLabel: string;
  explanation: string;
  primaryCta: string;
  subTools?: Array<{ id: AnyStudioSection; label: string }>;
}

export const GUIDED_STAGES: GuidedStageDef[] = [
  {
    step: 1,
    id: "stage1",
    primarySection: "overview",
    sections: ["overview"],
    title: "Tell us about your project",
    shortLabel: "1. Project Summary",
    explanation:
      "Review how ready your request is right now, see what information is confirmed or missing, and inspect saved versions.",
    primaryCta: "Inspect what we understood",
  },
  {
    step: 2,
    id: "stage2",
    primarySection: "evidence",
    sections: ["evidence"],
    title: "See what we understood",
    shortLabel: "2. Understood Scope",
    explanation:
      "Check every requirement against exact words from your message. Approve, refine, or pause uncertain items without guessing.",
    primaryCta: "Look for potential problems",
  },
  {
    step: 3,
    id: "stage3",
    primarySection: "scope",
    sections: ["scope", "stress", "mutations", "reliability"],
    title: "Find potential problems",
    shortLabel: "3. Potential Problems",
    explanation:
      "Spot ambiguous features that could double work, check timeline/budget clashes, test brittle wording, and review blocked claims.",
    primaryCta: "Find best questions to ask",
    subTools: [
      { id: "scope", label: "Ambiguous Choices" },
      { id: "stress", label: "Feasibility Risks" },
      { id: "mutations", label: "Test Requirements" },
      { id: "reliability", label: "Needs Verification" },
    ],
  },
  {
    step: 4,
    id: "stage4",
    primarySection: "questions",
    sections: ["questions"],
    title: "Resolve important questions",
    shortLabel: "4. Important Questions",
    explanation:
      "BriefReady picks the smallest batch of client questions that clears the most uncertainty, ready to copy as a WhatsApp or Email ping.",
    primaryCta: "Plan delivery & checks",
  },
  {
    step: 5,
    id: "stage5",
    primarySection: "acceptance",
    sections: ["acceptance", "negotiation", "blast"],
    title: "Plan your project",
    shortLabel: "5. Plan Project",
    explanation:
      "Approve what 'finished' means for each feature, compare MVP delivery packages, and preview what any late change would affect.",
    primaryCta: "Open verified brief",
    subTools: [
      { id: "acceptance", label: "Launch Checks" },
      { id: "negotiation", label: "Delivery Packages" },
      { id: "blast", label: "See Change Impact" },
    ],
  },
  {
    step: 6,
    id: "stage6",
    primarySection: "brief",
    sections: ["brief"],
    title: "Get your verified brief",
    shortLabel: "6. Verified Brief",
    explanation:
      "Copy or print a clean client-facing project document, switch perspectives by role, or save a portable Project Capsule.",
    primaryCta: "Copy Verified Brief",
  },
];

interface GuidedStepperBarProps {
  activeSection: AnyStudioSection;
  nextBestAction: { label: string; section: AnyStudioSection };
  unresolvedConflictCount: number;
  quarantinedCount: number;
  openQuestionsCount: number;
  pendingDoDCount: number;
  showTourPrompt?: boolean;
  onStartTour?: () => void;
  onDismissTourPrompt?: () => void;
  onSelectSection: (sec: AnyStudioSection) => void;
}

export function GuidedStepperBar({
  activeSection,
  nextBestAction,
  unresolvedConflictCount,
  quarantinedCount,
  openQuestionsCount,
  pendingDoDCount,
  showTourPrompt,
  onStartTour,
  onDismissTourPrompt,
  onSelectSection,
}: GuidedStepperBarProps) {
  const stageIndex = Math.max(
    0,
    GUIDED_STAGES.findIndex((st) => st.sections.includes(activeSection))
  );
  const currentStage = GUIDED_STAGES[stageIndex];
  const prevStage = stageIndex > 0 ? GUIDED_STAGES[stageIndex - 1] : null;
  const nextStage = stageIndex < GUIDED_STAGES.length - 1 ? GUIDED_STAGES[stageIndex + 1] : null;

  return (
    <div
      className="no-print sm:sticky sm:top-[49px] z-20 border-b px-3 sm:px-5 py-2 space-y-2 backdrop-blur-sm"
      style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      aria-label="Guided 6-stage project preparation flow"
    >
      <div className="max-w-[1600px] mx-auto space-y-1.5">
        {/* Optional Non-Blocking First-Time Tour Banner */}
        {showTourPrompt && (
          <div
            className="px-3 py-1.5 rounded border flex flex-wrap items-center justify-between gap-2 text-xs animate-fade-in"
            style={{
              backgroundColor: "var(--teal-soft)",
              borderColor: "var(--teal)",
              color: "var(--ink)",
            }}
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
              <span>First time in BriefReady? Follow these 6 simple stages from left to right.</span>
            </span>
            <div className="flex items-center gap-2">
              {onStartTour && (
                <button
                  type="button"
                  onClick={onStartTour}
                  className="px-2 py-0.5 rounded font-semibold underline"
                  style={{ color: "var(--teal)" }}
                >
                  Take 30s tour
                </button>
              )}
              {onDismissTourPrompt && (
                <button
                  type="button"
                  onClick={onDismissTourPrompt}
                  className="text-[11px] hover:underline"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {/* Top 6-Stage Progress Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1 min-w-0">
            {GUIDED_STAGES.map((st, idx) => {
              const isCurrent = idx === stageIndex;
              const isDone =
                (st.id === "stage1" && stageIndex > 0) ||
                (st.id === "stage2" && unresolvedConflictCount === 0 && stageIndex > 1) ||
                (st.id === "stage3" && quarantinedCount === 0 && stageIndex > 2) ||
                (st.id === "stage4" && openQuestionsCount === 0 && stageIndex > 3) ||
                (st.id === "stage5" && pendingDoDCount === 0 && stageIndex > 4);

              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectSection(st.primarySection)}
                  className="shrink-0 px-2.5 py-1.5 rounded border text-xs flex items-center gap-1.5 interactive-chip"
                  style={{
                    borderColor: isCurrent ? "var(--teal)" : "var(--rule)",
                    backgroundColor: isCurrent ? "var(--teal-soft)" : "var(--paper-bg)",
                    color: isCurrent ? "var(--teal)" : "var(--ink-secondary)",
                    fontWeight: isCurrent ? 600 : 500,
                  }}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
                  ) : null}
                  <span className="whitespace-nowrap">{st.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSelectSection(nextBestAction.section)}
            className="shrink-0 px-2.5 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 interactive-chip"
            style={{
              backgroundColor: "var(--amber-soft)",
              borderColor: "var(--amber)",
              color: "var(--amber)",
            }}
            title="Jump to recommended next step"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[210px]">Suggested: {nextBestAction.label}</span>
          </button>
        </div>

        {/* Active Stage Contextual Header + Sub-tool Tabs + Back / Continue */}
        <div
          key={currentStage.id}
          className="px-3.5 py-2.5 rounded border flex flex-col lg:flex-row lg:items-center justify-between gap-3 animate-stage-enter"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded"
                style={{ backgroundColor: "var(--teal-soft)", color: "var(--teal)" }}
              >
                Stage {currentStage.step} of {GUIDED_STAGES.length}
              </span>
              <h2 className="text-sm font-bold" style={{ color: "var(--ink)" }}>
                {currentStage.title}
              </h2>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {currentStage.explanation}
            </p>
            {currentStage.subTools && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {currentStage.subTools.map((sub) => {
                  const subActive = activeSection === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => onSelectSection(sub.id)}
                      className="px-2.5 py-1 rounded border text-[11px] font-medium interactive-chip"
                      style={{
                        borderColor: subActive ? "var(--teal)" : "var(--rule)",
                        backgroundColor: subActive ? "var(--teal-soft)" : "var(--paper-elevated)",
                        color: subActive ? "var(--teal)" : "var(--ink-secondary)",
                      }}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {prevStage && (
              <button
                type="button"
                onClick={() => onSelectSection(prevStage.primarySection)}
                className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1 interactive-chip"
                style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            {nextStage && (
              <button
                type="button"
                onClick={() => onSelectSection(nextStage.primarySection)}
                className="px-3.5 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1.5"
              >
                <span>Continue: {nextStage.shortLabel.replace(/^\d+\.\s*/, "")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
