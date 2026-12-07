import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import {
  BREAK_ME_PRESETS,
  evaluateBreakMeReliabilitySuite,
  type BreakMePreset,
} from "../engine/breakme";
import type { QuarantinedRecord } from "../engine/types";
import { StatusStamp } from "./StatusStamp";

interface ReliabilitySectionProps {
  quarantined: QuarantinedRecord[];
  simulateHallucination: boolean;
  onToggleSimulateHallucination: (val: boolean) => void;
  onRunPreset: (preset: BreakMePreset) => void;
}

export function ReliabilitySection({
  quarantined,
  simulateHallucination,
  onToggleSimulateHallucination,
  onRunPreset,
}: ReliabilitySectionProps) {
  const [tab, setTab] = useState<"quarantine" | "attacks" | "matrix">("quarantine");
  const suiteResults = useMemo(() => evaluateBreakMeReliabilitySuite(), []);
  const passedCount = suiteResults.filter((r) => r.passed).length;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="studio-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" style={{ color: "var(--vermilion)" }} aria-hidden="true" />
            <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Reliability Lab &amp; Gate Quarantine
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: "quarantine" as const, label: `Gate Receipt (${quarantined.length})` },
              { id: "attacks" as const, label: `Adversarial Attacks (${BREAK_ME_PRESETS.length})` },
              { id: "matrix" as const, label: `Live Pipeline Matrix (${passedCount}/${suiteResults.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="px-2.5 py-1 rounded border font-medium"
                style={{
                  backgroundColor: tab === item.id ? "var(--ink)" : "var(--paper-bg)",
                  color: tab === item.id ? "var(--desk-bg)" : "var(--ink-secondary)",
                  borderColor: tab === item.id ? "var(--ink)" : "var(--rule)",
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <label
          className="flex items-start gap-2.5 p-2.5 rounded border text-xs cursor-pointer"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)" }}
        >
          <input
            type="checkbox"
            checked={simulateHallucination}
            onChange={(e) => onToggleSimulateHallucination(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-red-500"
          />
          <div>
            <div className="font-semibold">Simulate AI hallucination injection</div>
            <div style={{ color: "var(--ink-muted)" }}>
              Injects a fake candidate (&ldquo;Five responsive pages with custom SEO&rdquo;) to demonstrate Gate 1 quarantine live.
            </div>
          </div>
        </label>
      </div>

      {tab === "quarantine" && (
        <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
          {quarantined.length === 0 ? (
            <div className="p-5 text-xs text-center" style={{ color: "var(--ink-muted)" }}>
              No candidate claims were quarantined on the current input. Toggle hallucination injection above or run an adversarial preset to inspect Gate blocking.
            </div>
          ) : (
            quarantined.map((q, idx) => (
              <div key={`${q.record.id}_${idx}`} className="p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <StatusStamp kind="BLOCKED" compact />
                  <span className="font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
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
                  Blocked reason: {q.reason}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "attacks" && (
        <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
          {BREAK_ME_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{preset.title}</span>
                  <span
                    className="text-[10px] font-mono-code px-1.5 py-0.5 rounded border"
                    style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
                  >
                    {preset.sourceLabel}
                  </span>
                </div>
                <div style={{ color: "var(--ink-secondary)" }}>{preset.description}</div>
                <div className="font-serif-paper italic text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  &ldquo;{preset.text}&rdquo;
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRunPreset(preset)}
                className="touch-target px-3 py-1.5 rounded text-xs font-semibold text-white shrink-0"
                style={{ backgroundColor: "var(--vermilion-solid)" }}
              >
                Run attack
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "matrix" && (
        <div className="studio-panel divide-y" style={{ borderColor: "var(--rule)" }}>
          {suiteResults.map((res) => (
            <div key={res.id} className="p-3.5 text-xs space-y-1">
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
              <div className="font-mono-code text-[11px]" style={{ color: res.passed ? "var(--teal)" : "var(--vermilion)" }}>
                {res.reason}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
