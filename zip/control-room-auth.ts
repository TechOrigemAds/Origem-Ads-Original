import { createHmac, timingSafeEqual } from "node:crypto";

export const CONTROL_ROOM_COOKIE_NAME = "origem_control_room";
const DEFAULT_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 8;

const HARDCODED_CONTROL_ROOM_EMAIL = "admin@origemads.com.br";
const HARDCODED_CONTROL_ROOM_PASSWORD = "Vertebr@t4";

function normalizeEmail(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

function decodeCookieValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function getControlRoomSecret(): string {
  return process.env.CONTROL_ROOM_SECRET?.trim() ?? "";
}

export function getControlRoomConfig() {
  const adminEmail = normalizeEmail(
    process.env.CONTROL_ROOM_ADMIN_EMAIL || HARDCODED_CONTROL_ROOM_EMAIL
  );
  const adminPassword =
    process.env.CONTROL_ROOM_ADMIN_PASSWORD?.trim() || HARDCODED_CONTROL_ROOM_PASSWORD;
  const secret = getControlRoomSecret();

  return {
    adminEmail,
    adminPassword,
    secret,
  };
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function createControlRoomSession(email: string): string | null {
  const { adminEmail, secret } = getControlRoomConfig();
  const normalizedEmail = normalizeEmail(email);

  if (!secret || !adminEmail || normalizedEmail !== adminEmail) {
    return null;
  }

  const signature = signPayload(normalizedEmail, secret);
  return `${normalizedEmail}.${signature}`;
}

export function verifyControlRoomSession(
  sessionValue: string | null | undefined
): boolean {
  const { adminEmail, secret } = getControlRoomConfig();

  if (!sessionValue || !secret || !adminEmail) {
    return false;
  }

  const separatorIndex = sessionValue.lastIndexOf(".");

  if (separatorIndex <= 0 || separatorIndex === sessionValue.length - 1) {
    return false;
  }

  const rawEmail = sessionValue.slice(0, separatorIndex);
  const rawSignature = sessionValue.slice(separatorIndex + 1);

  if (!rawEmail || !rawSignature) {
    return false;
  }

  const normalizedEmail = normalizeEmail(decodeCookieValue(rawEmail));

  if (normalizedEmail !== adminEmail) {
    return false;
  }

  const expectedSignature = signPayload(normalizedEmail, secret);
  const providedBuffer = Buffer.from(rawSignature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

export function matchesControlRoomCredentials(params: {
  email: string | null | undefined;
  password: string | null | undefined;
}): boolean {
  const { adminEmail, adminPassword } = getControlRoomConfig();
  const normalizedEmail = normalizeEmail(params.email);
  const password = params.password?.trim() ?? "";

  if (!adminEmail || !adminPassword) {
    return false;
  }

  return normalizedEmail === adminEmail && password === adminPassword;
}

export function getControlRoomCookieOptions() {
  return {
    name: CONTROL_ROOM_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/grid/alpha-7e91c2-monitor",
    maxAge: DEFAULT_COOKIE_MAX_AGE_SECONDS,
  };
}