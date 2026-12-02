export type PaymentCurrencyCode =
  | "USD"
  | "INR"
  | "EUR"
  | "GBP"
  | "SGD"
  | "AUD"
  | "CAD";

export type PaymentMethodId = "upi" | "card" | "netbanking" | "wallet" | "emi";

export interface PaymentMethodOption {
  id: PaymentMethodId;
  label: string;
  detail: string;
}

export interface PaymentCurrencySpec {
  code: PaymentCurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  minorUnitMultiplier: number;
  fallbackRateFromUsd: number;
  methods: PaymentMethodOption[];
  methodSummary: string;
  isDomesticInr?: boolean;
}

const INR_METHODS: PaymentMethodOption[] = [
  { id: "upi", label: "UPI", detail: "GPay, PhonePe, Paytm, BHIM" },
  { id: "card", label: "Cards", detail: "Visa, Mastercard, RuPay, Amex" },
  { id: "netbanking", label: "Netbanking", detail: "All major Indian banks" },
  { id: "wallet", label: "Wallets", detail: "Amazon Pay, Mobikwik & more" },
  { id: "emi", label: "EMI", detail: "Credit / debit card EMI" },
];

const INTERNATIONAL_METHODS: PaymentMethodOption[] = [
  {
    id: "card",
    label: "International Cards",
    detail: "Visa, Mastercard, Amex, Discover",
  },
  {
    id: "wallet",
    label: "Global Wallets",
    detail: "Apple Pay / Google Pay (merchant-enabled)",
  },
];

export const SUPPORTED_PAYMENT_CURRENCIES: Record<
  PaymentCurrencyCode,
  PaymentCurrencySpec
> = {
  USD: {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
    locale: "en-US",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 1,
    methods: INTERNATIONAL_METHODS,
    methodSummary: "International Cards & Global Wallets",
  },
  INR: {
    code: "INR",
    symbol: "₹",
    name: "Indian Rupee",
    locale: "en-IN",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 86,
    methods: INR_METHODS,
    methodSummary: "UPI, Domestic/Intl Cards, Netbanking, Wallets & EMI",
    isDomesticInr: true,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    name: "Euro",
    locale: "en-IE",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 0.92,
    methods: INTERNATIONAL_METHODS,
    methodSummary: "International Cards & Global Wallets",
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    name: "British Pound",
    locale: "en-GB",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 0.79,
    methods: INTERNATIONAL_METHODS,
    methodSummary: "International Cards & Global Wallets",
  },
  SGD: {
    code: "SGD",
    symbol: "S$",
    name: "Singapore Dollar",
    locale: "en-SG",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 1.34,
    methods: INTERNATIONAL_METHODS,
    methodSummary: "International Cards & Global Wallets",
  },
  AUD: {
    code: "AUD",
    symbol: "A$",
    name: "Australian Dollar",
    locale: "en-AU",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 1.54,
    methods: INTERNATIONAL_METHODS,
    methodSummary: "International Cards & Global Wallets",
  },
  CAD: {
    code: "CAD",
    symbol: "C$",
    name: "Canadian Dollar",
    locale: "en-CA",
    minorUnitMultiplier: 100,
    fallbackRateFromUsd: 1.4,
    methods: INTERNATIONAL_METHODS,
    methodSummary: "International Cards & Global Wallets",
  },
};

export const PAYMENT_CURRENCY_LIST: PaymentCurrencySpec[] = [
  SUPPORTED_PAYMENT_CURRENCIES.USD,
  SUPPORTED_PAYMENT_CURRENCIES.INR,
  SUPPORTED_PAYMENT_CURRENCIES.EUR,
  SUPPORTED_PAYMENT_CURRENCIES.GBP,
  SUPPORTED_PAYMENT_CURRENCIES.AUD,
  SUPPORTED_PAYMENT_CURRENCIES.CAD,
];

