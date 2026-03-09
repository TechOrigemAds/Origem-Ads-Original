import { randomBytes } from "node:crypto";

const NANOID_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function nanoid(size: number): string {
  const bytes = randomBytes(size);
  let id = "";

  for (let index = 0; index < size; index += 1) {
    id += NANOID_ALPHABET[bytes[index] % NANOID_ALPHABET.length];
  }

  return id;
}

export function generateClickId(): string {
  return `CLK_${nanoid(10)}`;
}

export function generateRefCode(): string {
  return nanoid(6).toUpperCase();
}

export function generateTrackingIdentifiers(): { clickId: string; refCode: string } {
  return {
    clickId: generateClickId(),
    refCode: generateRefCode(),
  };
}
