import type { JsonObject } from "@/lib/integrations/core/types";

export function asObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

export function parseJsonObject(rawBody: string): JsonObject {
  return asObject(JSON.parse(rawBody));
}

export function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toText(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

export function toExternalId(value: unknown): string | null {
  return toText(value);
}

export function toTrackingId(value: unknown): string | null {
  const text = toText(value);
  if (!text) return null;
  return text.startsWith("trk:") ? text.slice(4) : text;
}
