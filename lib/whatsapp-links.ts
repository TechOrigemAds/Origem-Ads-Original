import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
} from "libphonenumber-js";

export const DEFAULT_WHATSAPP_COUNTRY = "BR";

export type WhatsAppCountryOption = {
  isoCode: string;
  countryName: string;
  callingCode: string;
  label: string;
  searchLabel: string;
};

function getRegionDisplayName(isoCode: string, locale = "pt-BR"): string {
  try {
    const displayNames = new Intl.DisplayNames([locale], { type: "region" });
    return displayNames.of(isoCode) ?? isoCode;
  } catch {
    return isoCode;
  }
}

export function getWhatsAppCountryOptions(locale = "pt-BR"): WhatsAppCountryOption[] {
  const options = getCountries()
    .filter((country) => isSupportedCountry(country))
    .map((isoCode) => {
      const countryName = getRegionDisplayName(isoCode, locale);
      const callingCode = getCountryCallingCode(isoCode);
      const label = `${countryName} (+${callingCode})`;
      const searchLabel = `${countryName} ${isoCode} ${callingCode}`.toLowerCase();

      return {
        isoCode,
        countryName,
        callingCode,
        label,
        searchLabel,
      };
    })
    .sort((left, right) => {
      if (left.isoCode === DEFAULT_WHATSAPP_COUNTRY) {
        return -1;
      }

      if (right.isoCode === DEFAULT_WHATSAPP_COUNTRY) {
        return 1;
      }

      return left.countryName.localeCompare(right.countryName, locale);
    });

  return options;
}

function normalizeLegacyPhoneNumber(value: string): string | null {
  const normalized = value.replace(/[^\d+]/g, "");

  if (normalized.length < 10) {
    return null;
  }

  const parsed = parsePhoneNumberFromString(normalized);

  if (parsed?.isValid()) {
    return parsed.number.replace(/^\+/, "");
  }

  const digits = normalized.replace(/[^\d]/g, "");
  return digits.length >= 10 ? digits : null;
}

export function normalizeWhatsAppPhone(params: {
  phoneNumber?: unknown;
  countryIso?: unknown;
  nationalNumber?: unknown;
}): string | null {
  const legacyPhoneNumber =
    typeof params.phoneNumber === "string" ? params.phoneNumber.trim() : "";

  if (legacyPhoneNumber) {
    return normalizeLegacyPhoneNumber(legacyPhoneNumber);
  }

  const countryIso =
    typeof params.countryIso === "string" ? params.countryIso.trim().toUpperCase() : "";
  const nationalNumber =
    typeof params.nationalNumber === "string" ? params.nationalNumber.trim() : "";

  if (!countryIso || !nationalNumber || !isSupportedCountry(countryIso)) {
    return null;
  }

  const parsed = parsePhoneNumberFromString(nationalNumber, countryIso);

  if (!parsed?.isValid()) {
    return null;
  }

  return parsed.number.replace(/^\+/, "");
}

export function formatWhatsAppPreview(params: {
  countryIso?: string;
  nationalNumber?: string;
}): { international: string; waMePath: string } | null {
  const { countryIso, nationalNumber } = params;

  if (!countryIso || !nationalNumber || !isSupportedCountry(countryIso)) {
    return null;
  }

  const parsed = parsePhoneNumberFromString(nationalNumber, countryIso);

  if (!parsed?.isValid()) {
    return null;
  }

  return {
    international: parsed.formatInternational(),
    waMePath: `wa.me/${parsed.number.replace(/^\+/, "")}`,
  };
}
