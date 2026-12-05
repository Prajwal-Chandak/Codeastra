export interface PiiRedactionItem {
  token: string;
  original: string;
  kind: "email" | "phone" | "price";
}

export interface PiiMaskResult {
  maskedText: string;
  redactions: PiiRedactionItem[];
}

/**
 * Masks emails, phone numbers, and monetary amounts locally before sending
 * text to the server extraction endpoint.
 */
export function maskPiiBeforeSend(text: string): PiiMaskResult {
  const redactions: PiiRedactionItem[] = [];
  let emailIdx = 1;
  let phoneIdx = 1;
  let priceIdx = 1;

  // 1. Emails
  let masked = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    (match) => {
      const token = `[EMAIL_${emailIdx++}]`;
      redactions.push({ token, original: match, kind: "email" });
      return token;
    }
  );

  // 2. Prices / currency before phones so large currency numbers are never mistaken for phones
  masked = masked.replace(
    /(?:[$₹€£]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?[kKmM])?|\b(?:Rs\.?|INR|USD|EUR)\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?[kKmM])?\b)/g,
    (match) => {
      const token = `[AMOUNT_${priceIdx++}]`;
      redactions.push({ token, original: match, kind: "price" });
      return token;
    }
  );

  // 3. Phone numbers (supports +91 98765-43210, (555) 123-4567, 10-digit numbers)
  masked = masked.replace(
    /(?:\+?\d{1,3}[\s.-]+)?(?:\(?\d{2,5}\)?[\s.-]*){1,2}\d{4,6}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) return match;
      const token = `[PHONE_${phoneIdx++}]`;
      redactions.push({ token, original: match.trim(), kind: "phone" });
      return match.startsWith(" ") ? ` ${token}` : token;
    }
  );

  return { maskedText: masked, redactions };
}

export function restorePiiTokens(text: string, redactions: PiiRedactionItem[]): string {
  let restored = text;
  for (const r of redactions) {
    restored = restored.split(r.token).join(r.original);
  }
  return restored;
}
