import { redirect } from "next/navigation";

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

export default async function ConnectAdsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const plan = toSingle(params.plan);

  const setupUrl = new URLSearchParams({ onboarding: "connect-ads" });

  if (plan === "starter" || plan === "pro") {
    setupUrl.set("plan", plan);
  }

  redirect(`/setup?${setupUrl.toString()}`);
}
