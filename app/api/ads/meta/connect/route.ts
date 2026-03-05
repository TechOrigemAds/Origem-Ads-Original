import { handleAdsConnect } from "@/lib/ads-connect";

export async function GET(request: Request) {
  return handleAdsConnect(request, "meta");
}

export async function POST(request: Request) {
  return handleAdsConnect(request, "meta");
}
