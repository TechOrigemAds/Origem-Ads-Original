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
    <label className="block text-xs leading-relaxed text-slate-400">
      <span className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900"
        />
        <span>
          {authCopy.common.legalNoticePrefix}{" "}
          <Link
            href="/legal/terms"
            className="text-slate-200 underline underline-offset-2 hover:text-white"
          >
            {authCopy.common.termsLabel}
          </Link>{" "}
          {authCopy.common.legalNoticeConnector}{" "}
          <Link
            href="/legal/privacy"
            className="text-slate-200 underline underline-offset-2 hover:text-white"
          >
            {authCopy.common.privacyLabel}
          </Link>
          .
        </span>
      </span>
    </label>
  );
}