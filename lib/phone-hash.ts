import crypto from "crypto";

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizePhoneCandidate(value: unknown): string | null {
  const raw = asNonEmptyString(value);
  if (!raw) {
    return null;
  }

  let digits = raw.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return digits;
}

export function hashPhoneCandidate(value: unknown): string | null {
  const normalized = normalizePhoneCandidate(value);

  if (!normalized) {
    return null;
  }

  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export function resolvePhoneHashCandidate(values: unknown[]): string | null {
  for (const value of values) {
    const directHash = asNonEmptyString(value);
    if (directHash) {
      if (/^[a-f0-9]{64}$/i.test(directHash)) {
        return directHash.toLowerCase();
      }
    }

    const derivedHash = hashPhoneCandidate(value);
    if (derivedHash) {
      return derivedHash;
    }
  }

  return null;
}
