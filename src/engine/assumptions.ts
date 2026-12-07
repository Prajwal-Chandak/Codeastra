import type { DecisionGraph } from "./graph.ts";
import type { QuestionTemplate, RequirementRecord, SilentAssumption, SimulatorScenario } from "./types.ts";

interface AssumptionRule {
  id: string;
  title: string;
  category: SilentAssumption["category"];
  contextPattern: RegExp;
  confirmedOrExcludedPattern: RegExp;
  whyArises: string;
  relatedDecisionId?: string;
  suggestedQuestion: string;
  questionOptions: string[];
}

const ASSUMPTION_RULES: AssumptionRule[] = [
  {
    id: "assump_accounts",
    title: "Customer Accounts, Profiles & Password Reset",
    category: "features",
    contextPattern: /\b(order|ordering|store|e-?commerce|shop|booking|appointment|dashboard|portal|web\s+app|mobile\s+app)\b/i,
    confirmedOrExcludedPattern: /\b(login|auth|authentication|account|accounts|sign\s*in|guest\s+only)\b/i,
    whyArises: "Interactive ordering/booking requests often trigger implicit assumptions about saved user accounts unless guest-only checkout is stated.",
    relatedDecisionId: "D3_AUTH",
    suggestedQuestion: "Should users complete actions as guests, or do they require personal accounts/login?",
    questionOptions: ["(A) Guest flow only (no login)", "(B) User accounts & login required"],
  },
  {
    id: "assump_payments",
    title: "Online Payment Gateway & Refund Handling",
    category: "payments",
    contextPattern: /\b(order|ordering|store|e-?commerce|shop|checkout|booking|appointment|subscription)\b/i,
    confirmedOrExcludedPattern: /\b(payment|payments|gateway|upi|stripe|razorpay|cash\s+on\s+delivery|pay\s+at\s+clinic|free)\b/i,
    whyArises: "Commercial transactions imply online checkout/webhooks unless cash-on-delivery, manual UPI, or zero-payment enquiries are agreed.",
    relatedDecisionId: "D2_PAYMENTS",
    suggestedQuestion: "Do customers pay online via gateway, or pay offline / via manual payment link?",
    questionOptions: ["(A) Offline / payment link", "(B) Integrated payment gateway"],
  },
  {
    id: "assump_admin",
    title: "Staff / Admin Management Panel",
    category: "features",
    contextPattern: /\b(order|ordering|store|e-?commerce|booking|appointment|menu|catalogue|catalog|dashboard)\b/i,
    confirmedOrExcludedPattern: /\b(admin|staff\s+panel|cms|manage\s+orders|backoffice)\b/i,
    whyArises: "Without an explicit admin/CMS scope, builders may either over-build an admin dashboard or hardcode data the client expected to edit.",
    relatedDecisionId: "D1_FLOW",
    suggestedQuestion: "How will staff view/update items or bookings: WhatsApp/email alerts or a dedicated admin panel?",
    questionOptions: ["(A) Email / WhatsApp alerts + static data", "(B) Dedicated Staff Admin Panel"],
  },
  {
    id: "assump_notifications",
    title: "Automated Email / SMS / WhatsApp Notifications",
    category: "features",
    contextPattern: /\b(booking|appointment|order|ordering|contact\s+form|enquiry|reservation)\b/i,
    confirmedOrExcludedPattern: /\b(sms|email\s+notification|reminder|whatsapp\s+alert|push\s+notification)\b/i,
    whyArises: "Booking and form requests often hide expectations around automated customer confirmations, SMS reminders, or owner alerts.",
    suggestedQuestion: "Which notifications are required on submission: owner email only, or automated SMS/WhatsApp reminders?",
    questionOptions: ["(A) Simple email alert to owner", "(B) Automated customer SMS/WhatsApp + email"],
  },
  {
    id: "assump_inventory",
    title: "Live Inventory & Out-of-Stock Tracking",
    category: "features",
    contextPattern: /\b(store|e-?commerce|shop|catalogue|catalog|product)\b/i,
    confirmedOrExcludedPattern: /\b(inventory|stock|sku|warehouse)\b/i,
    whyArises: "Product catalogues and stores frequently expand mid-build when stock counts, variants, or out-of-stock locks are assumed.",
    suggestedQuestion: "Do products need real-time stock quantities, or simple manual availability toggles?",
    questionOptions: ["(A) Simple available / unavailable toggle", "(B) Automated inventory count tracking"],
  },
  {
    id: "assump_delivery",
    title: "Delivery Zones, Shipping Fees & Pickup Rules",
    category: "features",
    contextPattern: /\b(food\s+ordering|online\s+ordering|store|e-?commerce|shop|restaurant|bakery)\b/i,
    confirmedOrExcludedPattern: /\b(delivery|shipping|pickup|courier|logistics)\b/i,
    whyArises: "Ordering workflows require clarity on pickup-only vs local radius delivery vs shipping fee calculation.",
    suggestedQuestion: "Is fulfillment pickup-only, local fixed-fee delivery, or tiered shipping rates?",
    questionOptions: ["(A) Pickup / manual delivery quote", "(B) Automated distance/zone shipping rules"],
  },
];

