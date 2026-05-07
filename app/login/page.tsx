import LoginClient, { type AuthMode } from "./LoginClient";
import { redirect } from "next/navigation";
import { normalizePlan, sanitizeRelativeRedirect } from "@/lib/auth-redirect";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toSingle(value: string | string[] | undefined): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return null;
}

function normalizeMode(value: string | null): AuthMode {
  return value === "signup" || value === "login" ? value : "login";
}

function normalizePathname(value: string): string {
  const pathname = value.split(/[?#]/, 1)[0] ?? "/";
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isRecoveryNext(value: string | null): boolean {
  if (!value) return false;

  const candidates = [value];

  try {
    const decoded = decodeURIComponent(value);
    if (decoded !== value) {
      candidates.push(decoded);
    }
  } catch {
    // ignore invalid encoding and keep raw comparison only
  }

  return candidates.some(
    (candidate) => normalizePathname(candidate) === "/recuperar-senha"
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const modeValue = toSingle(params.mode) ?? toSingle(params.auth);
  const planValue = toSingle(params.plan);
  const nextValue = toSingle(params.next);
  const errorValue = toSingle(params.error);
  const noticeValue = toSingle(params.notice);

  console.log("[login-page] nextValue", nextValue);
  console.log("[login-page] isRecoveryNext", isRecoveryNext(nextValue));

  if (isRecoveryNext(nextValue)) {
    redirect("/recuperar-senha");
  }

  return (
    <LoginClient
      initialMode={normalizeMode(modeValue)}
      initialPlan={normalizePlan(planValue)}
      initialNext={sanitizeRelativeRedirect(nextValue)}
      initialError={errorValue}
      initialNotice={noticeValue}
    />
  );
}

