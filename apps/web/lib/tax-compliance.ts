import {
  FALLBACK_USD_RATES,
  PaymentCurrencyCode,
  SUPPORTED_PAYMENT_CURRENCIES,
  convertUsdMajorToMinor,
} from "./payment-currencies";

export type BillingCountryCode =
  | "IN"
  | "US"
  | "EU"
  | "GB"
  | "CA"
  | "AU"
  | "SG"
  | "ROW";

export type TaxTypeCode =
  | "CGST+SGST"
  | "IGST"
  | "VAT"
  | "GST"
  | "HST"
  | "SALES_TAX"
  | "REVERSE_CHARGE"
  | "EXEMPT"
  | "ZERO_RATED";

export interface JurisdictionOption {
  code: string;
  name: string;
  ratePercent: number;
  label?: string;
}

export interface BillingRegionSpec {
  code: BillingCountryCode;
  name: string;
  suggestedCurrency: PaymentCurrencyCode;
  subLabel: string;
  taxIdLabel?: string;
  taxIdPlaceholder?: string;
  taxIdHint?: string;
}

export const DEFAULT_SELLER_GST_STATE = "29"; // Karnataka (Bengaluru)
export const SAAS_SAC_CODE = "998314";

export const BILLING_REGIONS: BillingRegionSpec[] = [
  {
    code: "IN",
    name: "India",
    suggestedCurrency: "INR",
    subLabel: "State / UT",
    taxIdLabel: "GSTIN (Optional for B2B ITC)",
    taxIdPlaceholder: "29AAACP1234A1Z5",
    taxIdHint: "18% GST applies (CGST+SGST intra-state or IGST inter-state)",
  },
  {
    code: "US",
    name: "United States",
    suggestedCurrency: "USD",
    subLabel: "State",
    taxIdLabel: "Tax Exempt / Resale ID (Optional)",
    taxIdPlaceholder: "EXEMPT-12345",
    taxIdHint: "State SaaS sales tax applies only in taxable nexus states",
  },
  {
    code: "EU",
    name: "European Union",
    suggestedCurrency: "EUR",
    subLabel: "Member State",
    taxIdLabel: "EU VAT ID (Optional B2B Reverse Charge)",
    taxIdPlaceholder: "DE123456789",
    taxIdHint: "Local VAT under EU OSS; 0% Reverse Charge with valid B2B VAT ID",
  },
  {
    code: "GB",
    name: "United Kingdom",
    suggestedCurrency: "GBP",
    subLabel: "Jurisdiction",
    taxIdLabel: "UK VAT ID (Optional B2B Reverse Charge)",
    taxIdPlaceholder: "GB123456789",
    taxIdHint: "20% UK VAT (B2C); 0% Reverse Charge with valid UK VAT ID",
  },
  {
    code: "CA",
    name: "Canada",
    suggestedCurrency: "CAD",
    subLabel: "Province / Territory",
    taxIdLabel: "GST / HST Business Number (Optional)",
    taxIdPlaceholder: "123456789RT0001",
    taxIdHint: "Federal GST (5%) or Provincial HST / QST / PST applies",
  },
  {
    code: "AU",
    name: "Australia",
    suggestedCurrency: "AUD",
    subLabel: "Jurisdiction",
    taxIdLabel: "Australian ABN (Optional B2B)",
    taxIdPlaceholder: "51824753556",
    taxIdHint: "10% Australian GST (B2C); 0% B2B exclusion with valid 11-digit ABN",
  },
  {
    code: "SG",
    name: "Singapore",
    suggestedCurrency: "SGD",
    subLabel: "Jurisdiction",
    taxIdLabel: "Singapore GST / UEN (Optional B2B)",
    taxIdPlaceholder: "201234567A",
    taxIdHint: "9% Singapore GST (OVR); 0% Reverse Charge with valid GST Reg ID",
  },
  {
    code: "ROW",
    name: "Other International (Export Zero-Rated)",
    suggestedCurrency: "USD",
    subLabel: "Export Classification",
    taxIdHint: "Zero-rated export of SaaS services (Sec. 16 IGST Act LUT · 0%)",
  },
];

