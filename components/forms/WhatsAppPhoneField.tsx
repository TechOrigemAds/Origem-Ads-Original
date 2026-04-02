"use client";

import { useMemo } from "react";
import "react-international-phone/style.css";
import {
  CountrySelector,
  defaultCountries,
  parseCountry,
} from "react-international-phone";

type WhatsAppPhoneFieldProps = {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
};

type CountryOption = {
  iso2: string;
  name: string;
  dialCode: string;
};

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function normalizeLocalNumber(value: string) {
  return onlyDigits(value).slice(0, 15);
}

function buildE164(dialCode: string, localNumber: string) {
  const cleanDial = onlyDigits(dialCode);
  const cleanLocal = onlyDigits(localNumber);
  return cleanDial && cleanLocal ? `+${cleanDial}${cleanLocal}` : "";
}

function splitInitialValue(
  initialValue?: string,
  fallbackDialCode = "55"
): { dialCode: string; localNumber: string } {
  if (!initialValue) {
    return {
      dialCode: fallbackDialCode,
      localNumber: "",
    };
  }

  const digits = onlyDigits(initialValue);

  const countryDialCodes = defaultCountries
    .map((country) => parseCountry(country))
    .map((country) => country.dialCode)
    .sort((a, b) => b.length - a.length);

  const matchedDialCode =
    countryDialCodes.find((code) => digits.startsWith(code)) ?? fallbackDialCode;

  return {
    dialCode: matchedDialCode,
    localNumber: digits.slice(matchedDialCode.length),
  };
}

const COUNTRY_OPTIONS: CountryOption[] = defaultCountries.map((country) => {
  const parsed = parseCountry(country);
  return {
    iso2: parsed.iso2,
    name: parsed.name,
    dialCode: parsed.dialCode,
  };
});

export default function WhatsAppPhoneField({
  value,
  onChange,
  label = "Número de WhatsApp",
  required = false,
  disabled = false,
  id = "whatsapp-phone",
  name = "whatsapp_phone",
}: WhatsAppPhoneFieldProps) {
  const safeValue = value ?? "";
  const parsedValue = useMemo(() => splitInitialValue(safeValue, "55"), [safeValue]);

  const country = useMemo(() => {
    return (
      COUNTRY_OPTIONS.find((item) => item.dialCode === parsedValue.dialCode) ??
      COUNTRY_OPTIONS.find((item) => item.iso2 === "br") ??
      COUNTRY_OPTIONS[0]
    );
  }, [parsedValue.dialCode]);

  const localNumber = parsedValue.localNumber;

  const countryLabel = `+${country.dialCode} ${country.name}`;
  const areaPlaceholder =
    country.iso2 === "br"
      ? "11 99999-9999"
      : country.iso2 === "us"
        ? "201 555 0123"
        : "DDD / área + número";

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="block text-sm font-medium text-white/88">
        {label}
      </label>

      <div className="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
        <div>
          <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-white/45">
            DDI
          </span>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
            <CountrySelector
              selectedCountry={country.iso2}
              onSelect={(selectedCountry) => {
                const next =
                  COUNTRY_OPTIONS.find(
                    (item) => item.iso2 === selectedCountry.iso2
                  ) ?? country;

                const nextE164 = buildE164(next.dialCode, localNumber);
                if (nextE164 !== safeValue) {
                  onChange(nextE164);
                }
              }}
              countries={defaultCountries}
              preferredCountries={[
                "br",
                "us",
                "pt",
                "ar",
                "mx",
                "gb",
                "es",
                "fr",
                "de",
                "it",
              ]}
              hideDropdown={false}
              disabled={disabled}
              buttonStyle={{
                width: "100%",
                height: "40px",
                border: "0",
                background: "transparent",
                color: "#fff",
                justifyContent: "flex-start",
                gap: "8px",
                fontSize: "14px",
                fontWeight: 500,
                padding: "0",
              }}
              dropdownStyleProps={{
                style: {
                  background: "#07101f",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "16px",
                  boxShadow: "0 16px 48px rgba(0,0,0,0.35)",
                },
                listItemStyle: {
                  color: "#fff",
                  backgroundColor: "transparent",
                  fontSize: "14px",
                },
              }}
            />
          </div>

          <p className="mt-2 text-xs text-white/50">{countryLabel}</p>
        </div>

        <div>
          <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-white/45">
            Número
          </span>

          <input
            id={id}
            name={name}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required={required}
            disabled={disabled}
            value={localNumber}
            onChange={(e) => {
              const nextLocalNumber = normalizeLocalNumber(e.target.value);
              const nextE164 = buildE164(country.dialCode, nextLocalNumber);
              if (nextE164 !== safeValue) {
                onChange(nextE164);
              }
            }}
            placeholder={areaPlaceholder}
            className="h-14 w-full rounded-2xl border border-white/10 bg-white/[0.03] px-4 text-base text-white outline-none transition placeholder:text-white/28 focus:border-cyan-400/30 focus:bg-white/[0.05]"
          />

          <p className="mt-2 text-xs text-white/50">
            Comece com o código de área. Ex.:{" "}
            {country.iso2 === "br" ? "11 99999-9999" : "DDD / área + número"}.
          </p>
        </div>
      </div>

      <input
        type="hidden"
        name={`${name}_e164`}
        value={buildE164(country.dialCode, localNumber)}
      />
    </div>
  );
}