import { redirect } from "next/navigation";

export default function FirstLinkReadyPage() {
  redirect("/preview");
}