import { addManualRecord } from "./gate.ts";
import type {
  PreviewPrimitiveKind,
  ProposedAiBranch,
  RequirementRecord,
  SimulatorScenario,
} from "./types.ts";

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
      sharedTaskPrompt: "Task: Customer selects 2 items and places an order.",
      scenarioA: {
        title: "Scenario A: Lightweight Menu + WhatsApp / Form Order",
        summary: "Digital menu with item selection that composes a pre-filled WhatsApp or email order summary.",
        pages: "Home / Menu / Order Summary (2–3 pages)",
        backend: "None or static JSON menu",
        payments: "Cash on delivery or offline UPI link",
        complexity: "Low",
        effortLevel: "Compact MVP",
        previewPrimitive: "catalogue",
        userWorkflow: [
          "Browse menu & add items to draft list",
          "Enter name, phone, delivery note",
          "Send formatted summary to WhatsApp / email",
        ],
        requiredComponents: ["Menu Grid", "Quantity Stepper", "Order Summary Formatter"],
        dataRequirements: ["Static item list (name, price, availability)"],
        integrations: ["WhatsApp deep link or email form relay"],
        responsibilities: "Client provides menu items/prices; staff confirm orders manually.",
        acceptanceCondition: "Given items are selected, when customer submits, a structured summary opens for handoff.",
      },
      scenarioB: {
        title: "Scenario B: Full Cart, Checkout & Order Admin",
        summary: "Persistent cart, customer checkout, automated payment gateway webhooks, and staff order dashboard.",
        pages: "Menu, Cart, Checkout, Order Tracker, Staff Admin (6+ pages)",
        backend: "Database + Auth + Webhook API + Admin Panel",
        payments: "Online payment gateway (cards/UPI) + refunds",
        complexity: "High",
        effortLevel: "Full Platform",
        previewPrimitive: "checkout",
        userWorkflow: [
          "Add items to persistent cart",
          "Pay via embedded card/UPI gateway",
          "Receive live order ID & appear in staff admin queue",
        ],
        requiredComponents: ["Persistent Cart", "Checkout Form", "Payment Webhook Handler", "Order Queue"],
        dataRequirements: ["Items DB, Orders DB, Payment Status, Customer Records"],
        integrations: ["Payment Gateway API + Webhooks + Transactional Email"],
        responsibilities: "Client owns merchant KYC & tax rules; builder implements webhook state machine.",
        acceptanceCondition: "Given valid cart and paid webhook, system persists Paid order in admin queue.",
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
      sharedTaskPrompt: "Task: Patient picks Friday 10:30 AM and books an appointment.",
      scenarioA: {
        title: "Scenario A: Appointment Enquiry Form (Manual Confirmation)",
        summary: "Visitors pick a preferred slot or service; clinic staff confirm manually by phone/WhatsApp.",
        pages: "Home / Services / Book Request (1–3 pages)",
        backend: "Form relay or external calendar embed",
        payments: "Pay at clinic / offline",
        complexity: "Low",
        effortLevel: "Compact MVP",
        previewPrimitive: "form",
        userWorkflow: [
          "Select service & preferred date/time window",
          "Submit contact phone/email",
          "See 'Request received — clinic will confirm' status",
        ],
        requiredComponents: ["Service Selector", "Preferred Time Picker", "Enquiry Submission Banner"],
        dataRequirements: ["Request payload (name, phone, service, preferred window)"],
        integrations: ["Email/WhatsApp alert or Calendly embed"],
        responsibilities: "Clinic staff confirm slots manually and resolve conflicts.",
        acceptanceCondition: "Given enquiry fields are filled, submission delivers request to clinic inbox.",
      },
      scenarioB: {
        title: "Scenario B: Real-Time Slot Booking (Instant Confirmation)",
        summary: "Multi-staff availability rules, double-booking lock, instant confirmation ID, and rescheduling.",
        pages: "Services, Staff Profiles, Live Slot Picker, Patient Portal, Admin (5+ pages)",
        backend: "Database + Slot locking + Notification jobs",
        payments: "Optional booking deposit via gateway",
        complexity: "High",
        effortLevel: "Full Platform",
        previewPrimitive: "calendar",
        userWorkflow: [
          "Select doctor & real-time open slot",
          "Atomic lock reserves slot to block double booking",
          "Instant confirmation ticket + calendar invite sent",
        ],
        requiredComponents: ["Live Slot Grid", "Availability Engine", "Staff Schedule Admin", "Ticket View"],
        dataRequirements: ["Doctors, Working Hours, Blocked Slots, Bookings DB"],
        integrations: ["Database Transactions + SMS/Email Reminder Queue"],
        responsibilities: "Client maintains staff schedules & holidays; builder enforces conflict locking.",
        acceptanceCondition: "Given an open slot, booking locks it immediately so another user cannot claim it.",
      },
      decisiveQuestion: {
        id: "Q_SIM_BOOKING",
        prompt: `Clarifying "${anchorPhrase}": Which booking setup is needed?`,
        options: ["A", "B", "Other", "Not sure"],
        optionLabels: {
          A: "Scenario A — Simple request form with manual confirmation",
          B: "Scenario B — Real-time slot booking with instant confirmation",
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
      sharedTaskPrompt: "Task: Customer completes payment for a $40 order.",
      scenarioA: {
        title: "Scenario A: Payment Link / Manual UPI Confirmation",
        summary: "Order submits first; customer pays via hosted payment link or QR without webhook automation.",
        pages: "Checkout Summary + Payment Confirmation",
        backend: "Minimal (order notification only)",
        payments: "Hosted payment link / manual verification",
        complexity: "Low",
        effortLevel: "Compact MVP",
        previewPrimitive: "booking_confirmation",
        userWorkflow: [
          "Customer sees total + UPI QR / hosted payment link",
          "Pays externally and shares reference or uploads note",
          "Staff verify settlement in bank app",
        ],
        requiredComponents: ["Amount Summary", "Hosted Pay Link / QR Panel", "Pending Verification Receipt"],
        dataRequirements: ["Order ID, Total, Manual Reference Note"],
        integrations: ["Static hosted payment URL"],
        responsibilities: "Client reconciles payments manually before dispatch.",
        acceptanceCondition: "Given checkout summary, customer sees exact payable total and payment link.",
      },
      scenarioB: {
        title: "Scenario B: Integrated Gateway + Webhooks + Refunds",
        summary: "Embedded gateway checkout with signature verification, automated order state, and refund handling.",
        pages: "Checkout + Payment Status + Order Receipt + Admin",
        backend: "Serverless/API + Webhook verifier + Order DB",
        payments: "Cards, UPI, Netbanking + automated refunds",
        complexity: "High",
        effortLevel: "Full Platform",
        previewPrimitive: "checkout",
        userWorkflow: [
          "Customer completes card/UPI modal inside checkout",
          "Signed webhook updates order state to Paid automatically",
          "Automated receipt issued & refundable via admin",
        ],
        requiredComponents: ["Gateway SDK", "Webhook Signature Verifier", "Order Ledger", "Refund Action"],
        dataRequirements: ["Transactions, Webhook Events, Idempotency Keys"],
        integrations: ["Stripe / Razorpay API + Signed Webhooks"],
        responsibilities: "Client supplies merchant account KYC; builder secures webhook validation.",
        acceptanceCondition: "Given valid webhook signature, order transitions from Pending to Paid once.",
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
      sharedTaskPrompt: "Task: Manager reviews daily revenue and updates one record.",
      scenarioA: {
        title: "Scenario A: Read-Only KPI Summary View",
        summary: "Single-role overview showing key metrics from CSV upload or one existing API.",
        pages: "Login + Overview Charts (2 pages)",
        backend: "Thin read-only aggregation",
        payments: "None",
        complexity: "Low",
        effortLevel: "Compact MVP",
        previewPrimitive: "dashboard",
        userWorkflow: [
          "View top-line KPI cards and daily summary table",
          "Filter by date range",
          "Read-only display (no inline edits)",
        ],
        requiredComponents: ["KPI Strip", "Date Range Filter", "Read-Only Summary Table"],
        dataRequirements: ["Aggregated read-only metrics feed / CSV"],
        integrations: ["One read-only JSON endpoint or CSV upload"],
        responsibilities: "Client defines KPI formulas and exports source data.",
        acceptanceCondition: "Given metrics dataset, dashboard renders accurate totals per date filter.",
      },
      scenarioB: {
        title: "Scenario B: Multi-Role Analytics + CRUD + Exports",
        summary: "Role-based access control, live filters, editable records, audit logs, and CSV/PDF reports.",
        pages: "Overview, Data Tables, Role Admin, Reports, Settings (5+ pages)",
        backend: "Full Auth + RBAC + DB + Export workers",
        payments: "Optional team billing",
        complexity: "High",
        effortLevel: "Full Platform",
        previewPrimitive: "approval_workflow",
        userWorkflow: [
          "Sign in with role permissions (Admin vs Viewer)",
          "Edit/approve records inline with audit timestamp",
          "Export filtered CSV/PDF report",
        ],
        requiredComponents: ["RBAC Guard", "Editable Data Grid", "Audit Trail", "CSV Exporter"],
        dataRequirements: ["Users, Roles, Mutable Entities, Audit Events"],
        integrations: ["Auth Provider + Database + Report Generator"],
        responsibilities: "Client supplies role matrix & compliance rules; builder enforces RBAC.",
        acceptanceCondition: "Given Admin role, inline update persists and records actor/timestamp.",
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
      sharedTaskPrompt: "Task: First-time user opens the app on their phone.",
      scenarioA: {
        title: "Scenario A: Responsive Web App (Browser / PWA)",
        summary: "Runs in mobile & desktop browsers via one URL with zero App Store / Play Store review delays.",
        pages: "Core responsive web views",
        backend: "Standard web API",
        payments: "Web checkout if required",
        complexity: "Medium",
        effortLevel: "Moderate Build",
        previewPrimitive: "form",
        userWorkflow: [
          "Open instant web URL in Safari/Chrome",
          "Use mobile-first interface immediately",
          "Optional 'Add to Home Screen' PWA icon",
        ],
        requiredComponents: ["Responsive Shell", "Mobile Navigation", "Web Form/Action Flow"],
        dataRequirements: ["Standard web API state"],
        integrations: ["Custom domain HTTPS hosting"],
        responsibilities: "Client provides domain; single codebase covers mobile & desktop.",
        acceptanceCondition: "Given mobile viewport (375px), all core actions complete with zero horizontal scroll.",
      },
      scenarioB: {
        title: "Scenario B: Native iOS & Android Store Apps",
        summary: "Separate mobile build, store developer accounts, push notifications, and app store submission.",
        pages: "Mobile screens + store compliance screens",
        backend: "API + Push notification service",
        payments: "In-app purchase / store billing rules",
        complexity: "High",
        effortLevel: "Full Platform",
        previewPrimitive: "role_interaction",
        userWorkflow: [
          "Search & install from Apple App Store / Google Play",
          "Grant OS push notification permissions",
          "Sign in with persistent native session",
        ],
        requiredComponents: ["iOS/Android Binary", "Push Notification Handler", "Store Review Compliance"],
        dataRequirements: ["Device tokens, OS permissions, Store metadata"],
        integrations: ["Apple Developer ($99/yr) + Google Play ($25) + APNs/FCM"],
        responsibilities: "Client registers store developer accounts & privacy policy URL.",
        acceptanceCondition: "Given store review approval, signed builds launch cleanly on iOS & Android.",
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
      sharedTaskPrompt: "Task: User signs in to access saved items.",
      scenarioA: {
        title: "Scenario A: Magic Link / Social OAuth Only",
        summary: "Simple passwordless email link or Google sign-in for a single user role.",
        pages: "Sign-in modal + Profile",
        backend: "Managed Auth provider",
        payments: "None",
        complexity: "Low",
        effortLevel: "Compact MVP",
        previewPrimitive: "role_interaction",
        userWorkflow: [
          "Click 'Continue with Email link / Google'",
          "Receive one-click sign-in link",
          "Land directly in single-role account view",
        ],
        requiredComponents: ["Passwordless Sign-In Card", "Session Guard", "Sign-Out Control"],
        dataRequirements: ["User email & provider ID"],
        integrations: ["Managed OAuth / Magic Link provider"],
        responsibilities: "Builder configures auth provider; zero password reset tickets.",
        acceptanceCondition: "Given verified magic link, user session persists across refresh.",
      },
      scenarioB: {
        title: "Scenario B: Multi-Role Auth + Password Reset + Admin",
        summary: "Separate customer/staff permissions, session management, email verification, and user admin.",
        pages: "Sign-in, Register, Reset, Account, Role Admin",
        backend: "RBAC + User DB + Transactional email",
        payments: "None",
        complexity: "High",
        effortLevel: "Moderate Build",
        previewPrimitive: "approval_workflow",
        userWorkflow: [
          "Register with email verification & password policy",
          "Admin assigns Customer vs Staff role",
          "Forgot-password & role-restricted routes enforced",
        ],
        requiredComponents: ["Auth Pages", "Reset Flow", "Role Matrix", "User Admin Table"],
        dataRequirements: ["Password hashes/provider IDs, Roles, Reset Tokens"],
        integrations: ["Auth DB + Transactional Email SMTP"],
        responsibilities: "Client defines staff roles & moderation rules.",
        acceptanceCondition: "Given non-admin user, admin route returns 403 Forbidden.",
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
      sharedTaskPrompt: "Task: Visitor asks 'Are you open on Sunday and what are the charges?'",
      scenarioA: {
        title: "Scenario A: Scripted FAQ Widget / WhatsApp Handoff",
        summary: "Deterministic button-tree answers common questions and forwards leads to WhatsApp/email.",
        pages: "Floating widget on existing pages",
        backend: "Zero AI cost; static FAQ rules",
        payments: "None",
        complexity: "Low",
        effortLevel: "Compact MVP",
        previewPrimitive: "form",
        userWorkflow: [
          "Visitor clicks preset topic button ('Timings' / 'Pricing')",
          "Instant verified answer appears with zero hallucination risk",
          "Falls back to WhatsApp / callback request",
        ],
        requiredComponents: ["FAQ Chip Launcher", "Verified Answer Card", "Callback Handoff"],
        dataRequirements: ["Static Q&A decision tree JSON"],
        integrations: ["Optional WhatsApp link"],
        responsibilities: "Client provides top 8–10 approved FAQ answers.",
        acceptanceCondition: "Given preset topic selection, widget displays exact approved FAQ text.",
      },
      scenarioB: {
        title: "Scenario B: LLM RAG Assistant Over Business Docs",
        summary: "AI-powered chat grounded in uploaded catalogue/docs with rate limiting and moderation.",
        pages: "Chat UI + Admin Knowledge Base uploader",
        backend: "LLM API + Vector/doc index + Guardrails",
        payments: "Ongoing AI API usage",
        complexity: "High",
        effortLevel: "Full Platform",
        previewPrimitive: "approval_workflow",
        userWorkflow: [
          "Visitor types free-form question",
          "Backend retrieves relevant doc snippets + calls LLM API",
          "Displays grounded reply with human fallback banner",
        ],
        requiredComponents: ["Free-Text Chat UI", "Doc Indexer", "Rate Limiter", "Guardrail Fallback"],
        dataRequirements: ["Business Knowledge Docs, Conversation Logs, Rate Limits"],
        integrations: ["External LLM API + Server Proxy + Knowledge Index"],
        responsibilities: "Client funds LLM API quota & maintains accurate source documents.",
        acceptanceCondition: "Given out-of-scope query, assistant declines safely rather than inventing policy.",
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

function buildGenericFallbackScenario(text: string): SimulatorScenario | null {
  const m = /\b(website|site|portal|platform|system|tool|landing\s+page)\b/i.exec(text);
  if (!m) return null;
  const anchorPhrase = m[0];
  const anchorOffsets: [number, number] = [m.index, m.index + m[0].length];
  return {
    id: "sim_generic_scope",
    label: "HYPOTHETICAL",
    hypothetical: true,
    provenance: "hypothetical",
    anchorPhrase,
    anchorOffsets,
    sharedTaskPrompt: "Task: Client updates a headline and visitors send an enquiry.",
    scenarioA: {
      title: "Scenario A: Static Brochure + Enquiry Form",
      summary: "Fast fixed pages coded once; content changes go through developer, enquiries hit email.",
      pages: "1–5 static pages",
      backend: "None (static hosting + form relay)",
      payments: "None",
      complexity: "Low",
      effortLevel: "Compact MVP",
      previewPrimitive: "form",
      userWorkflow: [
        "Visitor reads services & portfolio",
        "Submits contact enquiry form",
        "Email notification sent to owner",
      ],
      requiredComponents: ["Page Sections", "Validated Contact Form"],
      dataRequirements: ["Static copy & images"],
      integrations: ["Form notification relay"],
      responsibilities: "Client sends final copy upfront; builder deploys static site.",
      acceptanceCondition: "Given valid enquiry fields, form delivers message with confirmation notice.",
    },
    scenarioB: {
      title: "Scenario B: Editable CMS + Dynamic Sections",
      summary: "Client logs into a content dashboard to publish new pages, blogs, or updates independently.",
      pages: "Public pages + CMS Admin",
      backend: "CMS / Database + Media storage + Auth",
      payments: "Optional hosting/CMS plan",
      complexity: "Medium",
      effortLevel: "Moderate Build",
      previewPrimitive: "dashboard",
      userWorkflow: [
        "Owner logs into CMS editor",
        "Updates text/photos and clicks Publish",
        "Live site updates without code deployment",
      ],
      requiredComponents: ["Dynamic Templates", "CMS Schema", "Media Uploader", "Admin Auth"],
      dataRequirements: ["Editable Page Models, Media Assets, Admin Users"],
      integrations: ["Headless CMS or Database + Auth"],
      responsibilities: "Client manages ongoing content updates after training handover.",
      acceptanceCondition: "Given an authorized editor publishes a change, live page reflects it safely.",
    },
    decisiveQuestion: {
      id: "Q_SIM_GENERIC",
      prompt: `Clarifying "${anchorPhrase}": Should pages be static v1 or self-editable via a CMS?`,
      options: ["A", "B", "Other", "Not sure"],
      optionLabels: {
        A: "Scenario A — Static pages + contact enquiry form",
        B: "Scenario B — Editable CMS admin to update pages anytime",
        Other: "Other setup",
        "Not sure": "Not sure yet",
      },
    },
  };
}

function inferPreviewPrimitive(hint: string): PreviewPrimitiveKind {
  const h = hint.toLowerCase();
  if (/calendar|slot|book|appoint/.test(h)) return "calendar";
  if (/checkout|pay|cart/.test(h)) return "checkout";
  if (/menu|catalog|product|shop/.test(h)) return "catalogue";
  if (/dash|kpi|chart|report/.test(h)) return "dashboard";
  if (/role|auth|login/.test(h)) return "role_interaction";
  if (/approv|workflow/.test(h)) return "approval_workflow";
  if (/confirm|receipt/.test(h)) return "booking_confirmation";
  return "form";
}

/**
 * Generates explicitly HYPOTHETICAL Scope Collision scenarios anchored to
 * high-variance phrases in `originalText`. Merges validated AI hypothetical branches
 * safely (predefined React primitives only, zero executable JS/HTML).
 */
export function generateScenarios(
  originalText: string,
  aiBranches?: ProposedAiBranch[]
): SimulatorScenario[] {
  const text = typeof originalText === "string" ? originalText : "";
  const scenarios: SimulatorScenario[] = [];

  for (const tpl of SCENARIO_TEMPLATES) {
    const m = tpl.pattern.exec(text);
    if (!m) continue;
    const prefix = text.slice(Math.max(0, m.index - 14), m.index).toLowerCase();
    if (/\b(no|not|without|skip|never)\s+$/.test(prefix)) continue;

    scenarios.push(tpl.build(m[0], [m.index, m.index + m[0].length]));
  }

  // Merge validated AI-proposed hypothetical branches if anchored verbatim in text and not duplicating existing anchors
  if (aiBranches?.length) {
    for (let i = 0; i < aiBranches.length; i++) {
      const br = aiBranches[i];
      const idx = text.indexOf(br.anchorPhrase);
      if (idx < 0) continue;
      const prefix = text.slice(Math.max(0, idx - 14), idx).toLowerCase();
      if (/\b(no|not|without|skip|never)\s+$/.test(prefix)) continue;
      const alreadyCovered = scenarios.some(
        (s) => s.anchorPhrase.toLowerCase() === br.anchorPhrase.toLowerCase()
      );
      if (alreadyCovered) continue;

      const primB = inferPreviewPrimitive(br.domainHint);
      scenarios.push({
        id: `sim_ai_${i + 1}`,
        label: "HYPOTHETICAL",
        hypothetical: true,
        provenance: "hypothetical",
        anchorPhrase: br.anchorPhrase,
        anchorOffsets: [idx, idx + br.anchorPhrase.length],
        aiGenerated: true,
        sharedTaskPrompt: `Task: User interacts with "${br.anchorPhrase}" in v1.`,
        scenarioA: {
          title: `Scenario A: ${br.optionATitle}`,
          summary: br.optionASummary,
          pages: br.pagesA || "Compact 1–3 views",
          backend: br.backendA || "Minimal / form handoff",
          payments: "None / manual",
          complexity: "Low",
          effortLevel: "Compact MVP",
          previewPrimitive: "form",
          userWorkflow: ["Simple user input", "Structured submission", "Manual owner follow-up"],
          requiredComponents: ["Clean Input Form", "Submission Feedback"],
          dataRequirements: ["Minimal submission payload"],
          integrations: ["Notification relay"],
          responsibilities: "Owner confirms incoming requests manually.",
          acceptanceCondition: `Given "${br.anchorPhrase}", user submits cleanly in <= 3 fields.`,
        },
        scenarioB: {
          title: `Scenario B: ${br.optionBTitle}`,
          summary: br.optionBSummary,
          pages: br.pagesB || "Multi-view workflow + admin",
          backend: br.backendB || "Stateful DB + API + roles",
          payments: "Optional gateway integration",
          complexity: "High",
          effortLevel: "Full Platform",
          previewPrimitive: primB,
          userWorkflow: ["Interactive selection", "Live validation & state persistence", "Admin tracking"],
          requiredComponents: ["Stateful Workflow View", "Backend API", "Admin Queue"],
          dataRequirements: ["Persisted entities, audit state, permissions"],
          integrations: ["Database + Auth / API"],
          responsibilities: "Client maintains operational rules & approvals.",
          acceptanceCondition: `Given "${br.anchorPhrase}", state persists and triggers verified output.`,
        },
        decisiveQuestion: {
          id: `Q_SIM_AI_${i + 1}`,
          prompt: `Clarifying "${br.anchorPhrase}": Do you want Option A or Option B?`,
          options: ["A", "B", "Other", "Not sure"],
          optionLabels: {
            A: `Scenario A — ${br.optionATitle}`,
            B: `Scenario B — ${br.optionBTitle}`,
            Other: "Other custom workflow",
            "Not sure": "Not sure yet",
          },
        },
      });
    }
  }

  // Lightweight generic preview ONLY when zero domain templates/branches matched
  if (scenarios.length === 0 && text.trim().length > 0) {
    const generic = buildGenericFallbackScenario(text);
    if (generic) scenarios.push(generic);
  }

  return scenarios;
}

/**
 * Selecting Scenario A or B creates a PROPOSED decision requiring explicit confirmation.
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
