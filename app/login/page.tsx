import LoginClient, { type AuthMode, type PlanType } from "./LoginClient";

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

function normalizePlan(value: string | null): PlanType | null {
  return value === "starter" || value === "pro" ? value : null;
}

function normalizeNext(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }

  return value;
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

  return (
    <LoginClient
      initialMode={normalizeMode(modeValue)}
      initialPlan={normalizePlan(planValue)}
      initialNext={normalizeNext(nextValue)}
    />
  );
}