export const INDIAN_STATES: JurisdictionOption[] = [
  { code: "29", name: "Karnataka", ratePercent: 18 },
  { code: "27", name: "Maharashtra", ratePercent: 18 },
  { code: "07", name: "Delhi", ratePercent: 18 },
  { code: "33", name: "Tamil Nadu", ratePercent: 18 },
  { code: "36", name: "Telangana", ratePercent: 18 },
  { code: "19", name: "West Bengal", ratePercent: 18 },
  { code: "24", name: "Gujarat", ratePercent: 18 },
  { code: "06", name: "Haryana", ratePercent: 18 },
  { code: "09", name: "Uttar Pradesh", ratePercent: 18 },
  { code: "08", name: "Rajasthan", ratePercent: 18 },
  { code: "32", name: "Kerala", ratePercent: 18 },
  { code: "37", name: "Andhra Pradesh", ratePercent: 18 },
  { code: "23", name: "Madhya Pradesh", ratePercent: 18 },
  { code: "03", name: "Punjab", ratePercent: 18 },
  { code: "21", name: "Odisha", ratePercent: 18 },
  { code: "10", name: "Bihar", ratePercent: 18 },
  { code: "18", name: "Assam", ratePercent: 18 },
  { code: "20", name: "Jharkhand", ratePercent: 18 },
  { code: "22", name: "Chhattisgarh", ratePercent: 18 },
  { code: "05", name: "Uttarakhand", ratePercent: 18 },
  { code: "04", name: "Chandigarh", ratePercent: 18 },
  { code: "30", name: "Goa", ratePercent: 18 },
  { code: "02", name: "Himachal Pradesh", ratePercent: 18 },
  { code: "01", name: "Jammu & Kashmir", ratePercent: 18 },
  { code: "38", name: "Ladakh", ratePercent: 18 },
  { code: "34", name: "Puducherry", ratePercent: 18 },
  { code: "11", name: "Sikkim", ratePercent: 18 },
  { code: "12", name: "Arunachal Pradesh", ratePercent: 18 },
  { code: "13", name: "Nagaland", ratePercent: 18 },
  { code: "14", name: "Manipur", ratePercent: 18 },
  { code: "15", name: "Mizoram", ratePercent: 18 },
  { code: "16", name: "Tripura", ratePercent: 18 },
  { code: "17", name: "Meghalaya", ratePercent: 18 },
  { code: "26", name: "Dadra & Nagar Haveli and Daman & Diu", ratePercent: 18 },
  { code: "31", name: "Lakshadweep", ratePercent: 18 },
  { code: "35", name: "Andaman & Nicobar Islands", ratePercent: 18 },
];

export const US_STATES: JurisdictionOption[] = [
  { code: "CA", name: "California (SaaS Exempt)", ratePercent: 0 },
  { code: "NY", name: "New York", ratePercent: 8.875 },
  { code: "TX", name: "Texas", ratePercent: 8.25 },
  { code: "WA", name: "Washington", ratePercent: 6.5 },
  { code: "PA", name: "Pennsylvania", ratePercent: 6.0 },
  { code: "OH", name: "Ohio", ratePercent: 5.75 },
  { code: "MA", name: "Massachusetts", ratePercent: 6.25 },
  { code: "CT", name: "Connecticut", ratePercent: 6.35 },
  { code: "FL", name: "Florida (SaaS Exempt)", ratePercent: 0 },
  { code: "DE", name: "Delaware (No Sales Tax)", ratePercent: 0 },
  { code: "OR", name: "Oregon (No Sales Tax)", ratePercent: 0 },
  { code: "OTHER", name: "Other US State (Standard Exempt)", ratePercent: 0 },
];

export const EU_COUNTRIES: JurisdictionOption[] = [
  { code: "DE", name: "Germany", ratePercent: 19 },
  { code: "FR", name: "France", ratePercent: 20 },
  { code: "NL", name: "Netherlands", ratePercent: 21 },
  { code: "ES", name: "Spain", ratePercent: 21 },
  { code: "IT", name: "Italy", ratePercent: 22 },
  { code: "IE", name: "Ireland", ratePercent: 23 },
  { code: "SE", name: "Sweden", ratePercent: 25 },
  { code: "FI", name: "Finland", ratePercent: 25.5 },
  { code: "PL", name: "Poland", ratePercent: 23 },
  { code: "AT", name: "Austria", ratePercent: 20 },
  { code: "BE", name: "Belgium", ratePercent: 21 },
  { code: "PT", name: "Portugal", ratePercent: 23 },
  { code: "LU", name: "Luxembourg", ratePercent: 17 },
  { code: "HU", name: "Hungary", ratePercent: 27 },
];

