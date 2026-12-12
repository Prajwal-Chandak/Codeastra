import { Check, PauseCircle, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { AcceptanceCondition, QuarantinedRecord, RequirementRecord } from "../engine/types";
import { EvidencePassportPanel } from "./EvidencePassportPanel";
import { StatusStamp, type StampKind } from "./StatusStamp";

interface RightInspectorPaneProps {
  selectedRecord: RequirementRecord | null;
  quarantined: QuarantinedRecord[];
  acceptanceConditions: AcceptanceCondition[];
  readOnly: boolean;
  onConfirmRecord: (id: string) => void;
  onHoldRecord: (id: string) => void;
  onClose: () => void;
}

function getStampKind(rec: RequirementRecord): StampKind {
  if (rec.polarity === "excluded") return "EXCLUDED";
  if (rec.status === "confirmed") return "CONFIRMED";
  if (rec.status === "missing") return "MISSING";
  return "UNCLEAR";
}

export function RightInspectorPane({
  selectedRecord,
  quarantined,
  acceptanceConditions,
  readOnly,
  onConfirmRecord,
  onHoldRecord,
  onClose,
}: RightInspectorPaneProps) {
  return (
    <aside
      className="studio-panel p-4 space-y-4 lg:sticky lg:top-16 animate-fade-in"
      aria-label="Contextual evidence inspector"
    >
      <div
        className="flex items-center justify-between gap-2 pb-2.5 border-b"
        style={{ borderColor: "var(--rule)" }}
      >
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider">
            Inspector
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse right inspector"
          className="p-1 rounded hover:opacity-80"
          style={{ color: "var(--ink-muted)" }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {!selectedRecord ? (
        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
          Select any requirement row or source highlight to inspect its verbatim quotation,
          deterministic gate status, and revision log.
        </p>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusStamp kind={getStampKind(selectedRecord)} compact />
            <span className="font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
              {selectedRecord.category}
            </span>
          </div>

          <p className="text-sm font-medium leading-snug" style={{ color: "var(--ink)" }}>
            {selectedRecord.statement}
          </p>

          <EvidencePassportPanel
            record={selectedRecord}
            acceptanceConditions={acceptanceConditions}
            compact
          />

          {!readOnly && (
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onConfirmRecord(selectedRecord.id)}
                className="flex-1 px-2.5 py-1.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1 interactive-chip"
                style={{
                  backgroundColor: "var(--teal-soft)",
                  borderColor: "var(--teal)",
                  color: "var(--teal)",
                }}
              >
                <Check className="w-3 h-3" />
                <span>
                  {selectedRecord.user_edited || selectedRecord.provenance === "builder_proposed"
                    ? "Builder Approve"
                    : "Confirm"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onHoldRecord(selectedRecord.id)}
                className="px-2.5 py-1.5 rounded border text-[11px] font-semibold flex items-center justify-center gap-1 interactive-chip"
                style={{
                  backgroundColor: "var(--amber-soft)",
                  borderColor: "var(--amber)",
                  color: "var(--amber)",
                }}
              >
                <PauseCircle className="w-3 h-3" />
                <span>Hold</span>
              </button>
            </div>
          )}
        </div>
      )}

      {quarantined.length > 0 && (
        <div
          className="pt-3 border-t space-y-1.5 text-xs"
          style={{ borderColor: "var(--rule)" }}
        >
          <div className="flex items-center gap-1.5 font-mono-code text-[11px] font-semibold" style={{ color: "var(--vermilion)" }}>
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quarantined Claims ({quarantined.length})</span>
          </div>
          {quarantined.slice(0, 3).map((q, idx) => (
            <div
              key={`${q.record.id}_${idx}`}
              className="p-2 rounded border text-[11px]"
              style={{ borderColor: "var(--vermilion)", backgroundColor: "var(--vermilion-soft)" }}
            >
              <div className="font-medium truncate">{q.record.statement}</div>
              <div className="font-mono-code text-[10px]" style={{ color: "var(--vermilion)" }}>
                {q.reason}
              </div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
