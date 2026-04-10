import { redirect } from "next/navigation";

export default function FirstLinkReadyPage() {
  redirect("/dashboard/tracking-links/new");
}
