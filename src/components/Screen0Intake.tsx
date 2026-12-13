import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardPaste,
  Eraser,
  GitBranch,
  HelpCircle,
  Lock,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { runVaguenessRadar } from "../engine/radar";
import { SAMPLE_REQUESTS, type SampleProjectRequest } from "../engine/samples";
import type { CapsuleImportPreview } from "../engine/types";
import { CapsulePanel } from "./CapsulePanel";
import { LandingPipelinePreview } from "./LandingPipelinePreview";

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

const ANALYSIS_STEPS: Array<{ id: AnalysisStage; label: string }> = [
  { id: "received", label: "Reading your request" },
  { id: "extracting", label: "Extracting requirements" },
  { id: "verifying", label: "Checking supporting evidence" },
  { id: "mapping", label: "Identifying missing information & links" },
  { id: "compiling", label: "Preparing your workspace" },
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
  const [showModeHelp, setShowModeHelp] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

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

  const handleStartAnalysing = () => {
    if (text.trim() && !overLimit) {
      onRunOnline();
      return;
    }
    editorRef.current?.focus();
    onNotify("Paste a client message below, or try an example request");
  };

  const renderLiveHighlightedPreview = () => {
    if (!showRadarPreview || !text.trim()) return null;

    if (radar.matches.length === 0) {
      return (
        <div
          className="px-4 py-2 border-t flex items-center gap-2 text-xs animate-fade-in"
          style={{ borderColor: "var(--rule)", color: "var(--teal)" }}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>No vague wording flagged in this message yet.</span>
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-medium" style={{ color: "var(--amber)" }}>
            Live Vagueness Check: {radar.matches.length} unclear phrase{radar.matches.length === 1 ? "" : "s"} spotted
          </span>
          <span style={{ color: "var(--ink-muted)" }}>Hover any underlined word to see why</span>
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

  const currentStageIndex = ANALYSIS_STEPS.findIndex((s) => s.id === analysisStage);

  return (
    <section
      className="max-w-6xl mx-auto px-4 pt-5 pb-10 sm:pt-7 animate-fade-up"
      aria-labelledby="intake-heading"
    >
      {/* Hero Band + Primary Actions Above the Fold */}
      <div className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: "var(--teal)" }}>
            <span
              className="w-5 h-5 rounded flex items-center justify-center font-mono-code text-[10px] font-bold animate-soft-breathe"
              style={{
                backgroundColor: "var(--teal-soft)",
                border: "1px solid var(--teal)",
              }}
            >
              [=]
            </span>
            <span>Clarity before code &bull; Zero login required</span>
          </div>

          <h1
            id="intake-heading"
            className="text-2xl sm:text-4xl font-bold tracking-tight"
            style={{ color: "var(--ink)" }}
          >
            Turn messy client messages into verified project briefs.
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Paste any WhatsApp note, email, or call summary. BriefReady checks what is backed by
            the client&rsquo;s exact words, catches hidden assumptions, and tells you what to ask before building.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStartAnalysing}
            disabled={isAnalyzing}
            className="touch-target btn-mint-primary px-4 py-2 rounded-md text-xs flex items-center gap-1.5"
          >
            <span>Start Analysing</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeText(restaurantSample.text);
              onRunLocalOnly(restaurantSample.text);
            }}
            disabled={isAnalyzing}
            className="touch-target px-3.5 py-2 rounded-md border text-xs font-medium flex items-center gap-1.5 interactive-chip"
            style={{
              borderColor: "var(--rule-strong)",
              backgroundColor: "var(--paper-elevated)",
              color: "var(--ink)",
            }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--teal)" }} aria-hidden="true" />
            <span>Try Interactive Demo</span>
          </button>
        </div>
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

      {/* Main Split: Distraction-Free Request Workspace (Left) + Illustrative Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3.5">
          <div
            className="studio-panel overflow-hidden"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            {/* Editor Header */}
            <div
              className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
            >
              <label
                htmlFor="client-request-input"
                className="text-xs font-semibold"
                style={{ color: "var(--ink)" }}
              >
                Your Client Request
              </label>

              <div className="flex items-center gap-2">
                <span
                  className="text-[11px] font-mono-code"
                  style={{ color: overLimit ? "var(--vermilion)" : "var(--ink-muted)" }}
                  aria-live="polite"
                >
                  {charCount.toLocaleString()} / 8,000 chars
                </span>

                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  disabled={isAnalyzing}
                  className="px-2.5 py-1 rounded text-[11px] font-medium border flex items-center gap-1 interactive-chip"
                  style={{
                    borderColor: "var(--rule)",
                    color: "var(--ink-secondary)",
                    backgroundColor: "var(--paper-elevated)",
                  }}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Paste</span>
                </button>

                {text.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeText("")}
                    disabled={isAnalyzing}
                    className="px-2.5 py-1 rounded text-[11px] font-medium border flex items-center gap-1 interactive-chip"
                    style={{
                      borderColor: "var(--rule)",
                      color: "var(--ink-muted)",
                      backgroundColor: "var(--paper-elevated)",
                    }}
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Spacious Request Input */}
            <textarea
              ref={editorRef}
              id="client-request-input"
              rows={6}
              value={text}
              onChange={(e) => onChangeText(e.target.value)}
              disabled={isAnalyzing}
              placeholder='Paste a client WhatsApp message, email, or call notes — e.g. "We need a modern clinic website with appointment booking ASAP. No customer accounts needed."'
              className="w-full p-4 text-[15px] leading-relaxed resize-y border-0 focus:outline-none bg-transparent"
              style={{ color: "var(--ink)" }}
            />

            {!text.trim() && (
              <div
                className="px-4 pb-3 flex flex-wrap items-center gap-1.5 text-[11px]"
                style={{ color: "var(--ink-muted)" }}
              >
                <span>Not sure what to include? Include:</span>
                {[
                  "Features wanted",
                  "What is NOT needed",
                  "Target date",
                  "Who provides content/hosting",
                ].map((hint) => (
                  <span
                    key={hint}
                    className="px-2 py-0.5 rounded border"
                    style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
                  >
                    {hint}
                  </span>
                ))}
              </div>
            )}

            {overLimit && (
              <div className="px-4 pb-2 text-xs font-medium" style={{ color: "var(--vermilion)" }}>
                Input exceeds the 8,000-character cap. Shorten before running AI-assisted analysis.
              </div>
            )}

            {/* Optional Follow-Up Client Reply */}
            <div className="px-4 pb-2.5">
              <button
                type="button"
                onClick={() => setShowFollowUpBox((v) => !v)}
                className="text-xs hover:underline font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                {showFollowUpBox
                  ? "Hide follow-up client reply"
                  : "+ Attach a later client reply (checks if anything changed)"}
              </button>
              {showFollowUpBox && (
                <textarea
                  rows={2}
                  value={followUpText}
                  onChange={(e) => onChangeFollowUpText(e.target.value)}
                  disabled={isAnalyzing}
                  placeholder='Optional later message — e.g. "Actually we now want UPI checkout too."'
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

            {/* Action Bar */}
            <div
              className="px-4 py-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-bg)" }}
            >
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowRadarPreview((v) => !v)}
                  className="text-xs font-medium hover:underline"
                  style={{
                    color: radar.matches.length > 0 ? "var(--amber)" : "var(--ink-muted)",
                  }}
                >
                  {radar.matches.length} unclear phrase{radar.matches.length === 1 ? "" : "s"}
                </button>

                <label
                  className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  title="Masks emails, phone numbers, and prices before AI-assisted analysis"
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

                <button
                  type="button"
                  onClick={() => setShowModeHelp((v) => !v)}
                  className="text-[11px] flex items-center gap-1 hover:underline"
                  style={{ color: "var(--ink-muted)" }}
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>Processing modes</span>
                </button>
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
                  <span>{isAnalyzing ? "Analysing..." : "Analyse Project"}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {showModeHelp && (
              <div
                className="px-4 py-2.5 border-t text-xs grid grid-cols-1 sm:grid-cols-2 gap-2 animate-fade-in"
                style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)", color: "var(--ink-secondary)" }}
              >
                <div>
                  <strong style={{ color: "var(--teal)" }}>Analyse Project (AI + Verification):</strong>{" "}
                  Calls our server endpoint (<code>/api/extract</code>) with a 12s limit, then runs every claim through local verification checks. Falls back offline automatically on errors.
                </div>
                <div>
                  <strong style={{ color: "var(--ink)" }}>Local-Only Analysis:</strong>{" "}
                  Runs 100% inside your browser using deterministic rules. Nothing leaves your device.
                </div>
              </div>
            )}

            {/* Honest 5/6-Stage Analysis Loading Experience (indeterminate bar while waiting on API) */}
            {isAnalyzing && (
              <div
                className="px-4 py-3 border-t space-y-2.5 animate-fade-in"
                style={{ borderColor: "var(--rule)", backgroundColor: "var(--paper-elevated)" }}
                aria-live="polite"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium" style={{ color: "var(--teal)" }}>
                    {progressLabel}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                    12s safety limit + automatic offline fallback
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {ANALYSIS_STEPS.map((st, idx) => {
                    const done = idx < currentStageIndex;
                    const active = idx === currentStageIndex;
                    return (
                      <div
                        key={st.id}
                        className="px-2 py-1.5 rounded border text-[11px] truncate"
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
                <div
                  className="h-1.5 rounded-full shimmer-bar w-full"
                  aria-label="Analysis in progress"
                />
              </div>
            )}
          </div>

          {/* Sample Projects & Utilities Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span style={{ color: "var(--ink-muted)" }}>Examples:</span>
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
                  More industries ({SAMPLE_REQUESTS.length})...
                </option>
                {SAMPLE_REQUESTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.channel})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                <span>Stress Test Guards</span>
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
            <div className="animate-fade-up">
              <CapsulePanel
                mode="import_only"
                projectHasActiveData={false}
                onImportCapsule={onImportCapsule}
                onNotify={onNotify}
              />
            </div>
          )}
        </div>

        {/* Right Side: Compact Animated Illustrative Preview + Privacy/Capability Highlights */}
        <div className="lg:col-span-5 space-y-3.5">
          <LandingPipelinePreview />

          <div
            className="studio-panel p-4 space-y-2.5 text-xs"
            style={{ backgroundColor: "var(--paper-elevated)" }}
          >
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--teal)" }} />
              <div>
                <div className="font-semibold" style={{ color: "var(--ink)" }}>
                  Quote-checked, never guessed
                </div>
                <p style={{ color: "var(--ink-muted)" }}>
                  Every confirmed requirement is anchored to verbatim words from your message.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <GitBranch className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--teal)" }} />
              <div>
                <div className="font-semibold" style={{ color: "var(--ink)" }}>
                  Spot scope surprises early
                </div>
                <p style={{ color: "var(--ink-muted)" }}>
                  Compare different interpretations, check feasibility limits, and see change impacts safely.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <ScanSearch className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--teal)" }} />
              <div>
                <div className="font-semibold" style={{ color: "var(--ink)" }}>
                  Privacy &amp; zero accounts
                </div>
                <p style={{ color: "var(--ink-muted)" }}>
                  No login or server database. Online mode calls <code>/api/extract</code>; Local-only runs entirely in your browser.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
