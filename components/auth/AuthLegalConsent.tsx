"use client";

import Link from "next/link";
import { authCopy } from "@/lib/copy/authCopy";

type AuthLegalConsentProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export default function AuthLegalConsent({
  checked,
  onChange,
}: AuthLegalConsentProps) {
  return (
    <label className="block rounded-2xl border border-[var(--oa-border)] bg-[var(--oa-surface-muted)] px-4 py-3 text-xs text-[var(--oa-muted)]">
      <span className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[var(--oa-border-strong)] bg-white text-[var(--oa-accent)]"
        />
        <span>
          {authCopy.common.legalNoticePrefix}{" "}
          <Link href="/legal/terms" className="text-[var(--oa-accent)] underline-offset-2 hover:underline">
            {authCopy.common.termsLabel}
          </Link>{" "}
          {authCopy.common.legalNoticeConnector}{" "}
          <Link href="/legal/privacy" className="text-[var(--oa-accent)] underline-offset-2 hover:underline">
            {authCopy.common.privacyLabel}
          </Link>
          .
        </span>
      </span>
    </label>
  );
}
