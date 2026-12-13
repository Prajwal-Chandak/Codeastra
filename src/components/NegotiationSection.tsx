import { AlertTriangle, CheckCircle2, Copy, Scale } from "lucide-react";
import { useState } from "react";
import type { NegotiationPackage, PackageTierId, RequirementRecord } from "../engine/types";

interface NegotiationSectionProps {
  packages: NegotiationPackage[];
  records: RequirementRecord[];
  readOnly: boolean;
  onMoveRequirement: (
    packageId: PackageTierId,
    requirementId: string,
    targetBucket: "included" | "optional" | "deferred"
  ) => void;
  onRenamePackage: (packageId: PackageTierId, newName: string) => void;
  onToggleApprovePackage: (packageId: PackageTierId) => void;
  onCopyText: (content: string, label: string) => void;
}

export function NegotiationSection({
  packages,
  records,
  readOnly,
  onMoveRequirement,
  onRenamePackage,
  onToggleApprovePackage,
  onCopyText,
}: NegotiationSectionProps) {
  const [selectedPkgId, setSelectedPkgId] = useState<PackageTierId>("balanced_delivery");
  const recMap = new Map(records.map((r) => [r.id, r]));
  const selectedPkg = packages.find((p) => p.id === selectedPkgId) ?? packages[0];

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="studio-panel p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Scale className="w-4 h-4" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider">
              Scope Negotiation Studio (Proposed Delivery Packages)
            </h2>
          </div>
          <span
            className="px-2 py-0.5 rounded border text-[10px] font-mono-code uppercase"
            style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
          >
            Separate from Confirmed Scope until approved
          </span>
        </div>
        <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
          Compare delivery priorities cleanly without fabricating prices or timelines. Moving a confirmed mandatory item to Deferred explicitly flags that client approval is required.
        </p>
      </div>

      {/* 3 Package Cards Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {packages.map((pkg) => {
          const isSel = pkg.id === selectedPkg?.id;
          return (
            <div
              key={pkg.id}
              onClick={() => setSelectedPkgId(pkg.id)}
              className="studio-panel p-3.5 space-y-2.5 text-xs cursor-pointer transition-colors min-w-0"
              style={{
                borderColor: isSel ? "var(--teal)" : "var(--rule)",
                backgroundColor: isSel ? "var(--paper-subtle)" : "var(--paper-elevated)",
              }}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <input
                  type="text"
                  value={pkg.name}
                  readOnly={readOnly}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onRenamePackage(pkg.id, e.target.value)}
                  aria-label={`Package name for ${pkg.id}`}
                  className="font-semibold text-sm bg-transparent border-b focus:outline-none min-w-0 flex-1"
                  style={{ borderColor: isSel ? "var(--teal)" : "transparent" }}
                />
                {pkg.approvalRecorded && (
                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--teal)" }} />
                )}
              </div>

              <p className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                {pkg.description}
              </p>

              <div className="grid grid-cols-3 gap-1.5 text-center font-mono-code pt-1 border-t" style={{ borderColor: "var(--rule)" }}>
                <div className="p-1.5 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}>
                  <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Incl.</div>
                  <div className="font-bold" style={{ color: "var(--teal)" }}>{pkg.includedIds.length}</div>
                </div>
                <div className="p-1.5 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}>
                  <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Opt.</div>
                  <div className="font-bold" style={{ color: "var(--amber)" }}>{pkg.optionalIds.length}</div>
                </div>
                <div className="p-1.5 rounded border" style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}>
                  <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>Defer</div>
                  <div className="font-bold">{pkg.deferredIds.length}</div>
                </div>
              </div>

              <div className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                DoD Approved Coverage: {pkg.acceptanceCoverageCount}/{pkg.acceptanceTotalCount} &bull; Open Decisions:{" "}
                {pkg.unresolvedDecisionIds.length}
              </div>

              {pkg.requiresClientApproval && (
                <div
                  className="p-2 rounded border text-[10px] font-semibold flex items-center gap-1.5"
                  style={{ borderColor: "var(--vermilion)", backgroundColor: "var(--vermilion-soft)", color: "var(--vermilion)" }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Defers mandatory/linked scope — requires client approval</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Package Detail & Bucket Controls */}
      {selectedPkg && (
        <div className="studio-panel p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
                Customise Requirements in &ldquo;{selectedPkg.name}&rdquo;
              </h3>
              <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                Move items between Included, Optional, and Deferred to model trade-offs cleanly.
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onToggleApprovePackage(selectedPkg.id)}
                className="px-3 py-1.5 rounded border text-xs font-semibold interactive-chip"
                style={{
                  borderColor: selectedPkg.approvalRecorded ? "var(--teal)" : "var(--rule-strong)",
                  backgroundColor: selectedPkg.approvalRecorded ? "var(--teal-soft)" : "var(--paper-bg)",
                  color: selectedPkg.approvalRecorded ? "var(--teal)" : "var(--ink)",
                }}
              >
                {selectedPkg.approvalRecorded ? "Recorded as Preferred Package" : "Mark Package for Client Sign-off"}
              </button>
            )}
          </div>

          {selectedPkg.mandatoryDependencyWarnings.length > 0 && (
            <div
              className="p-3 rounded border space-y-1 text-xs"
              style={{ borderColor: "var(--vermilion)", backgroundColor: "var(--vermilion-soft)" }}
            >
              <div className="font-semibold" style={{ color: "var(--vermilion)" }}>
                Client Approval Required (Deferred Mandatory / Linked Dependencies):
              </div>
              {selectedPkg.mandatoryDependencyWarnings.map((w) => (
                <div key={w.deferredId} className="text-[11px]">
                  &bull; <strong>{w.statement}</strong>: {w.reason}
                </div>
              ))}
            </div>
          )}

          {/* Requirement Bucket Rows */}
          <div className="divide-y border rounded text-xs" style={{ borderColor: "var(--rule)" }}>
            {[
              ...selectedPkg.includedIds.map((id) => ({ id, role: "included" as const })),
              ...selectedPkg.optionalIds.map((id) => ({ id, role: "optional" as const })),
              ...selectedPkg.deferredIds.map((id) => ({ id, role: "deferred" as const })),
            ].map(({ id, role }) => {
              const rec = recMap.get(id);
              if (!rec) return null;
              return (
                <div key={id} className="p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{rec.statement}</span>
                    <span className="ml-2 text-[10px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                      [{rec.status} &bull; #{rec.id}]
                    </span>
                  </div>
                  {!readOnly && (
                    <div className="flex gap-1">
                      {(["included", "optional", "deferred"] as const).map((target) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => onMoveRequirement(selectedPkg.id, id, target)}
                          className="px-2 py-0.5 rounded border text-[10px] capitalize"
                          style={{
                            borderColor: role === target ? "var(--teal)" : "var(--rule)",
                            backgroundColor: role === target ? "var(--teal-soft)" : "transparent",
                            color: role === target ? "var(--teal)" : "var(--ink-muted)",
                          }}
                        >
                          {target}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Constraints & Trade-offs */}
          {selectedPkg.relevantConstraints.length > 0 && (
            <div className="text-[11px] space-y-1" style={{ color: "var(--ink-secondary)" }}>
              <div className="font-mono-code uppercase font-semibold">Active Exclusions &amp; Constraints Respected:</div>
              {selectedPkg.relevantConstraints.map((c, idx) => (
                <div key={idx}>&bull; {c}</div>
              ))}
            </div>
          )}

          {/* Client-Ready Negotiation Message */}
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--rule)" }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono-code font-semibold">Copy-Ready Client Negotiation Message</span>
              <button
                type="button"
                onClick={() => onCopyText(selectedPkg.negotiationMessage, `${selectedPkg.name} message`)}
                className="px-2.5 py-1 rounded text-xs font-semibold btn-mint-primary flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Negotiation Message</span>
              </button>
            </div>
            <pre
              className="p-3 rounded border text-xs whitespace-pre-wrap font-sans leading-relaxed"
              style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
            >
              {selectedPkg.negotiationMessage}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
