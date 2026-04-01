import path from "node:path";
import assert from "node:assert/strict";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/billing/checkout-session/route";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.vercel.production.local") });

async function createAuthenticatedBearerToken() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !serviceRole || !anon) {
    throw new Error("missing_supabase_env_for_route_test");
  }

  const admin = createClient(url, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const publicClient = createClient(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const email = `billing-e2e-${Date.now()}@origemads.local`;
  const password = `Tmp!${Date.now()}Aa`;

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (created.error || !created.data?.user?.id) {
    throw created.error ?? new Error("create_user_failed");
  }

  const userId = created.data.user.id;
  const tenantResult = await admin.rpc("create_tenant_for_user", {
    p_user_id: userId,
    p_email: email,
  });

  if (tenantResult.error || !tenantResult.data) {
    throw tenantResult.error ?? new Error("create_tenant_failed");
  }

  const signIn = await publicClient.auth.signInWithPassword({ email, password });

  if (signIn.error || !signIn.data?.session?.access_token) {
    throw signIn.error ?? new Error("signin_failed");
  }

  return signIn.data.session.access_token;
}

async function run() {
  const noAuthRequest = new NextRequest("http://localhost:3000/api/billing/checkout-session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ plan: "protecao" }),
  });
  const noAuthResponse = await POST(noAuthRequest);
  const noAuthBody = await noAuthResponse.json();
  assert.equal(noAuthResponse.status, 401);

  const bearerToken = await createAuthenticatedBearerToken();

  const invalidPlanRequest = new NextRequest(
    "http://localhost:3000/api/billing/checkout-session",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${bearerToken}`,
      },
      body: JSON.stringify({ plan: "plano_invalido" }),
    }
  );
  const invalidPlanResponse = await POST(invalidPlanRequest);
  const invalidPlanBody = await invalidPlanResponse.json();
  assert.equal(invalidPlanResponse.status, 400);

  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    throw new Error("missing_STRIPE_SECRET_KEY_for_route_test");
  }

  const stripe = new Stripe(stripeSecretKey);
  const product = await stripe.products.create({
    name: `Origem Ads Protecao Route Test ${Date.now()}`,
  });
  const price = await stripe.prices.create({
    product: product.id,
    currency: "brl",
    unit_amount: 19700,
    recurring: { interval: "month" },
  });
  process.env.STRIPE_PRICE_PROTECAO = price.id;

  const validPlanRequest = new NextRequest("http://localhost:3000/api/billing/checkout-session", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${bearerToken}`,
    },
    body: JSON.stringify({ plan: "protecao" }),
  });
  const validPlanResponse = await POST(validPlanRequest);
  const validPlanBody = await validPlanResponse.json();
  assert.equal(validPlanResponse.status, 200);
  assert.equal(typeof validPlanBody?.checkoutUrl, "string");
  assert.equal(validPlanBody.checkoutUrl.startsWith("https://"), true);

  process.stdout.write(
    `${JSON.stringify(
      {
        no_auth: { status: noAuthResponse.status, body: noAuthBody },
        invalid_plan: { status: invalidPlanResponse.status, body: invalidPlanBody },
        valid_plan: {
          status: validPlanResponse.status,
          checkoutUrl: validPlanBody.checkoutUrl,
          selectedPlan: validPlanBody.selectedPlan,
          selectedBucket: validPlanBody.selectedBucket,
        },
      },
      null,
      2
    )}\n`
  );
}

run().catch((error) => {
  process.stderr.write(
    `BILLING_CHECKOUT_SESSION_ROUTE_TEST_ERROR: ${
      error instanceof Error ? error.message : "unknown_error"
    }\n`
  );
  process.exit(1);
});
