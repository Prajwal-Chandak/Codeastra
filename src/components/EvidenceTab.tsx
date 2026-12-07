import { Check, Edit3, History, PauseCircle, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { AmbiguityCandidate, QuarantinedRecord, RequirementRecord } from "../engine/types";
import { StatusStamp, type StampKind } from "./StatusStamp";

interface EvidenceTabProps {
  records: RequirementRecord[];
  quarantined: QuarantinedRecord[];
  ambiguities?: AmbiguityCandidate[];
  selectedRecordId: string | null;
  onSelectRecord: (id: string) => void;
  onConfirmRecord: (id: string) => void;
  onHoldRecord: (id: string) => void;
  onEditRecord: (id: string, newStatement: string) => void;
}

function getStampKind(rec: RequirementRecord): StampKind {
  if (rec.polarity === "excluded") return "EXCLUDED";
  if (rec.status === "confirmed") return "CONFIRMED";
  if (rec.status === "missing") return "MISSING";
  return "UNCLEAR";
}

function explainGates(rec: RequirementRecord) {
  const g1 =
    rec.status === "missing"
      ? "Skipped (missing decisions have no client quote)."
      : rec.stale_evidence
      ? `Invalidated — Original quote (${rec.source_id ?? "src_orig"} @${rec.offsets?.[0]}..${rec.offsets?.[1]}) is stale after user edit.`
      : rec.offsets
      ? `Passed (${rec.source_id ?? "src_orig"}) — Exact substring verified at char ${rec.offsets[0]}..${rec.offsets[1]}.`
      : rec.reply_offsets
      ? `Passed (${rec.reply_source_id ?? "src_reply"}) — Reply quote verified at char ${rec.reply_offsets[0]}..${rec.reply_offsets[1]}.`
      : "Unverified — No verbatim span offset anchored.";

  const flagNotes: string[] = [];
  if (rec.polarity === "excluded") flagNotes.push("Negation detected (marked Excluded).");
  if (rec.polarity === "tentative" || rec.flags?.includes("TENTATIVE"))
    flagNotes.push("Tentative wording blocks auto-confirmation.");
  if (rec.flags?.includes("CONDITIONAL"))
    flagNotes.push("Conditional clause requires confirmation.");
  if (rec.flags?.includes("ALTERNATIVE"))
    flagNotes.push("Unresolved A/B alternative.");
  if (rec.flags?.includes("RELATIVE_DATE"))
    flagNotes.push("Relative date/urgency needs exact calendar date.");
  if (rec.flags?.includes("CONTRADICTION"))
    flagNotes.push("Contradicts another statement.");
  if (rec.flags?.includes("UNSUPPORTED_SPECIFICITY"))
    flagNotes.push("Claim adds specifics beyond verbatim quote.");

  const g2 =
    flagNotes.length > 0
      ? flagNotes.join(" ")
      : `Semantic check: ${rec.semantic_support ?? "verified"} — entity, numeric, actor & modality consistent.`;

  const g3 =
    rec.approval_state === "builder_approved"
      ? "Builder-Approved [Awaiting Client] — not counted as client-confirmed evidence."
      : rec.user_edited
      ? "User-edited — Prior client verification cleared; awaiting re-verification."
      : rec.verified
      ? "Client-Confirmed — Eligible for confirmed brief."
      : "Pending human review.";

  const g4 =
    rec.status === "confirmed" && !rec.stale_evidence && !rec.user_edited && rec.provenance !== "builder_proposed"
      ? "Included in Client-Confirmed Brief."
      : "Held outside Client-Confirmed Brief as [To be confirmed].";

  return { g1, g2, g3, g4 };
}

export function EvidenceTab({
  records,
  quarantined,
  ambiguities = [],
  selectedRecordId,
  onSelectRecord,
  onConfirmRecord,
  onHoldRecord,
  onEditRecord,
}: EvidenceTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftStatement, setDraftStatement] = useState("");

  const selectedRecord =
    records.find((r) => r.id === selectedRecordId) ?? records[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Compact Evidence Inspector */}
      {selectedRecord && (
        <div
          className="studio-card rounded-2xl p-4"
          style={{ borderColor: "var(--rule)" }}
          aria-label="Evidence inspector"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="w-4 h-4"
                style={{ color: "var(--teal)" }}
                aria-hidden="true"
              />
              <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider">
                Evidence Inspector
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {selectedRecord.stale_evidence && (
                <span
                  className="text-[10px] font-mono-code font-bold px-2 py-0.5 rounded border"
                  style={{
                    backgroundColor: "var(--vermilion-soft)",
                    borderColor: "var(--vermilion)",
                    color: "var(--vermilion)",
                  }}
                >
                  STALE QUOTE (EDITED)
                </span>
              )}
              <StatusStamp kind={getStampKind(selectedRecord)} compact />
            </div>
          </div>

          <p className="text-sm font-medium mb-2">{selectedRecord.statement}</p>

          <div
            className="grid sm:grid-cols-2 gap-2 text-xs p-2.5 rounded-lg border mb-2"
            style={{
              backgroundColor: "var(--paper-bg)",
              borderColor: "var(--rule)",
            }}
          >
            <div>
              <span className="font-mono-code text-[11px]" style={{ color: "var(--ink-muted)" }}>
                Quote ({selectedRecord.source_id ?? "src_orig"}):{" "}
              </span>
              <span className="font-serif-paper italic">
                {selectedRecord.source_quote ? `"${selectedRecord.source_quote}"` : "None (missing)"}
              </span>
            </div>
            <div className="font-mono-code text-[11px]">
              <span style={{ color: "var(--ink-muted)" }}>Offsets: </span>
              <span>
                {selectedRecord.offsets
                  ? `[${selectedRecord.offsets[0]}, ${selectedRecord.offsets[1]}]`
                  : "null"}
              </span>
              {" • "}
              <span style={{ color: "var(--ink-muted)" }}>Provenance: </span>
              <span>
                {selectedRecord.user_edited
                  ? `User-edited (${selectedRecord.approval_state ?? "unreviewed"})`
                  : selectedRecord.provenance === "builder_proposed"
                  ? "Builder-Proposed [Unconfirmed]"
                  : selectedRecord.provenance === "client_reply"
                  ? `Client Reply (${selectedRecord.reply_source_id ?? "src_reply"})`
                  : "Client Quote"}
              </span>
            </div>
          </div>

          {/* Progressive disclosure for Gate 1-4 breakdown & revision log */}
          <details className="text-xs">
            <summary
              className="cursor-pointer font-mono-code text-[11px] font-semibold py-1"
              style={{ color: "var(--ink-secondary)" }}
            >
              View Gate 1–4 Receipt &amp; Revision History ({selectedRecord.edit_history?.length ?? 1})
            </summary>
            {(() => {
              const gates = explainGates(selectedRecord);
              return (
                <div className="mt-2 space-y-2">
                  <dl className="grid sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded border" style={{ borderColor: "var(--rule)" }}>
                      <dt className="font-mono-code font-semibold text-[11px]">Gate 1: Source &amp; Span</dt>
                      <dd style={{ color: "var(--ink-secondary)" }}>{gates.g1}</dd>
                    </div>
                    <div className="p-2 rounded border" style={{ borderColor: "var(--rule)" }}>
                      <dt className="font-mono-code font-semibold text-[11px]">Gate 2: Semantic Guard</dt>
                      <dd style={{ color: "var(--ink-secondary)" }}>{gates.g2}</dd>
                    </div>
                    <div className="p-2 rounded border" style={{ borderColor: "var(--rule)" }}>
                      <dt className="font-mono-code font-semibold text-[11px]">Gate 3: Human Lock</dt>
                      <dd style={{ color: "var(--ink-secondary)" }}>{gates.g3}</dd>
                    </div>
                    <div className="p-2 rounded border" style={{ borderColor: "var(--rule)" }}>
                      <dt className="font-mono-code font-semibold text-[11px]">Gate 4: Compiler</dt>
                      <dd style={{ color: "var(--ink-secondary)" }}>{gates.g4}</dd>
                    </div>
                  </dl>

                  {selectedRecord.edit_history && selectedRecord.edit_history.length > 0 && (
                    <div className="p-2 rounded border space-y-1" style={{ borderColor: "var(--rule)" }}>
                      <div className="font-mono-code font-semibold text-[11px] flex items-center gap-1">
                        <History className="w-3 h-3" aria-hidden="true" />
                        <span>Revision Log</span>
                      </div>
                      {selectedRecord.edit_history.map((rev, idx) => (
                        <div key={idx} className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                          <span className="font-mono-code font-semibold">v{rev.version} [{rev.action}]:</span>{" "}
                          {rev.note}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </details>
        </div>
      )}

      {/* AI-Spotted Ambiguities Strip */}
      {ambiguities.length > 0 && (
        <div
          className="rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: "var(--amber-soft)",
            borderColor: "var(--amber)",
          }}
        >
          <div className="flex items-center gap-1.5 font-mono-code font-bold uppercase text-[11px] mb-1.5" style={{ color: "var(--amber)" }}>
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ambiguity Radar Findings ({ambiguities.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ambiguities.slice(0, 8).map((a, i) => (
              <span
                key={`${a.phrase}_${i}`}
                className="px-2 py-0.5 rounded border text-[11px]"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--rule-strong)",
                  color: "var(--ink)",
                }}
                title={a.reason}
              >
                &ldquo;{a.phrase}&rdquo; &bull; {a.category}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Requirement Audit Cards */}
      <div className="space-y-2.5">
        {records.map((rec) => {
          const isSelected = rec.id === selectedRecordId;
          const isEditing = editingId === rec.id;
          const canClientConfirm =
            rec.provenance !== "builder_proposed" &&
            !rec.user_edited &&
            rec.evidence_valid !== false &&
            !rec.stale_evidence &&
            Boolean(rec.offsets);

          return (
            <div
              key={rec.id}
              id={`audit-card-${rec.id}`}
              onClick={() => onSelectRecord(rec.id)}
              className={`studio-card rounded-2xl p-4 cursor-pointer ${
                isSelected ? "ring-2 ring-red-500/35" : ""
              }`}
              style={{
                borderColor: isSelected ? "var(--vermilion)" : "var(--rule)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusStamp kind={getStampKind(rec)} />
                  <span
                    className="text-[11px] font-mono-code px-1.5 py-0.5 rounded"
                    style={{
                      backgroundColor: "var(--paper-subtle)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    {rec.category}
                  </span>
                  {rec.tags?.map((t) => (
                    <span
                      key={t}
                      className="text-[11px] font-mono-code px-1.5 py-0.5 rounded border"
                      style={{
                        borderColor: "var(--rule-strong)",
                        color: "var(--ink-secondary)",
                      }}
                    >
                      {t}
                    </span>
                  ))}
                </div>

                <span className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
                  {rec.offsets
                    ? `${rec.source_id ?? "src_orig"} @${rec.offsets[0]}..${rec.offsets[1]}`
                    : rec.reply_offsets
                    ? `${rec.reply_source_id ?? "reply"} @${rec.reply_offsets[0]}..${rec.reply_offsets[1]}`
                    : "no span"}
                </span>
              </div>

              {isEditing ? (
                <div
                  className="flex flex-col sm:flex-row gap-2 my-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="text"
                    value={draftStatement}
                    onChange={(e) => setDraftStatement(e.target.value)}
                    aria-label="Edit requirement statement"
                    className="flex-1 px-3 py-2 rounded-lg border text-sm"
                    style={{
                      backgroundColor: "var(--paper-bg)",
                      borderColor: "var(--rule-strong)",
                      color: "var(--ink)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (draftStatement.trim()) {
                        onEditRecord(rec.id, draftStatement.trim());
                      }
                      setEditingId(null);
                    }}
                    className="touch-target px-3 py-2 rounded-lg text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--teal)" }}
                  >
                    Save edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="touch-target px-3 py-2 rounded-lg text-xs border"
                    style={{ borderColor: "var(--rule-strong)" }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <p className="text-sm font-medium mb-1.5" style={{ color: "var(--ink)" }}>
                  {rec.statement}
                </p>
              )}

              {rec.source_quote && (
                <p
                  className="text-xs font-serif-paper italic mb-2 pl-2.5 border-l-2"
                  style={{
                    borderColor: rec.stale_evidence ? "var(--vermilion)" : "var(--rule-strong)",
                    color: rec.stale_evidence ? "var(--vermilion)" : "var(--ink-secondary)",
                  }}
                >
                  &ldquo;{rec.source_quote}&rdquo;
                  {rec.stale_evidence ? " (stale — edited after extraction)" : ""}
                </p>
              )}

              {rec.reply_quote && (
                <p
                  className="text-xs font-serif-paper italic mb-2 pl-2.5 border-l-2"
                  style={{ borderColor: "var(--teal)", color: "var(--teal)" }}
                >
                  Client reply ({rec.reply_source_id ?? "src_reply"}): &ldquo;{rec.reply_quote}&rdquo;
                </p>
              )}

              {rec.contradiction_quotes && rec.contradiction_quotes.length > 0 && (
                <p className="text-xs mb-2 font-mono-code" style={{ color: "var(--vermilion)" }}>
                  Contradiction pair: {rec.contradiction_quotes.map((q) => `"${q}"`).join(" vs ")}
                </p>
              )}

              <div
                className="flex flex-wrap items-center gap-2 pt-2 border-t"
                style={{ borderColor: "var(--rule)" }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onConfirmRecord(rec.id)}
                  className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1"
                  style={{
                    backgroundColor: "var(--teal-soft)",
                    borderColor: "var(--teal)",
                    color: "var(--teal)",
                  }}
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{canClientConfirm ? "Confirm" : "Builder Approve [Awaiting Client]"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(rec.id);
                    setDraftStatement(rec.statement);
                  }}
                  className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1"
                  style={{
                    backgroundColor: "var(--paper-bg)",
                    borderColor: "var(--rule-strong)",
                    color: "var(--ink)",
                  }}
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onHoldRecord(rec.id)}
                  className="touch-target interactive-chip px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1"
                  style={{
                    backgroundColor: "var(--amber-soft)",
                    borderColor: "var(--amber)",
                    color: "var(--amber)",
                  }}
                >
                  <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hold</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quarantined / Blocked Claims Summary */}
      {quarantined.length > 0 && (
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--vermilion-soft)",
            borderColor: "var(--vermilion)",
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <StatusStamp kind="BLOCKED" compact />
            <h3 className="text-xs font-mono-code font-bold uppercase">
              Quarantined by Evidence Gates ({quarantined.length})
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs">
            {quarantined.map((q, i) => (
              <li
                key={`${q.record.id}_${i}`}
                className="p-2.5 rounded-lg border"
                style={{
                  backgroundColor: "var(--paper-elevated)",
                  borderColor: "var(--rule)",
                }}
              >
                <div className="font-semibold">{q.record.statement}</div>
                <div className="font-mono-code text-[11px]" style={{ color: "var(--vermilion)" }}>
                  Blocked reason: {q.reason}
                  {q.occurrences ? ` (occurrences: ${q.occurrences.map((o) => `${o[0]}..${o[1]}`).join(", ")})` : ""}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
