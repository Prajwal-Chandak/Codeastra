import { CheckCircle2, ShieldAlert, X, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import {
  BREAK_ME_PRESETS,
  evaluateBreakMeReliabilitySuite,
  type BreakMePreset,
} from "../engine/breakme";

interface BreakMePanelProps {
  open: boolean;
  onClose: () => void;
  onRunPreset: (preset: BreakMePreset) => void;
}

export function BreakMePanel({ open, onClose, onRunPreset }: BreakMePanelProps) {
  const [view, setView] = useState<"presets" | "suite">("presets");
  const suiteResults = useMemo(
    () => (open ? evaluateBreakMeReliabilitySuite() : []),
    [open]
  );
  const passedCount = suiteResults.filter((r) => r.passed).length;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Break Me Adversarial Presets"
    >
      <div
        className="w-full max-w-2xl rounded-2xl border p-5 space-y-3.5 max-h-[90vh] overflow-y-auto animate-modal-pop"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--vermilion)",
          color: "var(--ink)",
          boxShadow: "var(--shadow-modal)",
        }}
      >
        <div className="flex items-center justify-between pb-2.5 border-b" style={{ borderColor: "var(--rule)" }}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" style={{ color: "var(--vermilion)" }} aria-hidden="true" />
            <h2 className="text-sm font-mono-code font-bold uppercase tracking-wider">
              Break Me — Adversarial Reliability Lab ({BREAK_ME_PRESETS.length} Attacks)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Break Me panel"
            className="touch-target p-2 rounded-lg border"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setView("presets")}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border"
              style={{
                backgroundColor: view === "presets" ? "var(--ink)" : "var(--paper-bg)",
                color: view === "presets" ? "var(--paper-elevated)" : "var(--ink)",
                borderColor: "var(--rule-strong)",
              }}
            >
              Interactive Attack Presets ({BREAK_ME_PRESETS.length})
            </button>
            <button
              type="button"
              onClick={() => setView("suite")}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border"
              style={{
                backgroundColor: view === "suite" ? "var(--ink)" : "var(--paper-bg)",
                color: view === "suite" ? "var(--paper-elevated)" : "var(--ink)",
                borderColor: "var(--rule-strong)",
              }}
            >
              Live Reliability Matrix ({passedCount}/{suiteResults.length})
            </button>
          </div>
          <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
            Executes real Evidence Gates live
          </span>
        </div>

        {view === "presets" ? (
          <>
            <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
              Click any attack to inject simulated malicious model output or hostile input through
              the live deterministic Evidence Gates and inspect the Gate Receipt.
            </p>
            <div className="space-y-2.5">
              {BREAK_ME_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    backgroundColor: "var(--paper-bg)",
                    borderColor: "var(--rule-strong)",
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold">{preset.title}</span>
                      <span
                        className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border"
                        style={{ borderColor: "var(--rule-strong)", color: "var(--ink-muted)" }}
                      >
                        {preset.sourceLabel}
                      </span>
                    </div>
                    <div className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                      {preset.description}
                    </div>
                    <div className="text-[11px] font-serif-paper italic" style={{ color: "var(--ink-muted)" }}>
                      &ldquo;{preset.text}&rdquo;
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRunPreset(preset)}
                    className="touch-target px-3.5 py-2 rounded-lg text-xs font-semibold text-white shrink-0"
                    style={{ backgroundColor: "var(--vermilion)" }}
                  >
                    Run attack
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <div
              className="p-2.5 rounded-xl border text-xs flex items-center justify-between"
              style={{
                backgroundColor: passedCount === suiteResults.length ? "var(--teal-soft)" : "var(--vermilion-soft)",
                borderColor: passedCount === suiteResults.length ? "var(--teal)" : "var(--vermilion)",
              }}
            >
              <span className="font-semibold">
                Real Verification Pipeline Run: {passedCount} / {suiteResults.length} cases blocked/verified honestly
              </span>
            </div>
            {suiteResults.map((res) => (
              <div
                key={res.id}
                className="p-3 rounded-xl border text-xs space-y-1"
                style={{
                  backgroundColor: "var(--paper-bg)",
                  borderColor: res.passed ? "var(--rule)" : "var(--vermilion)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {res.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--vermilion)" }} />
                    )}
                    <span>{res.title}</span>
                  </div>
                  <span
                    className="font-mono-code text-[10px] font-bold"
                    style={{ color: res.passed ? "var(--teal)" : "var(--vermilion)" }}
                  >
                    {res.gateVerdict}
                  </span>
                </div>
                <div className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  <strong>Candidate:</strong> {res.candidateSummary}
                </div>
                <div className="text-[11px] font-serif-paper italic" style={{ color: "var(--ink-muted)" }}>
                  <strong>Original evidence:</strong> &ldquo;{res.originalEvidence}&rdquo;
                </div>
                <div className="text-[11px] font-mono-code" style={{ color: res.passed ? "var(--teal)" : "var(--vermilion)" }}>
                  {res.reason}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