export const FALLBACK_USD_RATES: Record<PaymentCurrencyCode, number> = {
  USD: 1,
  INR: SUPPORTED_PAYMENT_CURRENCIES.INR.fallbackRateFromUsd,
  EUR: SUPPORTED_PAYMENT_CURRENCIES.EUR.fallbackRateFromUsd,
  GBP: SUPPORTED_PAYMENT_CURRENCIES.GBP.fallbackRateFromUsd,
  SGD: SUPPORTED_PAYMENT_CURRENCIES.SGD.fallbackRateFromUsd,
  AUD: SUPPORTED_PAYMENT_CURRENCIES.AUD.fallbackRateFromUsd,
  CAD: SUPPORTED_PAYMENT_CURRENCIES.CAD.fallbackRateFromUsd,
};

export function isSupportedPaymentCurrency(
  value: unknown
): value is PaymentCurrencyCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(
      SUPPORTED_PAYMENT_CURRENCIES,
      value.toUpperCase()
    )
  );
}

export function normalizePaymentCurrency(
  value: unknown
): PaymentCurrencyCode | null {
  if (typeof value !== "string") return null;
  const upper = value.trim().toUpperCase();
  return isSupportedPaymentCurrency(upper) ? upper : null;
}

/**
 * Converts a base USD major amount (e.g. 9, 72, 99) into integer minor units
 * (cents / paise / pence) for the selected payment currency.
 */
export function convertUsdMajorToMinor(
  usdMajor: number,
  currency: PaymentCurrencyCode,
  rates: Partial<Record<PaymentCurrencyCode, number>> = FALLBACK_USD_RATES
): number {
  const spec = SUPPORTED_PAYMENT_CURRENCIES[currency];
  if (currency === "USD") {
    return Math.round(usdMajor * spec.minorUnitMultiplier);
  }
  const rate =
    typeof rates[currency] === "number" && (rates[currency] as number) > 0
      ? (rates[currency] as number)
      : spec.fallbackRateFromUsd;
  const convertedMajor = Math.max(1, Math.round(usdMajor * rate));
  return convertedMajor * spec.minorUnitMultiplier;
}

export function formatCurrencyAmount(
  majorAmount: number,
  currency: string = "USD"
): string {
  const normalized = normalizePaymentCurrency(currency) ?? "USD";
  const spec = SUPPORTED_PAYMENT_CURRENCIES[normalized];
  const hasFraction = Math.abs(majorAmount % 1) > 0.001;
  return `${spec.symbol}${majorAmount.toLocaleString(spec.locale, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`;
}

/**
 * Builds Razorpay Checkout `config.display` options matching the chosen currency
 * and optional user-selected preferred method so unsupported domestic instruments
 * (like UPI on USD/EUR/GBP) are suppressed cleanly.
 */
export function buildRazorpayDisplayConfig(
  currency: PaymentCurrencyCode,
  preferredMethod?: PaymentMethodId
) {
  const spec = SUPPORTED_PAYMENT_CURRENCIES[currency];
  const validPreferred = spec.methods.some((m) => m.id === preferredMethod)
    ? preferredMethod
    : spec.methods[0]?.id;

  const preferredLabel =
    spec.methods.find((m) => m.id === validPreferred)?.label ||
    "Recommended Method";

  const blocks = validPreferred
    ? {
        preferred: {
          name: `Pay via ${preferredLabel}`,
          instruments: [{ method: validPreferred }],
        },
      }
    : undefined;

  if (currency === "INR") {
    return {
      display: {
        ...(blocks ? { blocks, sequence: ["block.preferred"] } : {}),
        preferences: {
          show_default_blocks: true,
        },
      },
    };
  }

  // Non-INR currencies cannot process domestic UPI/Netbanking/EMI rails
  return {
    display: {
      ...(blocks ? { blocks, sequence: ["block.preferred"] } : {}),
      hide: [{ method: "upi" }, { method: "netbanking" }, { method: "emi" }],
      preferences: {
        show_default_blocks: true,
      },
    },
  };
}
