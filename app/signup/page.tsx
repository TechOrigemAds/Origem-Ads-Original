import LoginClient, { type PlanType } from "../login/LoginClient";
import { sanitizeRelativeRedirect } from "@/lib/auth-redirect";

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

function normalizePlan(value: string | null): PlanType | null {
  return value === "starter" || value === "pro" ? value : null;
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const planValue = toSingle(params.plan);
  const nextValue = toSingle(params.next);
  const errorValue = toSingle(params.error);
  const noticeValue = toSingle(params.notice);

  return (
    <LoginClient
      initialMode="signup"
      initialPlan={normalizePlan(planValue)}
      initialNext={sanitizeRelativeRedirect(nextValue)}
      initialError={errorValue}
      initialNotice={noticeValue}
    />
  );
}
