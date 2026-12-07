import { CheckCircle2, Clock, Lock, ShoppingBag, Sparkles } from "lucide-react";
import { useState } from "react";
import type { PreviewPrimitiveKind } from "../engine/types";

interface CollisionPreviewWidgetProps {
  kind: PreviewPrimitiveKind;
  side: "A" | "B";
  scenarioId: string;
}

/**
 * Safe, predefined interactive React workflow primitives for the Scope Collision Lab.
 * Never executes arbitrary JavaScript or raw HTML — AI or fallback only selects preset kinds.
 */
export function CollisionPreviewWidget({ kind, side, scenarioId }: CollisionPreviewWidgetProps) {
  const [submitted, setSubmitted] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState("Fri 10:30 AM");
  const [qty, setQty] = useState(2);
  const [role, setRole] = useState<"Viewer" | "Admin">("Viewer");
  const [approved, setApproved] = useState(false);
  const [nameInput, setNameInput] = useState("Asha Patel");

  const accent = side === "A" ? "var(--teal)" : "var(--vermilion)";

  if (kind === "calendar") {
    const slots = ["Fri 10:00 AM", "Fri 10:30 AM", "Fri 11:15 AM"];
    return (
      <div
        className="rounded-lg border p-2.5 text-xs space-y-2"
        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      >
        <div className="flex items-center justify-between font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
          <span>INTERACTIVE PREVIEW: LIVE SLOT CALENDAR</span>
          <span>HYPOTHETICAL</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {slots.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSelectedSlot(s);
                setSubmitted(false);
              }}
              className="px-2 py-1 rounded border text-[11px] font-medium"
              style={{
                backgroundColor: selectedSlot === s ? accent : "var(--paper-bg)",
                color: selectedSlot === s ? "#fff" : "var(--ink)",
                borderColor: selectedSlot === s ? accent : "var(--rule-strong)",
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="px-2.5 py-1 rounded text-[11px] font-semibold text-white"
          style={{ backgroundColor: accent }}
        >
          Lock slot instantly
        </button>
        {submitted && (
          <div className="flex items-center gap-1.5 text-[11px] font-mono-code" style={{ color: "var(--teal)" }}>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Slot locked in DB: {selectedSlot} (Ticket #{scenarioId.slice(-3)}94)</span>
          </div>
        )}
      </div>
    );
  }

  if (kind === "catalogue" || kind === "checkout") {
    const isCheckout = kind === "checkout";
    const total = qty * 12;
    return (
      <div
        className="rounded-lg border p-2.5 text-xs space-y-2"
        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      >
        <div className="flex items-center justify-between font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
          <span>{isCheckout ? "INTERACTIVE PREVIEW: CART + GATEWAY" : "INTERACTIVE PREVIEW: MENU + HANDOFF"}</span>
          <span>HYPOTHETICAL</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" style={{ color: accent }} />
            <span className="font-medium">Signature Dish ($12)</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="w-6 h-6 rounded border font-bold"
              style={{ borderColor: "var(--rule-strong)" }}
              aria-label="Decrease quantity"
            >
              -
            </button>
            <span className="font-mono-code px-1.5">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="w-6 h-6 rounded border font-bold"
              style={{ borderColor: "var(--rule-strong)" }}
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="px-2.5 py-1 rounded text-[11px] font-semibold text-white"
          style={{ backgroundColor: accent }}
        >
          {isCheckout ? `Pay $${total} via Gateway` : `Send $${total} order to WhatsApp`}
        </button>
        {submitted && (
          <div className="text-[11px] font-mono-code" style={{ color: accent }}>
            {isCheckout
              ? `Webhook verified -> Paid order ($${total}) queued in Staff Admin.`
              : `Pre-filled WhatsApp summary opened for ${qty}x items ($${total}).`}
          </div>
        )}
      </div>
    );
  }

  if (kind === "dashboard" || kind === "approval_workflow" || kind === "role_interaction") {
    return (
      <div
        className="rounded-lg border p-2.5 text-xs space-y-2"
        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      >
        <div className="flex items-center justify-between font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
          <span>INTERACTIVE PREVIEW: {kind === "dashboard" ? "KPI SUMMARY" : "ROLE / APPROVAL FLOW"}</span>
          <span>HYPOTHETICAL</span>
        </div>
        {kind === "dashboard" ? (
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="p-1.5 rounded border" style={{ borderColor: "var(--rule)" }}>
              <div style={{ color: "var(--ink-muted)" }}>Today Orders</div>
              <div className="font-mono-code font-bold">42</div>
            </div>
            <div className="p-1.5 rounded border" style={{ borderColor: "var(--rule)" }}>
              <div style={{ color: "var(--ink-muted)" }}>Mode</div>
              <div className="font-mono-code font-bold">Read-Only</div>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px]">
                <Lock className="w-3 h-3" style={{ color: accent }} />
                Active Role: <strong>{role}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setRole((r) => (r === "Viewer" ? "Admin" : "Viewer"));
                  setApproved(false);
                }}
                className="px-2 py-0.5 rounded border text-[11px]"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                Switch role
              </button>
            </div>
            <button
              type="button"
              onClick={() => setApproved(true)}
              className="px-2.5 py-1 rounded text-[11px] font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              {role === "Admin" ? "Approve & Export Audit Row" : "Try Edit Record"}
            </button>
            {approved && (
              <div className="text-[11px] font-mono-code" style={{ color: role === "Admin" ? "var(--teal)" : "var(--vermilion)" }}>
                {role === "Admin"
                  ? "Approved + audit timestamp logged."
                  : "403 Forbidden: Viewer role cannot mutate records."}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (kind === "booking_confirmation") {
    return (
      <div
        className="rounded-lg border p-2.5 text-xs space-y-2"
        style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
      >
        <div className="flex items-center justify-between font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
          <span>INTERACTIVE PREVIEW: PAYMENT LINK HANDOFF</span>
          <span>HYPOTHETICAL</span>
        </div>
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="px-2.5 py-1 rounded text-[11px] font-semibold text-white"
          style={{ backgroundColor: accent }}
        >
          Generate $40 UPI / Link Receipt
        </button>
        {submitted && (
          <div className="flex items-center gap-1.5 text-[11px] font-mono-code" style={{ color: "var(--amber)" }}>
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Status: Pending Manual Verification by Staff</span>
          </div>
        )}
      </div>
    );
  }

  // Default: "form"
  return (
    <div
      className="rounded-lg border p-2.5 text-xs space-y-2"
      style={{ backgroundColor: "var(--paper-elevated)", borderColor: "var(--rule)" }}
    >
      <div className="flex items-center justify-between font-mono-code text-[10px]" style={{ color: "var(--ink-muted)" }}>
        <span>INTERACTIVE PREVIEW: REQUEST FORM</span>
        <span>HYPOTHETICAL</span>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          aria-label="Preview requester name"
          className="flex-1 px-2 py-1 rounded border text-[11px]"
          style={{ backgroundColor: "var(--paper-bg)", borderColor: "var(--rule-strong)" }}
        />
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          className="px-2.5 py-1 rounded text-[11px] font-semibold text-white shrink-0"
          style={{ backgroundColor: accent }}
        >
          Send enquiry
        </button>
      </div>
      {submitted && (
        <div className="flex items-center gap-1.5 text-[11px] font-mono-code" style={{ color: "var(--teal)" }}>
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Enquiry emailed for {nameInput || "visitor"} — staff confirm manually.</span>
        </div>
      )}
    </div>
  );
}