/**
 * Context-aware Silent Assumption Detector (zero AI calls).
 * Finds unstated implementation assumptions relevant to the project while strictly
 * distinguishing explicit exclusions from missing information and avoiding duplicate prompts.
 */
export function detectSilentAssumptions(
  originalText: string,
  records: RequirementRecord[],
  scenarios: SimulatorScenario[],
  graph: DecisionGraph,
  dismissedIds: Set<string>,
  queuedIds: Set<string>
): SilentAssumption[] {
  const combinedEvidenceContext =
    originalText + " " + scenarios.map((s) => s.anchorPhrase).join(" ");
  const detected: SilentAssumption[] = [];

  for (const rule of ASSUMPTION_RULES) {
    if (!rule.contextPattern.test(combinedEvidenceContext)) continue;

    // Skip if already explicitly CONFIRMED or explicitly EXCLUDED in records
    const matchingRec = records.find(
      (r) =>
        r.status === "confirmed" &&
        !r.stale_evidence &&
        (rule.confirmedOrExcludedPattern.test(r.statement) ||
          rule.confirmedOrExcludedPattern.test(r.source_quote ?? "") ||
          rule.confirmedOrExcludedPattern.test(r.reply_quote ?? ""))
    );
    if (matchingRec) continue;

    // Also skip if text explicitly negates that topic ("no login required", "no payments")
    const explicitExclusionMatch = records.some(
      (r) =>
        r.polarity === "excluded" &&
        rule.confirmedOrExcludedPattern.test(`${r.statement} ${r.source_quote ?? ""}`)
    );
    if (explicitExclusionMatch) continue;

    // Skip if related decision node was already marked resolved/not-applicable
    if (rule.relatedDecisionId && graph.nodes.get(rule.relatedDecisionId)?.resolved) {
      continue;
    }

    // Check if there is a tentative/unclear cue related to this rule
    const partialRec = records.find(
      (r) =>
        r.status === "unclear" &&
        (rule.confirmedOrExcludedPattern.test(r.statement) ||
          rule.confirmedOrExcludedPattern.test(r.source_quote ?? ""))
    );

    const status: SilentAssumption["status"] = dismissedIds.has(rule.id)
      ? "dismissed"
      : queuedIds.has(rule.id)
      ? "queued"
      : "active";

    detected.push({
      id: rule.id,
      title: rule.title,
      category: rule.category,
      whyArises: rule.whyArises,
      supportingEvidenceFound: false,
      evidenceNote: partialRec
        ? `Only tentative/unclear wording found ("${partialRec.source_quote ?? partialRec.statement}") — not confirmed.`
        : "Not stated in client message (unstated assumption risk — neither confirmed nor excluded).",
      relatedDecisionId: rule.relatedDecisionId,
      suggestedQuestion: rule.suggestedQuestion,
      questionOptions: rule.questionOptions,
      status,
    });
  }

  return detected;
}

/**
 * Converts a Silent Assumption into a non-duplicate QuestionTemplate for the DAG ranker
 * without inserting anything into Confirmed scope.
 */
export function buildQuestionFromAssumption(
  assumption: SilentAssumption,
  graph: DecisionGraph
): { decisionNodeId: string; question: QuestionTemplate } | null {
  const alreadyAsked = graph.questions.some(
    (q) =>
      q.id === `Q_${assumption.id}` ||
      q.prompt.toLowerCase().includes(assumption.title.toLowerCase().split(" ")[0])
  );
  if (alreadyAsked && assumption.relatedDecisionId && graph.nodes.has(assumption.relatedDecisionId)) {
    return null;
  }

  const targetDecisionId =
    assumption.relatedDecisionId && graph.nodes.has(assumption.relatedDecisionId)
      ? assumption.relatedDecisionId
      : `D_${assumption.id.toUpperCase()}`;

  return {
    decisionNodeId: targetDecisionId,
    question: {
      id: `Q_${assumption.id}`,
      prompt: assumption.suggestedQuestion,
      options: assumption.questionOptions,
      relevance: { [targetDecisionId]: 1.0 },
      effort: 1.4,
      targetCategory: assumption.category,
    },
  };
}
