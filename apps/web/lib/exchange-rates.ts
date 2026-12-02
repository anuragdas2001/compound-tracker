import {
  FALLBACK_USD_RATES,
  PAYMENT_CURRENCY_LIST,
  PaymentCurrencyCode,
} from "./payment-currencies";

interface CachedRates {
  rates: Record<PaymentCurrencyCode, number>;
  source: "live" | "fallback";
  updatedAt: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
let cachedRates: CachedRates | null = null;

/**
 * Fetches live USD -> multi-currency conversion rates on the server with a
 * 1-hour in-memory cache and deterministic fallback rates when offline.
 */
export async function getUsdExchangeRates(): Promise<Omit<CachedRates, "expiresAt">> {
  const now = Date.now();
  if (cachedRates && cachedRates.expiresAt > now) {
    return {
      rates: cachedRates.rates,
      source: cachedRates.source,
      updatedAt: cachedRates.updatedAt,
    };
  }

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`FX HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      result?: string;
      rates?: Record<string, unknown>;
    };
    if (payload.result !== "success" || !payload.rates) {
      throw new Error("FX payload missing rates");
    }

    const merged: Record<PaymentCurrencyCode, number> = { ...FALLBACK_USD_RATES };
    for (const spec of PAYMENT_CURRENCY_LIST) {
      if (spec.code === "USD") continue;
      const candidate = payload.rates[spec.code];
      if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
        merged[spec.code] = candidate;
      }
    }

    const updatedAt = new Date().toISOString();
    cachedRates = {
      rates: merged,
      source: "live",
      updatedAt,
      expiresAt: now + CACHE_TTL_MS,
    };
    return { rates: merged, source: "live", updatedAt };
  } catch {
    const updatedAt = new Date().toISOString();
    // Short fallback retry window (5 minutes) so transient offline checks recover cleanly
    cachedRates = {
      rates: { ...FALLBACK_USD_RATES },
      source: "fallback",
      updatedAt,
      expiresAt: now + 5 * 60 * 1000,
    };
    return {
      rates: { ...FALLBACK_USD_RATES },
      source: "fallback",
      updatedAt,
    };
  }
}

