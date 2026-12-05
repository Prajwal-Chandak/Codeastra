import { addManualRecord } from "./gate.ts";
import type { RequirementRecord, SimulatorScenario } from "./types";

interface ScenarioTemplate {
  id: string;
  pattern: RegExp;
  build: (anchorPhrase: string, anchorOffsets: [number, number]) => SimulatorScenario;
}

const SCENARIO_TEMPLATES: ScenarioTemplate[] = [
  {
    id: "sim_online_ordering",
    pattern: /\bonline\s+ordering\b|\border\s+online\b|\bfood\s+ordering\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_online_ordering",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Lightweight Menu + WhatsApp Order",
        summary: "Digital menu with item selection that composes a pre-filled WhatsApp or email order summary.",
        pages: "Home / Menu / Order Summary (2–3 pages)",
        backend: "None or static JSON menu",
        payments: "Cash on delivery or offline UPI link",
        complexity: "Low",
        effortLevel: "Compact MVP",
      },
      scenarioB: {
        title: "Scenario B: Full Cart, Checkout & Order Admin",
        summary: "Persistent cart, customer checkout, automated payment gateway webhooks, and staff order dashboard.",
        pages: "Menu, Cart, Checkout, Order Tracker, Staff Admin (6+ pages)",
        backend: "Database + Auth + Webhook API + Admin Panel",
        payments: "Online payment gateway (cards/UPI) + refunds",
        complexity: "High",
        effortLevel: "Full Platform",
      },
      decisiveQuestion: {
        id: "Q_SIM_ORDERING",
        prompt: `Clarifying "${anchorPhrase}": Which ordering workflow fits v1?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Menu + WhatsApp/form order summary",
          B: "Scenario B — Full cart, online checkout & order admin",
          Other: "Other custom ordering workflow",
          "Not sure": "Not sure yet — discuss trade-offs",
        },
      },
    }),
  },
  {
    id: "sim_booking",
    pattern: /\bappointment\s+booking\b|\bbooking\b|\bappointments?\b|\breservation\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_booking",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Booking Request Form / Calendly Embed",
        summary: "Visitors pick a preferred slot or use an existing calendar link without custom slot locking.",
        pages: "Home / Services / Book Request (1–3 pages)",
        backend: "Form relay or external calendar embed",
        payments: "Pay at clinic / offline",
        complexity: "Low",
        effortLevel: "Compact MVP",
      },
      scenarioB: {
        title: "Scenario B: Custom Real-Time Slot Engine + Staff Calendar",
        summary: "Multi-staff availability rules, double-booking prevention, reminders, and rescheduling portal.",
        pages: "Services, Staff Profiles, Live Slot Picker, Patient Portal, Admin (5+ pages)",
        backend: "Database + Slot locking + Notification jobs",
        payments: "Optional booking deposit via gateway",
        complexity: "High",
        effortLevel: "Full Platform",
      },
      decisiveQuestion: {
        id: "Q_SIM_BOOKING",
        prompt: `Clarifying "${anchorPhrase}": Which booking setup is needed?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Simple request form or external calendar embed",
          B: "Scenario B — Custom real-time slot engine & staff admin",
          Other: "Other booking flow",
          "Not sure": "Not sure yet",
        },
      },
    }),
  },
  {
    id: "sim_payment",
    pattern: /\bpayment\s+(?:functionality|gateway|integration)\b|\baccept\s+payments?\b|\bcheckout\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_payment",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Payment Link / Manual UPI Confirmation",
        summary: "Order submits first; customer pays via hosted payment link or QR without webhook automation.",
        pages: "Checkout Summary + Payment Confirmation",
        backend: "Minimal (order notification only)",
        payments: "Hosted payment link / manual verification",
        complexity: "Low",
        effortLevel: "Compact MVP",
      },
      scenarioB: {
        title: "Scenario B: Integrated Gateway + Webhooks + Refunds",
        summary: "Embedded gateway checkout with signature verification, automated order state, and refund handling.",
        pages: "Checkout + Payment Status + Order Receipt + Admin",
        backend: "Serverless/API + Webhook verifier + Order DB",
        payments: "Cards, UPI, Netbanking + automated refunds",
        complexity: "High",
        effortLevel: "Full Platform",
      },
      decisiveQuestion: {
        id: "Q_SIM_PAYMENT",
        prompt: `Clarifying "${anchorPhrase}": How should payments be processed?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Simple hosted payment link / QR",
          B: "Scenario B — Integrated gateway with webhooks & refunds",
          Other: "Other payment method",
          "Not sure": "Not sure yet",
        },
      },
    }),
  },
  {
    id: "sim_dashboard",
    pattern: /\bdashboard\b|\banalytics\b|\breporting\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_dashboard",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Read-Only KPI Summary View",
        summary: "Single-role overview showing key metrics from CSV upload or one existing API.",
        pages: "Login + Overview Charts (2 pages)",
        backend: "Thin read-only aggregation",
        payments: "None",
        complexity: "Low",
        effortLevel: "Compact MVP",
      },
      scenarioB: {
        title: "Scenario B: Multi-Role Analytics + CRUD + Exports",
        summary: "Role-based access control, live filters, editable records, audit logs, and CSV/PDF reports.",
        pages: "Overview, Data Tables, Role Admin, Reports, Settings (5+ pages)",
        backend: "Full Auth + RBAC + DB + Export workers",
        payments: "Optional team billing",
        complexity: "High",
        effortLevel: "Full Platform",
      },
      decisiveQuestion: {
        id: "Q_SIM_DASHBOARD",
        prompt: `Clarifying "${anchorPhrase}": What level of dashboard interactivity is needed?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Read-only KPI summary view",
          B: "Scenario B — Multi-role interactive CRUD + exports",
          Other: "Other dashboard structure",
          "Not sure": "Not sure yet",
        },
      },
    }),
  },
  {
    id: "sim_app",
    pattern: /\b(?:mobile\s+app|web\s+app|app)\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_app",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Responsive Web App (Browser / PWA)",
        summary: "Runs in mobile & desktop browsers via one URL with zero App Store / Play Store review delays.",
        pages: "Core responsive web views",
        backend: "Standard web API",
        payments: "Web checkout if required",
        complexity: "Medium",
        effortLevel: "Moderate Build",
      },
      scenarioB: {
        title: "Scenario B: Native iOS & Android Store Apps",
        summary: "Separate mobile build, store developer accounts, push notifications, and app store submission.",
        pages: "Mobile screens + store compliance screens",
        backend: "API + Push notification service",
        payments: "In-app purchase / store billing rules",
        complexity: "High",
        effortLevel: "Full Platform",
      },
      decisiveQuestion: {
        id: "Q_SIM_APP",
        prompt: `Clarifying "${anchorPhrase}": Do users access this in a browser or install from App/Play Store?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Responsive Web App / PWA in browser",
          B: "Scenario B — Native iOS / Android Store app",
          Other: "Other platform",
          "Not sure": "Not sure yet",
        },
      },
    }),
  },
  {
    id: "sim_login",
    pattern: /\b(?:user\s+)?(?:login|accounts?|authentication)\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_login",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Magic Link / Social OAuth Only",
        summary: "Simple passwordless email link or Google sign-in for a single user role.",
        pages: "Sign-in modal + Profile",
        backend: "Managed Auth provider",
        payments: "None",
        complexity: "Low",
        effortLevel: "Compact MVP",
      },
      scenarioB: {
        title: "Scenario B: Multi-Role Auth + Password Reset + Admin",
        summary: "Separate customer/staff permissions, session management, email verification, and user admin.",
        pages: "Sign-in, Register, Reset, Account, Role Admin",
        backend: "RBAC + User DB + Transactional email",
        payments: "None",
        complexity: "High",
        effortLevel: "Moderate Build",
      },
      decisiveQuestion: {
        id: "Q_SIM_LOGIN",
        prompt: `Clarifying "${anchorPhrase}": What authentication complexity is required?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Simple single-role login / magic link",
          B: "Scenario B — Multi-role accounts & user admin",
          Other: "Other auth requirement",
          "Not sure": "Not sure yet",
        },
      },
    }),
  },
  {
    id: "sim_chatbot",
    pattern: /\b(?:ai\s+)?chatbot\b/i,
    build: (anchorPhrase, anchorOffsets) => ({
      id: "sim_chatbot",
      label: "HYPOTHETICAL",
      hypothetical: true,
      provenance: "hypothetical",
      anchorPhrase,
      anchorOffsets,
      scenarioA: {
        title: "Scenario A: Scripted FAQ Widget / WhatsApp Handoff",
        summary: "Deterministic button-tree answers common questions and forwards leads to WhatsApp/email.",
        pages: "Floating widget on existing pages",
        backend: "Zero AI cost; static FAQ rules",
        payments: "None",
        complexity: "Low",
        effortLevel: "Compact MVP",
      },
      scenarioB: {
        title: "Scenario B: LLM RAG Assistant Over Business Docs",
        summary: "AI-powered chat grounded in uploaded catalogue/docs with rate limiting and moderation.",
        pages: "Chat UI + Admin Knowledge Base uploader",
        backend: "LLM API + Vector/doc index + Guardrails",
        payments: "Ongoing AI API usage",
        complexity: "High",
        effortLevel: "Full Platform",
      },
      decisiveQuestion: {
        id: "Q_SIM_CHATBOT",
        prompt: `Clarifying "${anchorPhrase}": Do you want an FAQ button widget or an AI assistant?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Scripted FAQ / WhatsApp handoff widget",
          B: "Scenario B — AI assistant grounded in your documents",
          Other: "Other chat feature",
          "Not sure": "Not sure yet",
        },
      },
    }),
  },
];

/**
 * Generates deterministic, explicitly HYPOTHETICAL Scenario A vs B comparisons
 * anchored to high-variance phrases in `originalText`.
 * Never marks any scenario as confirmed and never invents prices or durations.
 */
export function generateScenarios(originalText: string): SimulatorScenario[] {
  const text = typeof originalText === "string" ? originalText : "";
  const scenarios: SimulatorScenario[] = [];

  for (const tpl of SCENARIO_TEMPLATES) {
    const m = tpl.pattern.exec(text);
    if (!m) continue;
    // Do not suggest scenarios for explicitly negated phrases ("no login required")
    const prefix = text.slice(Math.max(0, m.index - 14), m.index).toLowerCase();
    if (/\b(no|not|without|skip|never)\s+$/.test(prefix)) continue;

    scenarios.push(tpl.build(m[0], [m.index, m.index + m[0].length]));
  }

  return scenarios;
}

/**
 * Selecting Scenario A or B creates a PROPOSED decision that still requires
 * explicit client confirmation—never auto-confirmed.
 */
export function proposeFromScenarioChoice(
  scenario: SimulatorScenario,
  choice: "A" | "B"
): RequirementRecord {
  const chosen = choice === "A" ? scenario.scenarioA : scenario.scenarioB;
  const rec = addManualRecord({
    id: `prop_${scenario.id}_${choice}`,
    category: "features",
    statement: `Proposed (${choice}) for "${scenario.anchorPhrase}": ${chosen.title} — ${chosen.summary}`,
    polarity: "required",
  });
  return {
    ...rec,
    tags: ["Builder-Proposed [Unconfirmed]", `Simulator Option ${choice}`],
  };
}
