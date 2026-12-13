import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardPaste,
  Eraser,
  GitBranch,
  Lock,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { runVaguenessRadar } from "../engine/radar";
import { SAMPLE_REQUESTS, type SampleProjectRequest } from "../engine/samples";
import type { CapsuleImportPreview } from "../engine/types";
import { CapsulePanel } from "./CapsulePanel";

export type AnalysisStage =
  | "received"
  | "extracting"
  | "verifying"
  | "mapping"
  | "compiling";

interface Screen0IntakeProps {
  text: string;
  onChangeText: (val: string) => void;
  followUpText: string;
  onChangeFollowUpText: (val: string) => void;
  maskPii: boolean;
  onToggleMaskPii: (val: boolean) => void;
  isAnalyzing: boolean;
  analysisStage: AnalysisStage;
  progressLabel: string;
  errorBanner: string | null;
  onDismissError: () => void;
  onCancelAnalyze: () => void;
  onRunOnline: (overrideText?: string) => void;
  onRunLocalOnly: (overrideText?: string) => void;
  onOpenBreakMe: () => void;
  hasLocalSavedData: boolean;
  onDeleteLocalData: () => void;
  onImportCapsule: (preview: CapsuleImportPreview, stashCurrentFirst: boolean) => void;
  onNotify: (msg: string) => void;
}

const ANALYSIS_STAGES: Array<{ id: AnalysisStage; label: string }> = [
  { id: "received", label: "Request received" },
  { id: "extracting", label: "Extraction" },
  { id: "verifying", label: "Evidence verification" },
  { id: "mapping", label: "Decision mapping" },
  { id: "compiling", label: "Brief compilation" },
];

