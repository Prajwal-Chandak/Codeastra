import {
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

interface PreviewFrame {
  id: number;
  title: string;
  caption: string;
}

const FRAMES: PreviewFrame[] = [
  {
    id: 0,
    title: "1. Messy Message",
    caption: "Spot ambiguous words before quoting.",
  },
  {
    id: 1,
    title: "2. Quote-Checked Scope",
    caption: "Separate verified needs from exclusions.",
  },
  {
    id: 2,
    title: "3. Smart Questions",
    caption: "Ask high-leverage questions, not 20.",
  },
  {
    id: 3,
    title: "4. Build-Ready Brief",
    caption: "Export proof-backed brief & checks.",
  },
];

export function LandingPipelinePreview() {
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % FRAMES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [playing]);

  return (
    <aside
      className="studio-panel p-4 space-y-3"
      style={{ boxShadow: "var(--shadow-card)" }}
      aria-label="Illustrative product walkthrough preview"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
          <span className="text-xs font-semibold" style={{ color: "var(--ink)" }}>
            How BriefReady works
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="px-1.5 py-0.5 rounded border text-[10px] font-medium"
            style={{
              borderColor: "var(--rule-strong)",
              backgroundColor: "var(--paper-bg)",
              color: "var(--ink-muted)",
            }}
          >
            Illustrative Preview
          </span>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause walkthrough preview" : "Play walkthrough preview"}
            className="p-1 rounded border interactive-chip"
            style={{ borderColor: "var(--rule)", color: "var(--ink-muted)" }}
          >
            {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Step selector strip */}
      <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Transformation stages">
        {FRAMES.map((f) => {
          const active = f.id === frameIdx;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setFrameIdx(f.id);
                setPlaying(false);
              }}
              className="px-2 py-1.5 rounded border text-[11px] font-medium text-left transition-colors truncate"
              style={{
                borderColor: active ? "var(--teal)" : "var(--rule)",
                backgroundColor: active ? "var(--teal-soft)" : "var(--paper-bg)",
                color: active ? "var(--teal)" : "var(--ink-muted)",
              }}
              title={f.title}
            >
              {f.id + 1}. {f.title.split(". ")[1]}
            </button>
          );
        })}
      </div>

      {/* Animated Frame Viewport */}
      <div
        key={frameIdx}
        className="rounded border p-3.5 space-y-2.5 text-xs min-h-[178px] animate-stage-enter"
        style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule)" }}
      >
        <div className="text-[11px] font-medium" style={{ color: "var(--ink-muted)" }}>
          {FRAMES[frameIdx].caption}
        </div>

        {frameIdx === 0 && (
          <div className="space-y-2">
            <div
              className="p-3 rounded border font-serif-paper text-[13px] leading-relaxed"
              style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}
            >
              &ldquo;Need a <mark className="mark-unclear">modern</mark> clinic website with{" "}
              <mark className="mark-tentative">appointment booking</mark>{" "}
              <mark className="mark-unclear">ASAP</mark>.{" "}
              <mark className="mark-excluded">No accounts required.</mark>&rdquo;
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded border" style={{ borderColor: "var(--amber)", color: "var(--amber)" }}>
                2 vague phrases flagged
              </span>
              <span className="px-2 py-0.5 rounded border" style={{ borderColor: "var(--vermilion)", color: "var(--vermilion)" }}>
                1 explicit exclusion spotted
              </span>
            </div>
          </div>
        )}

        {frameIdx === 1 && (
          <div className="space-y-1.5">
            <div
              className="px-2.5 py-2 rounded border flex items-center justify-between gap-2"
              style={{ borderColor: "var(--teal)", backgroundColor: "var(--teal-soft)" }}
            >
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--teal)" }} />
                <span>Clinic website deliverable</span>
              </span>
              <span className="text-[10px] font-mono-code" style={{ color: "var(--teal)" }}>
                Verified quote
              </span>
            </div>
            <div
              className="px-2.5 py-2 rounded border flex items-center justify-between gap-2"
              style={{ borderColor: "var(--amber)", backgroundColor: "var(--amber-soft)" }}
            >
              <span className="flex items-center gap-1.5 font-medium">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--amber)" }} />
                <span>Appointment booking (form vs slots?)</span>
              </span>
              <span className="text-[10px] font-mono-code" style={{ color: "var(--amber)" }}>
                Needs choice
              </span>
            </div>
            <div
              className="px-2.5 py-2 rounded border flex items-center justify-between gap-2"
              style={{ borderColor: "var(--vermilion)", backgroundColor: "var(--vermilion-soft)" }}
            >
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--vermilion)" }} />
                <span>User accounts excluded by client</span>
              </span>
              <span className="text-[10px] font-mono-code" style={{ color: "var(--vermilion)" }}>
                Out of scope
              </span>
            </div>
          </div>
        )}

        {frameIdx === 2 && (
          <div className="space-y-2">
            <div
              className="p-2.5 rounded border space-y-1"
              style={{ borderColor: "var(--teal)", backgroundColor: "var(--paper-elevated)" }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Top Priority Question</span>
                <span className="text-[10px] font-mono-code" style={{ color: "var(--teal)" }}>
                  Resolves downstream work
                </span>
              </div>
              <p style={{ color: "var(--ink-secondary)" }}>
                &ldquo;Do patients send a booking request or lock live calendar slots?&rdquo;
              </p>
            </div>
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Asking 1 decisive question avoids building unused backend calendars or reminders.
            </p>
          </div>
        )}

        {frameIdx === 3 && (
          <div className="space-y-2">
            <div
              className="p-2.5 rounded border space-y-1.5"
              style={{ borderColor: "var(--rule-strong)", backgroundColor: "var(--paper-elevated)" }}
            >
              <div className="flex items-center gap-1.5 font-semibold" style={{ color: "var(--teal)" }}>
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Verified Client Brief Document</span>
              </div>
              <div className="text-[11px] space-y-0.5" style={{ color: "var(--ink-secondary)" }}>
                <div>&bull; Confirmed Scope + Explicit Exclusions</div>
                <div>&bull; Items Waiting on Client Answer</div>
                <div>&bull; Approved Launch &amp; Testing Checks</div>
              </div>
            </div>
            <div className="text-[11px] font-mono-code" style={{ color: "var(--ink-muted)" }}>
              Includes verbatim evidence quotes &amp; SHA-256 verification digest
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
