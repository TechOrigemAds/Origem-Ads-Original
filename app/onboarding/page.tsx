import { redirect } from "next/navigation";

export default function OnboardingPage() {
  redirect("/dashboard/tracking-links/new");
}