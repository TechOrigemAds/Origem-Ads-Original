import { redirect } from "next/navigation";

export default function LegacyOnboardingCatchAllPage() {
  redirect("/dashboard/tracking-links/new");
}
