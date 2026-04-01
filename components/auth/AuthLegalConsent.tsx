"use client";

import Link from "next/link";
import { authCopy } from "@/lib/copy/authCopy";
import { authTheme } from "@/components/auth/authTheme";

type AuthLegalConsentProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export default function AuthLegalConsent({
  checked,
  onChange,
}: AuthLegalConsentProps) {
  return (
    <label className={authTheme.legalText}>
      <span className={authTheme.legalRow}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className={authTheme.legalCheckbox}
        />
        <span>
          {authCopy.common.legalNoticePrefix}{" "}
          <Link href="/legal/terms" className={authTheme.legalLink}>
            {authCopy.common.termsLabel}
          </Link>{" "}
          {authCopy.common.legalNoticeConnector}{" "}
          <Link href="/legal/privacy" className={authTheme.legalLink}>
            {authCopy.common.privacyLabel}
          </Link>
          .
        </span>
      </span>
    </label>
  );
}