export function Screen0Intake({
  text,
  onChangeText,
  followUpText,
  onChangeFollowUpText,
  maskPii,
  onToggleMaskPii,
  isAnalyzing,
  analysisStage,
  progressLabel,
  errorBanner,
  onDismissError,
  onCancelAnalyze,
  onRunOnline,
  onRunLocalOnly,
  onOpenBreakMe,
  hasLocalSavedData,
  onDeleteLocalData,
  onImportCapsule,
  onNotify,
}: Screen0IntakeProps) {
  const [showRadarPreview, setShowRadarPreview] = useState(true);
  const [showFollowUpBox, setShowFollowUpBox] = useState(false);
  const [showCapsuleImport, setShowCapsuleImport] = useState(false);
  const radar = useMemo(() => runVaguenessRadar(text), [text]);
  const charCount = text.length;
  const overLimit = charCount > 8000;

  const restaurantSample = SAMPLE_REQUESTS.find((s) => s.id === "restaurant_ordering")!;
  const clinicSample = SAMPLE_REQUESTS.find((s) => s.id === "clinic_booking")!;
  const ecommerceSample = SAMPLE_REQUESTS.find((s) => s.id === "ecommerce_store")!;

  const handlePasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        onChangeText(clip);
        onNotify("Pasted request from clipboard");
      } else {
        onNotify("Clipboard is empty");
      }
    } catch {
      onNotify("Clipboard read blocked — paste directly into the editor (Ctrl/Cmd+V)");
    }
  };

  const handleSelectSample = (sample: SampleProjectRequest) => {
    onChangeText(sample.text);
  };

  const renderLiveHighlightedPreview = () => {
    if (!showRadarPreview || !text.trim()) return null;

    if (radar.matches.length === 0) {
      return (
        <div
          className="px-4 py-2 border-t flex items-center gap-2 text-xs font-mono-code animate-fade-in"
          style={{ borderColor: "var(--rule)", color: "var(--teal)" }}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Vagueness Radar: 0 ambiguous terms spotted locally.</span>
        </div>
      );
    }

    const parts: JSX.Element[] = [];
    let cursor = 0;
    radar.matches.forEach((m, idx) => {
      const [start, end] = m.offsets;
      if (start > cursor) {
        parts.push(<span key={`t_${idx}`}>{text.slice(cursor, start)}</span>);
      }
      parts.push(
        <mark
          key={`m_${idx}`}
          className="mark-unclear"
          style={{ color: "inherit" }}
          title={`${m.category}: ${m.reason}`}
        >
          {text.slice(start, end)}
        </mark>
      );
      cursor = end;
    });
    if (cursor < text.length) {
      parts.push(<span key="tail">{text.slice(cursor)}</span>);
    }

    return (
      <div
        className="px-4 py-3 border-t animate-fade-in space-y-1.5"
        style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code">
          <span style={{ color: "var(--amber)" }}>
            Real-time Vagueness Radar: {radar.matches.length} ambiguous phrase(s) underlined
          </span>
          <span style={{ color: "var(--ink-muted)" }}>Hover phrase for risk reason</span>
        </div>
        <div
          className="font-serif-paper text-sm leading-relaxed max-h-24 overflow-y-auto whitespace-pre-wrap break-words"
          style={{ color: "var(--ink)" }}
        >
          {parts}
        </div>
      </div>
    );
  };

  const currentStageIndex = ANALYSIS_STAGES.findIndex((s) => s.id === analysisStage);

  return (
    <section
      className="max-w-3xl mx-auto px-4 pt-5 pb-10 sm:pt-8 animate-fade-up"
      aria-labelledby="intake-heading"
    >
      {/* Editorial Studio Headline */}
      <div className="mb-5 space-y-1.5">
        <div
          className="text-[11px] font-mono-code font-semibold uppercase tracking-[0.12em]"
          style={{ color: "var(--ink-muted)" }}
        >
          PRE-DEVELOPMENT INTELLIGENCE
        </div>
        <h1
          id="intake-heading"
          className="text-2xl sm:text-4xl font-bold tracking-tight"
          style={{ color: "var(--ink)" }}
        >
          Clarity before code.
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          Turn client conversations into evidence-verified requirements, expose scope collisions, and
          compile testable acceptance criteria without inventing assumptions.
        </p>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="mb-4 px-3.5 py-2.5 rounded-lg border flex items-start justify-between gap-3 animate-fade-in text-xs"
          style={{
            backgroundColor: "var(--vermilion-soft)",
            borderColor: "var(--vermilion)",
            color: "var(--ink)",
          }}
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="w-4 h-4 mt-0.5 shrink-0"
              style={{ color: "var(--vermilion)" }}
              aria-hidden="true"
            />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="p-0.5 hover:opacity-75"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Focused Studio Editor Panel */}
      <div
        className="studio-panel overflow-hidden"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        {/* Editor Top Header */}
        <div
          className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
        >
          <label
            htmlFor="client-request-input"
            className="text-[11px] font-mono-code font-semibold uppercase tracking-[0.09em]"
            style={{ color: "var(--ink-muted)" }}
          >
            CLIENT REQUEST
          </label>

          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-mono-code"
              style={{ color: overLimit ? "var(--vermilion)" : "var(--ink-muted)" }}
              aria-live="polite"
            >
              {charCount.toLocaleString()} / 8,000
            </span>

            <button
              type="button"
              onClick={handlePasteFromClipboard}
              disabled={isAnalyzing}
              className="px-2 py-1 rounded text-[11px] font-medium border flex items-center gap-1 interactive-chip"
              style={{
                borderColor: "var(--rule)",
                color: "var(--ink-secondary)",
                backgroundColor: "var(--paper-elevated)",
              }}
              title="Paste from clipboard"
            >
              <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Paste</span>
            </button>

            {text.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeText("")}
                disabled={isAnalyzing}
                className="px-2 py-1 rounded text-[11px] font-medium border flex items-center gap-1 interactive-chip"
                style={{
                  borderColor: "var(--rule)",
                  color: "var(--ink-muted)",
                  backgroundColor: "var(--paper-elevated)",
                }}
                title="Clear editor"
              >
                <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Request Textarea */}
        <textarea
          id="client-request-input"
          rows={6}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          disabled={isAnalyzing}
          placeholder='Paste a WhatsApp chat, email, or project brief — e.g. "We need a modern clinic website with appointment booking. Simple and ready ASAP."'
          className="w-full p-4 text-[15px] leading-relaxed resize-y border-0 focus:outline-none bg-transparent"
          style={{ color: "var(--ink)" }}
        />

        {overLimit && (
          <div className="px-4 pb-2 text-xs font-medium" style={{ color: "var(--vermilion)" }}>
            Input exceeds the 8,000-character limit. Shorten before running online analysis.
          </div>
        )}

        {/* Optional Follow-Up Client Reply Input for Cross-Message Contradiction Check */}
        <div className="px-4 pb-2.5">
          <button
            type="button"
            onClick={() => setShowFollowUpBox((v) => !v)}
            className="text-[11px] font-mono-code hover:underline"
            style={{ color: "var(--ink-muted)" }}
          >
            {showFollowUpBox
              ? "Hide optional follow-up message"
              : "+ Attach optional follow-up client reply (contradiction check)"}
          </button>
          {showFollowUpBox && (
            <textarea
              rows={2}
              value={followUpText}
              onChange={(e) => onChangeFollowUpText(e.target.value)}
              disabled={isAnalyzing}
              placeholder='Optional later client reply — e.g. "Actually we now want UPI payments on checkout."'
              aria-label="Optional follow-up client reply"
              className="mt-1.5 w-full p-2.5 rounded border text-xs resize-y"
              style={{
                backgroundColor: "var(--paper-bg)",
                borderColor: "var(--rule)",
                color: "var(--ink)",
              }}
            />
          )}
        </div>

        {renderLiveHighlightedPreview()}

        {/* Editor Action Footer */}
        <div
          className="px-4 py-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowRadarPreview((v) => !v)}
              className="text-xs font-mono-code hover:underline"
              style={{
                color: radar.matches.length > 0 ? "var(--amber)" : "var(--ink-muted)",
              }}
            >
              {radar.matches.length} ambiguous phrase{radar.matches.length === 1 ? "" : "s"}
            </button>

            <label
              className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
              title="Masks emails, phone numbers, and amounts before sending to /api/extract"
            >
              <input
                type="checkbox"
                checked={maskPii}
                onChange={(e) => onToggleMaskPii(e.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-500"
              />
              <Lock className="w-3 h-3" style={{ color: "var(--teal)" }} aria-hidden="true" />
              <span style={{ color: "var(--ink-secondary)" }}>Mask PII</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAnalyzing && (
              <button
                type="button"
                onClick={onCancelAnalyze}
                className="touch-target px-3 py-1.5 rounded-md text-xs font-semibold border interactive-chip"
                style={{
                  borderColor: "var(--vermilion)",
                  color: "var(--vermilion)",
                  backgroundColor: "var(--vermilion-soft)",
                }}
              >
                Cancel
              </button>
            )}

            <button
              type="button"
              onClick={() => onRunLocalOnly()}
              disabled={isAnalyzing || !text.trim()}
              className="touch-target px-3 py-1.5 rounded-md text-xs font-medium border interactive-chip disabled:opacity-45"
              style={{
                borderColor: "var(--rule-strong)",
                color: "var(--ink-secondary)",
                backgroundColor: "var(--paper-elevated)",
              }}
            >
              Local-only analysis
            </button>

            <button
              type="button"
              onClick={() => onRunOnline()}
              disabled={isAnalyzing || !text.trim() || overLimit}
              className="touch-target btn-mint-primary px-4 py-1.5 rounded-md text-xs flex items-center gap-1.5 disabled:opacity-45"
            >
              <span>{isAnalyzing ? "Analysing..." : "Analyse request"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Honest Multi-Stage Analysis Sequence (no fake percentages) */}
        {isAnalyzing && (
          <div
            className="px-4 py-3 border-t space-y-2 animate-fade-in"
            style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}
            aria-live="polite"
          >
            <div className="flex items-center justify-between text-[11px] font-mono-code">
              <span style={{ color: "var(--teal)" }}>{progressLabel}</span>
              <span style={{ color: "var(--ink-muted)" }}>12s budget + deterministic fallback</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {ANALYSIS_STAGES.map((st, idx) => {
                const done = idx < currentStageIndex;
                const active = idx === currentStageIndex;
                return (
                  <div
                    key={st.id}
                    className="px-2 py-1 rounded border text-[10px] font-mono-code truncate"
                    style={{
                      borderColor: active
                        ? "var(--teal)"
                        : done
                        ? "var(--rule-strong)"
                        : "var(--rule)",
                      backgroundColor: active ? "var(--teal-soft)" : "var(--paper-bg)",
                      color: active ? "var(--teal)" : done ? "var(--ink)" : "var(--ink-muted)",
                    }}
                  >
                    {done ? "✓ " : active ? "• " : ""}
                    {st.label}
                  </div>
                );
              })}
            </div>
            <div className="h-1 rounded-full shimmer-bar w-full" />
          </div>
        )}
      </div>

      {/* Quick Samples & Reliability Entry Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span style={{ color: "var(--ink-muted)" }}>Explore an example:</span>
          {[
            { label: "Restaurant", sample: restaurantSample },
            { label: "Healthcare", sample: clinicSample },
            { label: "E-commerce", sample: ecommerceSample },
          ].map(({ label, sample }) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSelectSample(sample)}
              className="px-2.5 py-1 rounded border font-medium interactive-chip"
              style={{
                borderColor: "var(--rule)",
                backgroundColor: "var(--paper-elevated)",
                color: "var(--ink-secondary)",
              }}
            >
              {label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              onChangeText(restaurantSample.text);
              onRunLocalOnly(restaurantSample.text);
            }}
            disabled={isAnalyzing}
            className="px-2.5 py-1 rounded border font-medium flex items-center gap-1 interactive-chip"
            style={{
              borderColor: "var(--teal)",
              backgroundColor: "var(--teal-soft)",
              color: "var(--teal)",
            }}
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>Run instant demo</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            id="all-samples-select"
            value=""
            onChange={(e) => {
              const chosen = SAMPLE_REQUESTS.find((s) => s.id === e.target.value);
              if (chosen) handleSelectSample(chosen);
            }}
            aria-label="All 6 sample requests"
            className="text-xs rounded border px-2 py-1"
            style={{
              backgroundColor: "var(--paper-elevated)",
              borderColor: "var(--rule)",
              color: "var(--ink-secondary)",
            }}
          >
            <option value="" disabled>
              All 6 samples...
            </option>
            {SAMPLE_REQUESTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.channel})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenBreakMe}
            className="px-2.5 py-1 rounded border text-xs font-medium flex items-center gap-1 interactive-chip"
            style={{
              borderColor: "var(--rule-strong)",
              color: "var(--vermilion)",
              backgroundColor: "var(--paper-elevated)",
            }}
          >
            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
            <span>Break me</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCapsuleImport((v) => !v)}
            className="px-2.5 py-1 rounded border text-xs font-medium interactive-chip"
            style={{
              borderColor: showCapsuleImport ? "var(--teal)" : "var(--rule)",
              color: showCapsuleImport ? "var(--teal)" : "var(--ink-secondary)",
              backgroundColor: "var(--paper-elevated)",
            }}
          >
            {showCapsuleImport ? "Hide capsule import" : "Import Capsule"}
          </button>

          {hasLocalSavedData && (
            <button
              type="button"
              onClick={onDeleteLocalData}
              className="px-2 py-1 rounded border text-xs flex items-center gap-1 interactive-chip"
              style={{
                borderColor: "var(--rule)",
                color: "var(--ink-muted)",
                backgroundColor: "var(--paper-elevated)",
              }}
              title="Delete saved local data"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Delete saved</span>
            </button>
          )}
        </div>
      </div>

      {showCapsuleImport && (
        <div className="mt-4 animate-fade-up">
          <CapsulePanel
            mode="import_only"
            projectHasActiveData={false}
            onImportCapsule={onImportCapsule}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* Honest Disclosure Line */}
      <p className="mt-2.5 text-[11px]" style={{ color: "var(--ink-muted)" }}>
        Zero login, zero database. Online analysis calls <code>/api/extract</code> (Gemini); Local-only mode runs 100% in your browser.
      </p>

      {/* Bottom Three-Column Architectural Capability Strip */}
      <div
        className="mt-8 pt-5 border-t grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
        style={{ borderColor: "var(--rule)" }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-medium" style={{ color: "var(--ink)" }}>
            <ShieldCheck className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <span>Evidence locked</span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            Every confirmed claim is verified against exact verbatim offsets and semantic checks.
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-medium" style={{ color: "var(--ink)" }}>
            <GitBranch className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <span>Scope intelligence</span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            Compare competing interpretations side by side before choosing what enters build scope.
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-medium" style={{ color: "var(--ink)" }}>
            <ScanSearch className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <span>Assumption control</span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            Surface silent assumptions, optimize question budgets, and track readiness over time.
          </p>
        </div>
      </div>
    </section>
  );
}
