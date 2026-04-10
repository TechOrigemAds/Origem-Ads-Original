import assert from "node:assert/strict";
import {
  derivePostConnectSummary,
  resolvePostConnectDestination,
} from "../lib/connect/post-connect";

function runTest(name: string, testFn: () => void) {
  try {
    testFn();
    process.stdout.write(`PASS ${name}\n`);
  } catch (error) {
    process.stderr.write(`FAIL ${name}\n`);
    throw error;
  }
}

runTest("connected account without inventory asks for first link", () => {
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

  const destination = resolvePostConnectDestination(summary);

  assert.equal(summary.resolutionStatus, "connected_only");
  assert.equal(summary.nextAction, "create_first_link");
  assert.equal(destination.destination, "/dashboard/tracking-links/new");
});

runTest("inventory discovered without bindings goes to library review", () => {
  const summary = derivePostConnectSummary({
    provider: "meta",
    tenantId: "tenant-a",
    syncStatus: "completed",
    adAccountsFound: 1,
    campaignsFound: 6,
    adsFound: 18,
    activeAdsFound: 8,
    matchedOrigins: 0,
    unmatchedCampaigns: 6,
    unmatchedAds: 18,
    existingTrackingLinksCount: 3,
  });

  const destination = resolvePostConnectDestination(summary);

  assert.equal(summary.resolutionStatus, "inventory_discovered");
  assert.equal(summary.readingEnriched, false);
  assert.equal(summary.nextAction, "review_bindings");
  assert.equal(destination.destination, "/dashboard/tracking-links");
});

runTest("partial binding enriches reading but still requires review", () => {
  const summary = derivePostConnectSummary({
    provider: "google",
    tenantId: "tenant-a",
    syncStatus: "completed",
    adAccountsFound: 1,
    campaignsFound: 5,
    adsFound: 14,
    activeAdsFound: 6,
    matchedOrigins: 2,
    unmatchedCampaigns: 3,
    unmatchedAds: 7,
    confidenceScore: 0.72,
    existingTrackingLinksCount: 4,
  });

  const destination = resolvePostConnectDestination(summary);

  assert.equal(summary.resolutionStatus, "binding_partial");
  assert.equal(summary.readingEnriched, true);
  assert.equal(summary.nextAction, "review_bindings");
  assert.equal(destination.destination, "/dashboard/tracking-links");
});

runTest("complete binding opens preview with enriched reading", () => {
  const summary = derivePostConnectSummary({
    provider: "meta",
    tenantId: "tenant-a",
    syncStatus: "completed",
    adAccountsFound: 1,
    campaignsFound: 4,
    adsFound: 10,
    activeAdsFound: 5,
    matchedOrigins: 4,
    unmatchedCampaigns: 0,
    unmatchedAds: 0,
    confidenceScore: 0.91,
    existingTrackingLinksCount: 4,
  });

  const destination = resolvePostConnectDestination(summary);

  assert.equal(summary.resolutionStatus, "binding_complete");
  assert.equal(summary.readingEnriched, true);
  assert.equal(summary.nextAction, "open_preview");
  assert.equal(destination.destination, "/preview");
});