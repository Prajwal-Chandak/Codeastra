import { AlertTriangle, Check, HelpCircle, RotateCcw } from "lucide-react";
import type { ConflictResolutionAction } from "../engine/contradictions";
import type { CrossMessageConflict } from "../engine/types";

interface ConflictResolutionPanelProps {
  conflicts: CrossMessageConflict[];
  readOnly: boolean;
  onResolveConflict: (conflictId: string, action: ConflictResolutionAction) => void;
}

export function ConflictResolutionPanel({
  conflicts,
  readOnly,
  onResolveConflict,
}: ConflictResolutionPanelProps) {
  if (conflicts.length === 0) return null;

  const unresolvedCount = conflicts.filter((c) => c.resolutionStatus === "unresolved").length;

  return (
    <div
      className="studio-panel p-4 space-y-3"
      style={{ borderColor: unresolvedCount > 0 ? "var(--vermilion)" : "var(--rule)" }}
      aria-label="Cross-Message Conflict Resolution"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="w-4 h-4 shrink-0"
            style={{ color: unresolvedCount > 0 ? "var(--vermilion)" : "var(--teal)" }}
            aria-hidden="true"
          />
          <div>
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Cross-Message Contradictions ({unresolvedCount} open / {conflicts.length} total)
            </h3>
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Follow-up client messages conflicting with earlier messages are never silently overwritten.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {conflicts.map((conflict) => {
          const isResolved = conflict.resolutionStatus !== "unresolved";
          return (
            <div
              key={conflict.id}
              className="p-3 rounded border space-y-2.5 text-xs"
              style={{
                backgroundColor: "var(--paper-bg)",
                borderColor: isResolved ? "var(--rule)" : "var(--vermilion)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="px-2 py-0.5 rounded border text-[10px] font-mono-code uppercase"
                  style={{
                    borderColor: isResolved ? "var(--teal)" : "var(--vermilion)",
                    color: isResolved ? "var(--teal)" : "var(--vermilion)",
                  }}
                >
                  {conflict.relationKind.replace(/_/g, " ")}
                </span>
                <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  Status: {conflict.resolutionStatus.replace(/_/g, " ")}
                </span>
              </div>

              <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                {conflict.explanation}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div
                  className="p-2.5 rounded border space-y-1"
                  style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                >
                  <div className="text-[10px] font-mono-code uppercase" style={{ color: "var(--ink-muted)" }}>
                    Prior Message ({conflict.originalSourceId})
                  </div>
                  <div className="font-medium">{conflict.originalStatement}</div>
                  {conflict.originalQuote && (
                    <div className="font-serif-paper italic text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                      "{conflict.originalQuote}"
                    </div>
                  )}
                </div>

                <div
                  className="p-2.5 rounded border space-y-1"
                  style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
                >
                  <div className="text-[10px] font-mono-code uppercase" style={{ color: "var(--ink-muted)" }}>
                    Follow-Up Reply ({conflict.replySourceId})
                  </div>
                  <div className="font-medium">{conflict.proposedStatement}</div>
                  <div className="font-serif-paper italic text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                    "{conflict.replyQuote}"
                  </div>
                </div>
              </div>

              {!readOnly && !isResolved && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onResolveConflict(conflict.id, "accept_replacement")}
                    className="px-2.5 py-1.5 rounded border text-xs font-semibold flex items-center gap-1 interactive-chip"
                    style={{
                      backgroundColor: "var(--teal-soft)",
                      borderColor: "var(--teal)",
                      color: "var(--teal)",
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Accept Replacement (Supersede Prior)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveConflict(conflict.id, "keep_original")}
                    className="px-2.5 py-1.5 rounded border text-xs font-medium flex items-center gap-1 interactive-chip"
                    style={{ borderColor: "var(--rule-strong)", color: "var(--ink)" }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Keep Original</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveConflict(conflict.id, "request_clarification")}
                    className="px-2.5 py-1.5 rounded border text-xs font-medium flex items-center gap-1 interactive-chip"
                    style={{
                      backgroundColor: "var(--amber-soft)",
                      borderColor: "var(--amber)",
                      color: "var(--amber)",
                    }}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Flag Clarification Needed</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
