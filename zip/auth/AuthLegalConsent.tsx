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
    <label className="block rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-slate-300">
      <span className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900"
        />
        <span>
          {authCopy.common.legalNoticePrefix}{" "}
          <Link href="/legal/terms" className="text-blue-300 underline-offset-2 hover:underline">
            {authCopy.common.termsLabel}
          </Link>{" "}
          {authCopy.common.legalNoticeConnector}{" "}
          <Link href="/legal/privacy" className="text-blue-300 underline-offset-2 hover:underline">
            {authCopy.common.privacyLabel}
          </Link>
          .
        </span>
      </span>
    </label>
  );
}
