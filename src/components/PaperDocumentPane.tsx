import { MessageSquareQuote } from "lucide-react";
import { useMemo, useState } from "react";
import { runVaguenessRadar } from "../engine/radar";
import type { AmbiguityCandidate, RadarReport, RequirementRecord, SourceMessage } from "../engine/types";

interface PaperDocumentPaneProps {
  sources: SourceMessage[];
  activeSourceId: string;
  onChangeActiveSourceId: (sourceId: string) => void;
  records: RequirementRecord[];
  radar: RadarReport;
  ambiguities?: AmbiguityCandidate[];
  selectedRecordId: string | null;
  pulsedSpanId: string | null;
  onSelectRecord: (recordId: string) => void;
}

interface TextSegment {
  start: number;
  end: number;
  text: string;
  kind: "plain" | "confirmed" | "unclear" | "excluded" | "tentative";
  recordId?: string;
  label?: string;
  marginNote?: string;
}

export function PaperDocumentPane({
  sources,
  activeSourceId,
  onChangeActiveSourceId,
  records,
  radar,
  ambiguities = [],
  selectedRecordId,
  pulsedSpanId,
  onSelectRecord,
}: PaperDocumentPaneProps) {
  const [hoveredSeg, setHoveredSeg] = useState<TextSegment | null>(null);

  const activeSource =
    sources.find((s) => s.id === activeSourceId) ?? sources[0] ?? {
      id: "src_orig",
      kind: "original" as const,
      label: "Original Request",
      text: "",
      receivedAt: "",
    };

  const displayText = activeSource.text;
  const activeRadar = useMemo(
    () => (activeSource.id === "src_orig" ? radar : runVaguenessRadar(displayText)),
    [activeSource.id, radar, displayText]
  );

  const { segments, marginNotes } = useMemo(() => {
    interface SpanCandidate {
      start: number;
      end: number;
      kind: TextSegment["kind"];
      recordId?: string;
      label: string;
      marginNote: string;
      priority: number;
    }

    const candidates: SpanCandidate[] = [];

    for (const r of records) {
      if (r.status === "missing") continue;

      // Determine whether this record anchors cleanly into the currently selected source message
      let spanStart = -1;
      let spanEnd = -1;

      const recSourceId = r.source_id ?? "src_orig";
      if (recSourceId === activeSource.id && r.offsets && !r.stale_evidence) {
        [spanStart, spanEnd] = r.offsets;
      } else if (r.reply_source_id === activeSource.id && r.reply_offsets) {
        [spanStart, spanEnd] = r.reply_offsets;
      }

      if (spanStart < 0 || spanEnd > displayText.length || spanStart >= spanEnd) continue;

      let kind: TextSegment["kind"] = "unclear";
      let priority = 2;
      let marginNote = r.statement;

      if (r.superseded_by) {
        kind = "unclear";
        priority = 2;
        marginNote = `superseded — ${r.statement}`;
      } else if (r.polarity === "excluded") {
        kind = "excluded";
        priority = 4;
        marginNote = `not wanted — ${r.statement}`;
      } else if (r.polarity === "tentative") {
        kind = "tentative";
        priority = 3;
        marginNote = `optional / tentative — ${r.statement}`;
      } else if (r.status === "confirmed" && r.verified && !r.user_edited) {
        kind = "confirmed";
        priority = 3;
      } else {
        kind = "unclear";
        priority = 2;
      }

      candidates.push({
        start: spanStart,
        end: spanEnd,
        kind,
        recordId: r.id,
        label: `${r.status.toUpperCase()} (${r.polarity}) [${spanStart}..${spanEnd}]: ${r.statement}`,
        marginNote,
        priority,
      });
    }

    for (const m of activeRadar.matches) {
      candidates.push({
        start: m.offsets[0],
        end: m.offsets[1],
        kind: "unclear",
        label: `Vague (${m.category}) [${m.offsets[0]}..${m.offsets[1]}]: ${m.reason}`,
        marginNote: `Vague "${m.matchedText}": ${m.reason}`,
        priority: 1,
      });
    }

    // Also include AI ambiguity candidates anchored strictly in activeSource
    if (activeSource.id === "src_orig") {
      for (const amb of ambiguities) {
        const idx = displayText.indexOf(amb.phrase);
        if (idx >= 0) {
          candidates.push({
            start: idx,
            end: idx + amb.phrase.length,
            kind: "unclear",
            label: `Ambiguity (${amb.category}): ${amb.reason}`,
            marginNote: `"${amb.phrase}": ${amb.reason}`,
            priority: 1,
          });
        }
      }
    }

    // Resolve non-overlapping spans (higher priority wins, then earlier offset)
    candidates.sort((a, b) => b.priority - a.priority || a.start - b.start);
    const chosen: SpanCandidate[] = [];
    for (const c of candidates) {
      const overlaps = chosen.some((x) => c.start < x.end && c.end > x.start);
      if (!overlaps) chosen.push(c);
    }
    chosen.sort((a, b) => a.start - b.start);

    const built: TextSegment[] = [];
    let cursor = 0;
    for (const c of chosen) {
      if (c.start > cursor) {
        built.push({
          start: cursor,
          end: c.start,
          text: displayText.slice(cursor, c.start),
          kind: "plain",
        });
      }
      built.push({
        start: c.start,
        end: c.end,
        text: displayText.slice(c.start, c.end),
        kind: c.kind,
        recordId: c.recordId,
        label: c.label,
        marginNote: c.marginNote,
      });
      cursor = c.end;
    }
    if (cursor < displayText.length) {
      built.push({
        start: cursor,
        end: displayText.length,
        text: displayText.slice(cursor),
        kind: "plain",
      });
    }

    const notes = chosen.map((c, idx) => ({
      id: c.recordId ?? `radar_${idx}`,
      quote: displayText.slice(c.start, c.end),
      kind: c.kind,
      note: c.marginNote,
      offsets: [c.start, c.end] as [number, number],
      recordId: c.recordId,
    }));

    return { segments: built, marginNotes: notes };
  }, [displayText, records, activeRadar, ambiguities, activeSource.id]);

  const classForKind = (kind: TextSegment["kind"]) => {
    switch (kind) {
      case "confirmed":
        return "mark-confirmed";
      case "unclear":
        return "mark-unclear";
      case "excluded":
        return "mark-excluded";
      case "tentative":
        return "mark-tentative";
      default:
        return "";
    }
  };

  return (
    <aside
      className="paper-surface rounded-2xl border p-4 sm:p-5 lg:sticky lg:top-28"
      style={{ borderColor: "var(--rule-strong)" }}
      aria-label="Marked-up source client messages"
    >
      {/* Source Switcher (Original Request vs Client Replies) */}
      {sources.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-1.5 pb-2.5 mb-3 border-b"
          style={{ borderColor: "var(--rule)" }}
          role="tablist"
          aria-label="Source messages"
        >
          {sources.map((src) => {
            const active = src.id === activeSource.id;
            return (
              <button
                key={src.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeActiveSourceId(src.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-mono-code font-semibold border transition-colors"
                style={{
                  backgroundColor: active ? "var(--ink)" : "var(--paper-elevated)",
                  color: active ? "var(--paper-elevated)" : "var(--ink-secondary)",
                  borderColor: active ? "var(--ink)" : "var(--rule)",
                }}
              >
                {src.label}
              </button>
            );
          })}
        </div>
      )}

      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b"
        style={{ borderColor: "var(--rule)" }}
      >
        <div>
          <h2 className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--ink)" }}>
            {activeSource.kind === "original"
              ? "Original Request (Immutable Source)"
              : `${activeSource.label} (Follow-Up Evidence)`}
          </h2>
          <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            Click any redlined span to jump to its audit card.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono-code">
          <span className="mark-confirmed">Confirmed</span>
          <span className="mark-unclear">Unclear</span>
          <span className="mark-excluded">Excluded</span>
          <span className="mark-tentative">Tentative</span>
        </div>
      </div>

      {/* Document Body */}
      <div
        className="font-serif-paper text-[1.02rem] leading-[1.75] p-3.5 rounded-xl border whitespace-pre-wrap break-words"
        style={{
          backgroundColor: "var(--paper-elevated)",
          borderColor: "var(--rule)",
          color: "var(--ink)",
        }}
      >
        {displayText.trim().length === 0 ? (
          <span className="italic text-sm" style={{ color: "var(--ink-muted)" }}>
            (Empty source message)
          </span>
        ) : (
          segments.map((seg, i) => {
            if (seg.kind === "plain") {
              return <span key={`p_${i}`}>{seg.text}</span>;
            }
            const isSelected = Boolean(seg.recordId && seg.recordId === selectedRecordId);
            const isPulsed = Boolean(seg.recordId && seg.recordId === pulsedSpanId);
            return (
              <button
                key={`s_${i}`}
                type="button"
                id={seg.recordId ? `paper-span-${seg.recordId}` : undefined}
                onClick={() => seg.recordId && onSelectRecord(seg.recordId)}
                onMouseEnter={() => setHoveredSeg(seg)}
                onFocus={() => setHoveredSeg(seg)}
                onMouseLeave={() => setHoveredSeg(null)}
                className={`${classForKind(seg.kind)} cursor-pointer text-left inline transition-shadow ${
                  isSelected ? "ring-2 ring-offset-1" : ""
                } ${isPulsed ? "xray-pulse" : ""}`}
                style={{
                  color: "inherit",
                  font: "inherit",
                }}
                title={seg.label}
              >
                {seg.text}
                {seg.kind === "excluded" && (
                  <span
                    className="ml-1 inline-block text-[10px] font-mono-code uppercase px-1 rounded align-middle"
                    style={{
                      backgroundColor: "var(--vermilion-soft)",
                      color: "var(--vermilion)",
                      textDecoration: "none",
                    }}
                  >
                    not wanted
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Hover Preview Strip */}
      {hoveredSeg && (
        <div
          className="mt-2.5 p-2.5 rounded-lg border text-xs"
          style={{
            backgroundColor: "var(--paper-elevated)",
            borderColor: "var(--vermilion)",
            color: "var(--ink)",
          }}
        >
          <span className="font-mono-code font-semibold" style={{ color: "var(--vermilion)" }}>
            [{hoveredSeg.start}..{hoveredSeg.end}]
          </span>{" "}
          <span>{hoveredSeg.label}</span>
        </div>
      )}

      {/* Margin Comments (Lawyer Desk Notes) */}
      <div className="mt-4">
        <div className="flex items-center gap-1.5 mb-2">
          <MessageSquareQuote
            className="w-3.5 h-3.5"
            style={{ color: "var(--vermilion)" }}
            aria-hidden="true"
          />
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider" style={{ color: "var(--ink-secondary)" }}>
            Margin Notes ({marginNotes.length})
          </h3>
        </div>
        {marginNotes.length === 0 ? (
          <p className="text-xs italic" style={{ color: "var(--ink-muted)" }}>
            No inline redline spans anchored in {activeSource.label}.
          </p>
        ) : (
          <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {marginNotes.map((mn, idx) => (
              <li key={`${mn.id}_${idx}`}>
                <button
                  type="button"
                  onClick={() => mn.recordId && onSelectRecord(mn.recordId)}
                  className="w-full text-left p-2 rounded-lg border text-xs transition-colors hover:opacity-90"
                  style={{
                    backgroundColor:
                      mn.recordId && mn.recordId === selectedRecordId
                        ? "var(--paper-subtle)"
                        : "var(--paper-elevated)",
                    borderColor: "var(--rule)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
                      &ldquo;{mn.quote}&rdquo; @{mn.offsets[0]}..{mn.offsets[1]}
                    </span>
                    <span
                      className="text-[10px] font-mono-code uppercase font-semibold"
                      style={{
                        color:
                          mn.kind === "confirmed"
                            ? "var(--teal)"
                            : mn.kind === "excluded"
                            ? "var(--slate-tag)"
                            : "var(--vermilion)",
                      }}
                    >
                      {mn.kind}
                    </span>
                  </div>
                  <p className="text-xs leading-snug" style={{ color: "var(--ink-secondary)" }}>
                    {mn.note}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
