import assert from "node:assert/strict";
import {
  derivePostConnectSummary,
  resolvePostConnectDestination,
} from "../lib/connect/post-connect";

type GateCase = {
  name: string;
  run: () => void;
};

function gateCase(name: string, run: () => void): GateCase {
  return { name, run };
}

const cases: GateCase[] = [
  gateCase("connect_sem_inventario_vai_para_primeiro_link", () => {
    const summary = derivePostConnectSummary({
      provider: "meta",
      tenantId: "tenant-a",
      syncStatus: "completed",
      adAccountsFound: 1,
      campaignsFound: 0,
      adsFound: 0,
      activeAdsFound: 0,
      matchedOrigins: 0,
      unmatchedCampaigns: 0,
      unmatchedAds: 0,
      existingTrackingLinksCount: 0,
    });

    const decision = resolvePostConnectDestination(summary);

    assert.equal(summary.nextAction, "create_first_link");
    assert.equal(decision.destination, "/dashboard/tracking-links/new");
  }),

  gateCase("connect_com_inventario_sem_binding_vai_para_library", () => {
    const summary = derivePostConnectSummary({
      provider: "meta",
      tenantId: "tenant-a",
      syncStatus: "completed",
      adAccountsFound: 1,
      campaignsFound: 9,
      adsFound: 22,
      activeAdsFound: 11,
      matchedOrigins: 0,
      unmatchedCampaigns: 9,
      unmatchedAds: 22,
      existingTrackingLinksCount: 3,
    });

    const decision = resolvePostConnectDestination(summary);

    assert.equal(summary.resolutionStatus, "inventory_discovered");
    assert.equal(decision.destination, "/dashboard/tracking-links");
  }),

  gateCase("binding_parcial_nao_finge_preview_pronto", () => {
    const summary = derivePostConnectSummary({
      provider: "google",
      tenantId: "tenant-a",
      syncStatus: "completed",
      adAccountsFound: 1,
      campaignsFound: 7,
      adsFound: 16,
      activeAdsFound: 6,
      matchedOrigins: 2,
      unmatchedCampaigns: 5,
      unmatchedAds: 8,
      confidenceScore: 0.67,
      existingTrackingLinksCount: 5,
    });

    const decision = resolvePostConnectDestination(summary);

    assert.equal(summary.resolutionStatus, "binding_partial");
    assert.equal(summary.readingEnriched, true);
    assert.equal(decision.destination, "/dashboard/tracking-links");
  }),

  gateCase("binding_completo_abre_preview_enriquecido", () => {
    const summary = derivePostConnectSummary({
      provider: "meta",
      tenantId: "tenant-a",
      syncStatus: "completed",
      adAccountsFound: 1,
      campaignsFound: 3,
      adsFound: 8,
      activeAdsFound: 4,
      matchedOrigins: 3,
      unmatchedCampaigns: 0,
      unmatchedAds: 0,
      confidenceScore: 0.93,
      existingTrackingLinksCount: 3,
    });

    const decision = resolvePostConnectDestination(summary);

    assert.equal(summary.resolutionStatus, "binding_complete");
    assert.equal(decision.destination, "/preview");
  }),
];

for (const testCase of cases) {
  testCase.run();
  process.stdout.write(`PASS ${testCase.name}\n`);
}

process.stdout.write("POST_CONNECT_LAUNCH_GATE=PASS\n");