export const CANADA_PROVINCES: JurisdictionOption[] = [
  { code: "ON", name: "Ontario (13% HST)", ratePercent: 13 },
  { code: "NS", name: "Nova Scotia (15% HST)", ratePercent: 15 },
  { code: "NB", name: "New Brunswick (15% HST)", ratePercent: 15 },
  { code: "NL", name: "Newfoundland & Labrador (15% HST)", ratePercent: 15 },
  { code: "PE", name: "Prince Edward Island (15% HST)", ratePercent: 15 },
  { code: "QC", name: "Quebec (5% GST + 9.975% QST)", ratePercent: 14.975 },
  { code: "BC", name: "British Columbia (5% GST + 7% PST)", ratePercent: 12 },
  { code: "SK", name: "Saskatchewan (5% GST + 6% PST)", ratePercent: 11 },
  { code: "AB", name: "Alberta / Manitoba / Rest (5% GST)", ratePercent: 5 },
];

export function getJurisdictionOptions(
  countryCode: BillingCountryCode
): JurisdictionOption[] {
  switch (countryCode) {
    case "IN":
      return INDIAN_STATES;
    case "US":
      return US_STATES;
    case "EU":
      return EU_COUNTRIES;
    case "CA":
      return CANADA_PROVINCES;
    case "GB":
      return [{ code: "UK", name: "United Kingdom (20% VAT)", ratePercent: 20 }];
    case "AU":
      return [{ code: "AU", name: "Australia (10% GST)", ratePercent: 10 }];
    case "SG":
      return [{ code: "SG", name: "Singapore (9% GST)", ratePercent: 9 }];
    case "ROW":
    default:
      return [
        {
          code: "EXPORT",
          name: "International Export of Services (0% LUT)",
          ratePercent: 0,
        },
      ];
  }
}

export function getDefaultStateForCountry(
  countryCode: BillingCountryCode
): string {
  return getJurisdictionOptions(countryCode)[0]?.code || "";
}

export function isBillingCountryCode(value: unknown): value is BillingCountryCode {
  return (
    typeof value === "string" &&
    BILLING_REGIONS.some((r) => r.code === value.toUpperCase())
  );
}

export function normalizeBillingCountry(value: unknown): BillingCountryCode {
  if (typeof value !== "string") return "IN";
  const upper = value.trim().toUpperCase();
  return isBillingCountryCode(upper) ? upper : "ROW";
}

export interface TaxIdValidationResult {
  normalized: string;
  isProvided: boolean;
  isValid: boolean;
  extractedInStateCode?: string;
  error?: string;
}

const IN_GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const EU_VAT_REGEX = /^[A-Z]{2}[A-Z0-9]{8,12}$/;
const UK_VAT_REGEX = /^(GB)?([0-9]{9}|[0-9]{12}|GD[0-9]{3}|HA[0-9]{3})$/;
const AU_ABN_REGEX = /^[0-9]{11}$/;
const SG_TAX_REGEX =
  /^([0-9]{8,9}[A-Z]|T[0-9]{2}[A-Z]{2}[0-9]{4}[A-Z]|M[0-9]{7}[A-Z])$/;
const CA_GST_REGEX = /^[0-9]{9}(RT[0-9]{4})?$/;

