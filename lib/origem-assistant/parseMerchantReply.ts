export type ParsedMerchantReply = {
  status: "parsed" | "ambiguous" | "invalid";
  itemIndex?: number;
  shortRef?: string;
  action: "sale" | "appointment" | "no_sale" | "unknown";
  amount?: number;
  currency?: "BRL";
  externalOrderId?: string;
  reason?: string;
  rawText: string;
};

const SHORT_REF_PATTERN = /^OA-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{5}$/;
const SALE_WORDS = new Set(["venda", "vendeu", "vendido", "comprou", "compra"]);
const APPOINTMENT_WORDS = new Set([
  "agendou",
  "agendamento",
  "agendado",
  "agenda",
]);
const NO_SALE_WORDS = new Set([
  "nao",
  "nada",
  "recusou",
  "cancelou",
  "desistiu",
]);

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function normalizeKeyword(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizeShortRef(value: string): string | null {
  const normalized = value.trim().toUpperCase();
  return SHORT_REF_PATTERN.test(normalized) ? normalized : null;
}

function parseMoneyToken(value: string): number | null {
  const normalized = value.trim().replace(/^R\$\s*/i, "");
  if (!/^\d+(?:\.\d{3})*(?:,\d+)?$/.test(normalized) && !/^\d+$/.test(normalized)) {
    return null;
  }

  const canonical = normalized.replace(/\./g, "").replace(",", ".");
  const parsed = Number(canonical);
  return Number.isFinite(parsed) ? parsed : null;
}

function findAction(tokens: string[]): ParsedMerchantReply["action"] {
  for (const token of tokens) {
    const keyword = normalizeKeyword(token);
    if (SALE_WORDS.has(keyword)) return "sale";
    if (APPOINTMENT_WORDS.has(keyword)) return "appointment";
    if (NO_SALE_WORDS.has(keyword)) return "no_sale";
  }

  return "unknown";
}

function findExternalOrderId(tokens: string[]): string | undefined {
  for (let index = 0; index < tokens.length - 1; index += 1) {
    if (normalizeKeyword(tokens[index]) === "pedido") {
      const orderId = tokens[index + 1]?.trim();
      return orderId || undefined;
    }
  }

  return undefined;
}

function findAmount(tokens: string[]): number | undefined {
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const previous = index > 0 ? normalizeKeyword(tokens[index - 1]) : "";

    if (previous === "pedido") {
      continue;
    }

    if (/^R\$$/i.test(token)) {
      const next = tokens[index + 1];
      if (!next || normalizeKeyword(next) === "pedido") continue;
      const parsed = parseMoneyToken(next);
      if (parsed !== null) return parsed;
      continue;
    }

    const parsed = parseMoneyToken(token);
    if (parsed !== null) return parsed;
  }

  return undefined;
}

export function parseMerchantReply(rawText: string): ParsedMerchantReply {
  const normalizedText = normalizeWhitespace(rawText);
  const base: ParsedMerchantReply = {
    status: "ambiguous",
    action: "unknown",
    rawText,
  };

  if (!normalizedText) {
    return { ...base, reason: "empty_text" };
  }

  if (/\btenant[_-]?id\b/i.test(normalizedText)) {
    return {
      ...base,
      status: "invalid",
      reason: "tenant_id_not_allowed",
    };
  }

  const tokens = normalizedText.split(" ");
  let parseTokens = [...tokens];
  let itemIndex: number | undefined;
  let shortRef: string | undefined;

  const firstToken = parseTokens[0];
  const firstTokenUpper = firstToken.toUpperCase();

  if (firstTokenUpper.startsWith("OA-")) {
    const parsedShortRef = normalizeShortRef(firstToken);
    if (!parsedShortRef) {
      return {
        ...base,
        reason: "invalid_short_ref",
      };
    }

    shortRef = parsedShortRef;
    parseTokens = parseTokens.slice(1);
  } else if (/^\d+$/.test(firstToken) && parseTokens.length > 1) {
    itemIndex = Number(firstToken);
    parseTokens = parseTokens.slice(1);
  }

  const action = findAction(parseTokens);
  const externalOrderId = findExternalOrderId(parseTokens);
  const amount = action === "sale" ? findAmount(parseTokens) : undefined;

  const result: ParsedMerchantReply = {
    status: "ambiguous",
    action,
    rawText,
    ...(itemIndex !== undefined ? { itemIndex } : {}),
    ...(shortRef ? { shortRef } : {}),
    ...(externalOrderId ? { externalOrderId } : {}),
  };

  if (action === "sale") {
    if (amount === undefined) {
      return { ...result, reason: "missing_amount" };
    }

    if (amount <= 0) {
      return {
        ...result,
        status: "invalid",
        amount,
        currency: "BRL",
        reason: "invalid_amount",
      };
    }

    return {
      ...result,
      status: "parsed",
      amount,
      currency: "BRL",
    };
  }

  if (action === "appointment" || action === "no_sale") {
    return {
      ...result,
      status: "parsed",
    };
  }

  return {
    ...result,
    reason: "unknown_action",
  };
}
