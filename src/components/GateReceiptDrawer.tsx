import { ShieldAlert, X } from "lucide-react";
import type { QuarantinedRecord } from "../engine/types";
import { StatusStamp } from "./StatusStamp";

interface GateReceiptDrawerProps {
  open: boolean;
  onClose: () => void;
  quarantined: QuarantinedRecord[];
  simulateHallucination: boolean;
  onToggleSimulateHallucination: (val: boolean) => void;
}

export function GateReceiptDrawer({
  open,
  onClose,
  quarantined,
  simulateHallucination,
  onToggleSimulateHallucination,
}: GateReceiptDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Gate Receipt — Blocked Claims"
    >
      <div
        className="w-full max-w-md h-full overflow-y-auto p-5 border-l space-y-4 animate-drawer-in"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule)",
          color: "var(--ink)",
          boxShadow: "var(--shadow-modal)",
        }}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--rule)" }}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" style={{ color: "var(--vermilion)" }} aria-hidden="true" />
            <h2 className="text-sm font-mono-code font-bold uppercase tracking-wider">
              Gate Receipt ({quarantined.length} Blocked)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gate Receipt"
            className="touch-target p-2 rounded border"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
          Proof of zero silent guessing: every candidate claim that fails exact quote verification,
          negation/modality checks, or schema guards is logged here and kept out of your confirmed brief.
        </p>

        {/* Simulate AI Hallucination Toggle */}
        <label
          className="flex items-start gap-2.5 p-3 rounded border text-xs cursor-pointer"
          style={{
            backgroundColor: "var(--paper-elevated)",
            borderColor: "var(--vermilion)",
          }}
        >
          <input
            type="checkbox"
            checked={simulateHallucination}
            onChange={(e) => onToggleSimulateHallucination(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-red-600"
          />
          <div>
            <div className="font-semibold">Simulate AI hallucination</div>
            <div style={{ color: "var(--ink-muted)" }}>
              Injects a fake candidate (&ldquo;Five responsive pages with custom SEO&rdquo;) with a
              fabricated quote to demonstrate Gate 1 blocking it live.
            </div>
          </div>
        </label>

        {quarantined.length === 0 ? (
          <div
            className="p-4 rounded border text-xs text-center"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule)",
              color: "var(--ink-muted)",
            }}
          >
            No claims were blocked on this run. Toggle &ldquo;Simulate AI hallucination&rdquo; above
            or run a &ldquo;Break me&rdquo; preset to inspect Gate 1 &amp; 2 quarantine behavior.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {quarantined.map((q, idx) => (
              <li
                key={`${q.record.id}_${idx}`}
                className="p-3 rounded border space-y-1.5 text-xs"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--vermilion)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusStamp kind="BLOCKED" compact />
                  <span className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    {q.record.category}
                  </span>
                </div>
                <div className="font-semibold">{q.record.statement}</div>
                {q.record.source_quote && (
                  <div className="font-serif-paper italic" style={{ color: "var(--ink-secondary)" }}>
                    Claimed quote: &ldquo;{q.record.source_quote}&rdquo;
                  </div>
                )}
                <div className="font-mono-code text-[11px]" style={{ color: "var(--vermilion)" }}>
                  Reason: {q.reason}
                </div>
                {q.occurrences && (
                  <div className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                    Occurrences: {q.occurrences.map((o) => `[${o[0]}..${o[1]}]`).join(", ")}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