export function validateRegionalTaxId(
  countryCode: BillingCountryCode,
  rawTaxId?: string | null
): TaxIdValidationResult {
  const cleaned = (rawTaxId ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) {
    return { normalized: "", isProvided: false, isValid: false };
  }

  switch (countryCode) {
    case "IN": {
      if (!IN_GSTIN_REGEX.test(cleaned)) {
        return {
          normalized: cleaned,
          isProvided: true,
          isValid: false,
          error: "Enter a valid 15-character GSTIN (e.g. 29AAACP1234A1Z5).",
        };
      }
      const statePrefix = cleaned.slice(0, 2);
      const validState = INDIAN_STATES.some((s) => s.code === statePrefix);
      if (!validState) {
        return {
          normalized: cleaned,
          isProvided: true,
          isValid: false,
          error: `GSTIN state prefix "${statePrefix}" is not a recognized Indian GST state code.`,
        };
      }
      return {
        normalized: cleaned,
        isProvided: true,
        isValid: true,
        extractedInStateCode: statePrefix,
      };
    }
    case "EU":
      return EU_VAT_REGEX.test(cleaned)
        ? { normalized: cleaned, isProvided: true, isValid: true }
        : {
            normalized: cleaned,
            isProvided: true,
            isValid: false,
            error: "Enter a valid EU VAT ID starting with 2-letter country prefix (e.g. DE123456789).",
          };
    case "GB":
      return UK_VAT_REGEX.test(cleaned)
        ? { normalized: cleaned, isProvided: true, isValid: true }
        : {
            normalized: cleaned,
            isProvided: true,
            isValid: false,
            error: "Enter a valid UK VAT registration number (e.g. GB123456789).",
          };
    case "AU":
      return AU_ABN_REGEX.test(cleaned)
        ? { normalized: cleaned, isProvided: true, isValid: true }
        : {
            normalized: cleaned,
            isProvided: true,
            isValid: false,
            error: "Enter a valid 11-digit Australian Business Number (ABN).",
          };
    case "SG":
      return SG_TAX_REGEX.test(cleaned)
        ? { normalized: cleaned, isProvided: true, isValid: true }
        : {
            normalized: cleaned,
            isProvided: true,
            isValid: false,
            error: "Enter a valid Singapore UEN or GST registration ID.",
          };
    case "CA":
      return CA_GST_REGEX.test(cleaned)
        ? { normalized: cleaned, isProvided: true, isValid: true }
        : {
            normalized: cleaned,
            isProvided: true,
            isValid: false,
            error: "Enter a valid 9-digit Canadian Business Number or RT account.",
          };
    case "US":
      return cleaned.length >= 4
        ? { normalized: cleaned, isProvided: true, isValid: true }
        : {
            normalized: cleaned,
            isProvided: true,
            isValid: false,
            error: "Tax exemption ID must be at least 4 characters.",
          };
    default:
      return { normalized: cleaned, isProvided: true, isValid: true };
  }
}

export interface ResolvedTaxProfile {
  countryCode: BillingCountryCode;
  stateCode: string;
  stateName: string;
  taxType: TaxTypeCode;
  ratePercent: number;
  cgstPercent: number;
  sgstPercent: number;
  igstPercent: number;
  reverseCharge: boolean;
  b2bTaxIdValid: boolean;
  taxId?: string;
  taxIdError?: string;
  jurisdictionLabel: string;
  governingLaw: string;
  sacCode?: string;
}

