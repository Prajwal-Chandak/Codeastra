import { ShieldAlert, X } from "lucide-react";
import { BREAK_ME_PRESETS, type BreakMePreset } from "../engine/breakme";

interface BreakMePanelProps {
  open: boolean;
  onClose: () => void;
  onRunPreset: (preset: BreakMePreset) => void;
}

export function BreakMePanel({ open, onClose, onRunPreset }: BreakMePanelProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Break Me Adversarial Presets"
    >
      <div
        className="w-full max-w-xl rounded-lg border p-5 shadow-xl space-y-3.5 max-h-[90vh] overflow-y-auto"
        style={{
          backgroundColor: "var(--paper-bg)",
          borderColor: "var(--vermilion)",
          color: "var(--ink)",
        }}
      >
        <div className="flex items-center justify-between pb-2.5 border-b" style={{ borderColor: "var(--rule)" }}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" style={{ color: "var(--vermilion)" }} aria-hidden="true" />
            <h2 className="text-sm font-mono-code font-bold uppercase tracking-wider">
              Break Me — 5 Adversarial Stress Tests
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Break Me panel"
            className="touch-target p-2 rounded border"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
          One click loads an adversarial request (or simulated bad AI extraction) and runs it
          through the Evidence Gates. Inspect the Gate Receipt to verify what was blocked.
        </p>

        <div className="space-y-2.5">
          {BREAK_ME_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="p-3 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--paper-elevated)",
                borderColor: "var(--rule-strong)",
              }}
            >
              <div className="space-y-1">
                <div className="text-xs font-bold">{preset.title}</div>
                <div className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                  {preset.description}
                </div>
                <div
                  className="text-[11px] font-serif-paper italic"
                  style={{ color: "var(--ink-muted)" }}
                >
                  &ldquo;{preset.text}&rdquo;
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRunPreset(preset)}
                className="touch-target px-3.5 py-2 rounded text-xs font-semibold text-white shrink-0"
                style={{ backgroundColor: "var(--vermilion)" }}
              >
                Run attack
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
