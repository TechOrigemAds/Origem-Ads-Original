import assert from "node:assert/strict";
import { resolveCommercialPlan } from "@/lib/plans/commercialPlanResolution";

function runTest(name: string, testFn: () => void) {
  try {
    testFn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`fail - ${name}`);
    throw error;
  }
}

runTest("active subscription with explicit plan lucro resolves lucro", () => {
  const result = resolveCommercialPlan({
    subscriptionRows: [{ active: true, plan_code: "lucro", updated_at: "2026-04-06T00:00:00Z" }],
    tenantPlanCode: "protecao",
    tenantCapabilitiesPlanCode: "protecao",
  });

  assert.equal(result.planCode, "lucro");
  assert.equal(result.source, "subscriptions");
});

runTest("active subscription with active status and null stripe price resolves lucro", () => {
  const result = resolveCommercialPlan({
    subscriptionRows: [
      {
        active: true,
        stripe_status: "active",
        stripe_price_id: null,
        updated_at: "2026-04-06T00:00:00Z",
      },
    ],
    tenantPlanCode: null,
    tenantCapabilitiesPlanCode: null,
  });

  assert.equal(result.planCode, "lucro");
  assert.equal(result.source, "subscriptions");
});

runTest("inactive old lucro + active current without marker keeps lucro", () => {
  const result = resolveCommercialPlan({
    subscriptionRows: [
      {
        active: false,
        plan_code: "lucro",
        updated_at: "2026-04-01T00:00:00Z",
      },
      {
        active: true,
        stripe_status: "active",
        stripe_price_id: null,
        updated_at: "2026-04-06T00:00:00Z",
      },
    ],
    tenantPlanCode: "protecao",
    tenantCapabilitiesPlanCode: "protecao",
  });

  assert.equal(result.planCode, "lucro");
  assert.equal(result.source, "subscriptions");
});

runTest("without subscriptions and tenant plan lucro resolves lucro", () => {
  const result = resolveCommercialPlan({
    subscriptionRows: [],
    tenantPlanCode: "lucro",
    tenantCapabilitiesPlanCode: "protecao",
  });

  assert.equal(result.planCode, "lucro");
  assert.equal(result.source, "tenants");
});

runTest("without subscriptions and without tenant plan falls back protecao", () => {
  const result = resolveCommercialPlan({
    subscriptionRows: [],
    tenantPlanCode: null,
    tenantCapabilitiesPlanCode: null,
  });

  assert.equal(result.planCode, "protecao");
  assert.equal(result.source, "fallback");
});