export function resolveTaxProfile({
  countryCode,
  stateCode,
  taxId,
  sellerStateCode = DEFAULT_SELLER_GST_STATE,
}: {
  countryCode: BillingCountryCode;
  stateCode?: string | null;
  taxId?: string | null;
  sellerStateCode?: string;
}): ResolvedTaxProfile {
  const taxValidation = validateRegionalTaxId(countryCode, taxId);
  const options = getJurisdictionOptions(countryCode);

  let effectiveStateCode =
    taxValidation.extractedInStateCode ||
    (stateCode ? stateCode.toUpperCase() : "") ||
    options[0]?.code ||
    "";

  const matchedOption =
    options.find((opt) => opt.code === effectiveStateCode) || options[0];
  effectiveStateCode = matchedOption?.code || effectiveStateCode;
  const stateName = matchedOption?.name || effectiveStateCode;

  if (countryCode === "IN") {
    const isIntraState = effectiveStateCode === sellerStateCode;
    const baseLabel = `India · ${stateName} (${effectiveStateCode})`;
    return {
      countryCode,
      stateCode: effectiveStateCode,
      stateName,
      taxType: isIntraState ? "CGST+SGST" : "IGST",
      ratePercent: 18,
      cgstPercent: isIntraState ? 9 : 0,
      sgstPercent: isIntraState ? 9 : 0,
      igstPercent: isIntraState ? 0 : 18,
      reverseCharge: false,
      b2bTaxIdValid: taxValidation.isValid,
      taxId: taxValidation.isValid ? taxValidation.normalized : undefined,
      taxIdError: taxValidation.error,
      jurisdictionLabel: isIntraState
        ? `${baseLabel} — 9% CGST + 9% SGST`
        : `${baseLabel} — 18% IGST`,
      governingLaw: `CGST/IGST Act 2017 · SAC ${SAAS_SAC_CODE}${
        taxValidation.isValid ? " · B2B ITC Eligible" : " · B2C Supply"
      }`,
      sacCode: SAAS_SAC_CODE,
    };
  }

  if (countryCode === "EU") {
    if (taxValidation.isValid) {
      return {
        countryCode,
        stateCode: effectiveStateCode,
        stateName,
        taxType: "REVERSE_CHARGE",
        ratePercent: 0,
        cgstPercent: 0,
        sgstPercent: 0,
        igstPercent: 0,
        reverseCharge: true,
        b2bTaxIdValid: true,
        taxId: taxValidation.normalized,
        jurisdictionLabel: `EU · ${stateName} — 0% B2B Reverse Charge`,
        governingLaw: "EU VAT Directive Art. 44 & 196 (B2B Reverse Charge)",
      };
    }
    const rate = matchedOption?.ratePercent ?? 21;
    return {
      countryCode,
      stateCode: effectiveStateCode,
      stateName,
      taxType: "VAT",
      ratePercent: rate,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: 0,
      reverseCharge: false,
      b2bTaxIdValid: false,
      taxIdError: taxValidation.error,
      jurisdictionLabel: `EU · ${stateName} — ${rate}% VAT`,
      governingLaw: "EU Non-Union OSS Digital Services VAT (€0 threshold)",
    };
  }

  if (countryCode === "GB") {
    if (taxValidation.isValid) {
      return {
        countryCode,
        stateCode: effectiveStateCode,
        stateName,
        taxType: "REVERSE_CHARGE",
        ratePercent: 0,
        cgstPercent: 0,
        sgstPercent: 0,
        igstPercent: 0,
        reverseCharge: true,
        b2bTaxIdValid: true,
        taxId: taxValidation.normalized,
        jurisdictionLabel: "United Kingdom — 0% B2B Reverse Charge",
        governingLaw: "UK VAT Act (B2B Reverse Charge Verified)",
      };
    }
    return {
      countryCode,
      stateCode: "UK",
      stateName: "United Kingdom",
      taxType: "VAT",
      ratePercent: 20,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: 0,
      reverseCharge: false,
      b2bTaxIdValid: false,
      taxIdError: taxValidation.error,
      jurisdictionLabel: "United Kingdom — 20% UK VAT",
      governingLaw: "UK HMRC Overseas Digital Services VAT (B2C)",
    };
  }

  if (countryCode === "AU") {
    if (taxValidation.isValid) {
      return {
        countryCode,
        stateCode: "AU",
        stateName: "Australia",
        taxType: "REVERSE_CHARGE",
        ratePercent: 0,
        cgstPercent: 0,
        sgstPercent: 0,
        igstPercent: 0,
        reverseCharge: true,
        b2bTaxIdValid: true,
        taxId: taxValidation.normalized,
        jurisdictionLabel: "Australia — 0% GST (B2B ABN Verified)",
        governingLaw: "Australia GST Act 1999 (B2B Supply Exclusion)",
      };
    }
    return {
      countryCode,
      stateCode: "AU",
      stateName: "Australia",
      taxType: "GST",
      ratePercent: 10,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: 0,
      reverseCharge: false,
      b2bTaxIdValid: false,
      taxIdError: taxValidation.error,
      jurisdictionLabel: "Australia — 10% GST",
      governingLaw: "Australia Imported Services & Digital Goods GST",
    };
  }

  if (countryCode === "SG") {
    if (taxValidation.isValid) {
      return {
        countryCode,
        stateCode: "SG",
        stateName: "Singapore",
        taxType: "REVERSE_CHARGE",
        ratePercent: 0,
        cgstPercent: 0,
        sgstPercent: 0,
        igstPercent: 0,
        reverseCharge: true,
        b2bTaxIdValid: true,
        taxId: taxValidation.normalized,
        jurisdictionLabel: "Singapore — 0% GST (B2B Reverse Charge)",
        governingLaw: "Singapore GST Act Overseas Vendor B2B Exclusion",
      };
    }
    return {
      countryCode,
      stateCode: "SG",
      stateName: "Singapore",
      taxType: "GST",
      ratePercent: 9,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: 0,
      reverseCharge: false,
      b2bTaxIdValid: false,
      taxIdError: taxValidation.error,
      jurisdictionLabel: "Singapore — 9% GST",
      governingLaw: "Singapore Overseas Vendor Registration (OVR · 9%)",
    };
  }

  if (countryCode === "CA") {
    const rate = matchedOption?.ratePercent ?? 5;
    if (taxValidation.isValid && !["ON", "NS", "NB", "NL", "PE"].includes(effectiveStateCode)) {
      return {
        countryCode,
        stateCode: effectiveStateCode,
        stateName,
        taxType: "HST",
        ratePercent: rate,
        cgstPercent: 0,
        sgstPercent: 0,
        igstPercent: 0,
        reverseCharge: false,
        b2bTaxIdValid: true,
        taxId: taxValidation.normalized,
        jurisdictionLabel: `Canada · ${stateName}`,
        governingLaw: `Canadian Excise Tax Act (BN: ${taxValidation.normalized})`,
      };
    }
    return {
      countryCode,
      stateCode: effectiveStateCode,
      stateName,
      taxType: ["ON", "NS", "NB", "NL", "PE"].includes(effectiveStateCode)
        ? "HST"
        : "GST",
      ratePercent: rate,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: 0,
      reverseCharge: false,
      b2bTaxIdValid: taxValidation.isValid,
      taxId: taxValidation.isValid ? taxValidation.normalized : undefined,
      taxIdError: taxValidation.error,
      jurisdictionLabel: `Canada · ${stateName}`,
      governingLaw: "Canadian Federal GST / Provincial HST Digital Supply Rules",
    };
  }

  if (countryCode === "US") {
    if (taxValidation.isValid) {
      return {
        countryCode,
        stateCode: effectiveStateCode,
        stateName,
        taxType: "EXEMPT",
        ratePercent: 0,
        cgstPercent: 0,
        sgstPercent: 0,
        igstPercent: 0,
        reverseCharge: false,
        b2bTaxIdValid: true,
        taxId: taxValidation.normalized,
        jurisdictionLabel: `US · ${stateName} — 0% Tax Exempt`,
        governingLaw: `US Resale / Exemption Certificate (${taxValidation.normalized})`,
      };
    }
    const rate = matchedOption?.ratePercent ?? 0;
    return {
      countryCode,
      stateCode: effectiveStateCode,
      stateName,
      taxType: rate > 0 ? "SALES_TAX" : "EXEMPT",
      ratePercent: rate,
      cgstPercent: 0,
      sgstPercent: 0,
      igstPercent: 0,
      reverseCharge: false,
      b2bTaxIdValid: false,
      taxIdError: taxValidation.error,
      jurisdictionLabel:
        rate > 0
          ? `US · ${stateName} — ${rate}% Sales Tax`
          : `US · ${stateName} — 0% SaaS Exempt`,
      governingLaw:
        rate > 0
          ? `US State Economic Nexus (${stateName} SaaS Sales Tax)`
          : `${stateName} State Law (Cloud SaaS Exempt / No Sales Tax)`,
    };
  }

  return {
    countryCode: "ROW",
    stateCode: "EXPORT",
    stateName: "Export Zero-Rated",
    taxType: "ZERO_RATED",
    ratePercent: 0,
    cgstPercent: 0,
    sgstPercent: 0,
    igstPercent: 0,
    reverseCharge: false,
    b2bTaxIdValid: false,
    jurisdictionLabel: "International Export — 0% Zero-Rated",
    governingLaw: `Export of SaaS Services under LUT (Sec. 16 IGST Act · SAC ${SAAS_SAC_CODE})`,
    sacCode: SAAS_SAC_CODE,
  };
}

