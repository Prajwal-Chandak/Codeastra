import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles, X } from "lucide-react";
import { useState } from "react";

interface ProductTourModalProps {
  open: boolean;
  onClose: () => void;
  onJumpSection: (
    sec: "overview" | "evidence" | "scope" | "questions" | "acceptance" | "brief"
  ) => void;
}

const TOUR_STEPS: Array<{
  title: string;
  body: string;
  section: "overview" | "evidence" | "scope" | "questions" | "acceptance" | "brief";
  highlight: string;
}> = [
  {
    title: "1. Your original message stays untouched",
    body: "The Source Document panel keeps the exact client message highlighted by verification state. Clicking any highlight jumps straight to that item.",
    section: "overview",
    highlight: "Left Source Panel & Margin Notes",
  },
  {
    title: "2. Every requirement is quote-checked",
    body: "Under 'See what we understood', verified items show exact client quotes, while guesses, exclusions, and conditional statements stay clearly separated.",
    section: "evidence",
    highlight: "Evidence Verification & Plain-English Status",
  },
  {
    title: "3. Ask fewer, smarter questions",
    body: "Instead of sending long lists, BriefReady picks the highest-impact client questions and lets you patch their answers back into your brief cleanly.",
    section: "questions",
    highlight: "Question Prioritizer & Client Reply Patcher",
  },
  {
    title: "4. Export a clean, verified client brief",
    body: "Switch between the clean Client Document view and Markdown Editor, download a portable Handover Capsule, or verify the SHA-256 evidence receipt.",
    section: "brief",
    highlight: "Client Document & SHA-256 Proof",
  },
];

export function ProductTourModal({
  open,
  onClose,
  onJumpSection,
}: ProductTourModalProps) {
  const [idx, setIdx] = useState(0);
  if (!open) return null;

  const current = TOUR_STEPS[idx];

  const handleGoToStep = (targetIdx: number) => {
    setIdx(targetIdx);
    onJumpSection(TOUR_STEPS[targetIdx].section);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in no-print"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.55)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-tour-title"
    >
      <div
        className="w-full max-w-md studio-panel p-5 space-y-4 animate-modal-pop"
        style={{ boxShadow: "var(--shadow-modal)" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: "var(--teal)" }} />
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--teal)" }}>
              Quick Tour ({idx + 1} of {TOUR_STEPS.length})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip product tour"
            className="p-1 rounded hover:opacity-75"
            style={{ color: "var(--ink-muted)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <h2 id="product-tour-title" className="text-base font-bold" style={{ color: "var(--ink)" }}>
            {current.title}
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            {current.body}
          </p>
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium"
            style={{ borderColor: "var(--teal)", backgroundColor: "var(--teal-soft)", color: "var(--teal)" }}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Showing: {current.highlight}</span>
          </div>
        </div>

        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--paper-bg)" }}>
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${((idx + 1) / TOUR_STEPS.length) * 100}%`,
              backgroundColor: "var(--teal-solid)",
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded text-xs hover:underline"
            style={{ color: "var(--ink-muted)" }}
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {idx > 0 && (
              <button
                type="button"
                onClick={() => handleGoToStep(idx - 1)}
                className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1 interactive-chip"
                style={{ borderColor: "var(--rule-strong)", color: "var(--ink-secondary)" }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            {idx < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => handleGoToStep(idx + 1)}
                className="px-3.5 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onJumpSection("evidence");
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finish Tour</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
