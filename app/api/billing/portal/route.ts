import { NextResponse, type NextRequest } from "next/server";
import { getLatestSubscriptionSnapshotForUser } from "@/lib/billing-entitlement";
import { sanitizeRelativeRedirect } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase/server";
import { getStripeServerClient } from "@/lib/stripe";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  const snapshot = await getLatestSubscriptionSnapshotForUser(user.id);
  const customerId = snapshot?.customerId;
  const returnTo =
    sanitizeRelativeRedirect(request.nextUrl.searchParams.get("return_to")) ?? "/dashboard/account";

  if (!customerId) {
    return NextResponse.redirect(new URL(returnTo, request.url));
  }

  const stripe = getStripeServerClient();
  const portal = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: new URL(returnTo, request.url).toString(),
  });

  return NextResponse.redirect(portal.url);
}