export interface AppliedDiscountInput {
  code: string;
  discountType: "PERCENTAGE" | "FIXED_USD";
  discountValue: number;
  description?: string | null;
  razorpayOfferId?: string | null;
  applicablePlans?: string[];
}

export interface PricingBreakdown {
  currency: PaymentCurrencyCode;
  listMinor: number;
  subtotalMinor: number;
  planDiscountMinor: number;
  couponDiscountMinor: number;
  taxableMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  taxAmountMinor: number;
  totalMinor: number;
  taxProfile: ResolvedTaxProfile;
  appliedCoupon: AppliedDiscountInput | null;
}

/**
 * Computes itemized pricing, coupon discount (strictly pre-tax), and
 * statutory tax breakdown in exact integer minor currency units.
 * Shared verbatim between Checkout UI preview and server `create-order`.
 */
export function calculatePricingBreakdown({
  baseUsdPrice,
  listUsdPrice,
  currency,
  rates = FALLBACK_USD_RATES,
  coupon = null,
  taxProfile,
}: {
  baseUsdPrice: number;
  listUsdPrice?: number;
  currency: PaymentCurrencyCode;
  rates?: Partial<Record<PaymentCurrencyCode, number>>;
  coupon?: AppliedDiscountInput | null;
  taxProfile: ResolvedTaxProfile;
}): PricingBreakdown {
  const effectiveListUsd =
    typeof listUsdPrice === "number" && listUsdPrice > baseUsdPrice
      ? listUsdPrice
      : baseUsdPrice;

  const listMinor = convertUsdMajorToMinor(effectiveListUsd, currency, rates);
  const subtotalMinor = convertUsdMajorToMinor(baseUsdPrice, currency, rates);
  const planDiscountMinor = Math.max(0, listMinor - subtotalMinor);

  let couponDiscountMinor = 0;
  if (coupon) {
    if (coupon.discountType === "PERCENTAGE") {
      const clampedPct = Math.max(0, Math.min(100, coupon.discountValue));
      couponDiscountMinor = Math.round((subtotalMinor * clampedPct) / 100);
    } else {
      const spec = SUPPORTED_PAYMENT_CURRENCIES[currency];
      const fxRate =
        currency === "USD"
          ? 1
          : typeof rates[currency] === "number" && (rates[currency] as number) > 0
            ? (rates[currency] as number)
            : spec.fallbackRateFromUsd;
      const fixedMinor = Math.round(
        coupon.discountValue * fxRate * spec.minorUnitMultiplier
      );
      couponDiscountMinor = Math.min(subtotalMinor, Math.max(0, fixedMinor));
    }
  }

  const taxableMinor = Math.max(0, subtotalMinor - couponDiscountMinor);

  let cgstMinor = 0;
  let sgstMinor = 0;
  let igstMinor = 0;
  let taxAmountMinor = 0;

  if (taxProfile.ratePercent > 0 && taxableMinor > 0) {
    if (taxProfile.taxType === "CGST+SGST") {
      cgstMinor = Math.round((taxableMinor * taxProfile.cgstPercent) / 100);
      sgstMinor = Math.round((taxableMinor * taxProfile.sgstPercent) / 100);
      taxAmountMinor = cgstMinor + sgstMinor;
    } else if (taxProfile.taxType === "IGST") {
      igstMinor = Math.round((taxableMinor * taxProfile.igstPercent) / 100);
      taxAmountMinor = igstMinor;
    } else {
      taxAmountMinor = Math.round((taxableMinor * taxProfile.ratePercent) / 100);
    }
  }

  const totalMinor = taxableMinor + taxAmountMinor;

  return {
    currency,
    listMinor,
    subtotalMinor,
    planDiscountMinor,
    couponDiscountMinor,
    taxableMinor,
    cgstMinor,
    sgstMinor,
    igstMinor,
    taxAmountMinor,
    totalMinor,
    taxProfile,
    appliedCoupon: coupon,
  };
}

export function detectDefaultBillingRegion(): {
  countryCode: BillingCountryCode;
  stateCode: string;
  currency: PaymentCurrencyCode;
} {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") {
      return { countryCode: "IN", stateCode: "29", currency: "INR" };
    }
    if (tz === "Europe/London") {
      return { countryCode: "GB", stateCode: "UK", currency: "GBP" };
    }
    if (tz.startsWith("Europe/")) {
      return { countryCode: "EU", stateCode: "DE", currency: "EUR" };
    }
    if (tz.startsWith("Australia/")) {
      return { countryCode: "AU", stateCode: "AU", currency: "AUD" };
    }
    if (tz === "Asia/Singapore") {
      return { countryCode: "SG", stateCode: "SG", currency: "SGD" };
    }
    if (tz === "America/Toronto" || tz === "America/Vancouver" || tz === "America/Montreal") {
      return { countryCode: "CA", stateCode: "ON", currency: "CAD" };
    }
    if (tz.startsWith("America/")) {
      return { countryCode: "US", stateCode: "CA", currency: "USD" };
    }
  } catch {
    // Fallback cleanly
  }
  return { countryCode: "IN", stateCode: "29", currency: "INR" };
}

