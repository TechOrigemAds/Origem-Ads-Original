import { redirect } from "next/navigation";
import { DEFAULT_POST_AUTH_REDIRECT } from "@/lib/auth-redirect";

export default function PrimeiroLinkPage() {
  redirect(DEFAULT_POST_AUTH_REDIRECT);
}