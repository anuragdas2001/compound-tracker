import Razorpay from "razorpay";
import crypto from "crypto";
import { formatCurrencyAmount } from "./payment-currencies";

export const RAZORPAY_KEY_ID =
  process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
export const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

// Pricing catalog in USD cents (1 USD = 100 cents)
export const PRICING_CONFIG = {
  PRO: {
    monthly: {
      amount: 900, // $9/month
      displayPrice: 9,
      listPrice: 15,
      currency: "USD",
      planName: "Pro (Monthly)",
    },
    yearly: {
      amount: 7200, // $72/year ($6/mo, Save 33%)
      displayPrice: 72,
      listPrice: 108,
      currency: "USD",
      planName: "Pro (Annual)",
    },
  },
  ELITE: {
    lifetime: {
      amount: 9900, // $99 One-time
      displayPrice: 99,
      listPrice: 199,
      currency: "USD",
      planName: "Elite (Lifetime)",
    },
  },
} as const;

export function getRazorpayClient(): Razorpay | null {
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    return null;
  }

  return new Razorpay({
    key_id: RAZORPAY_KEY_ID,
    key_secret: RAZORPAY_KEY_SECRET,
  });
}

export function getConfiguredRazorpayOfferIds(): string[] {
  const raw = process.env.RAZORPAY_OFFER_IDS || "";
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.startsWith("offer_"));
}

export interface CreateOrderParams {
  amount: number; // in currency minor units (cents, paise, pence)
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
  offerId?: string | null;
  offerIds?: string[];
}

export async function createOrder({
  amount,
  currency = "USD",
  receipt,
  notes = {},
  offerId,
  offerIds,
}: CreateOrderParams) {
  const client = getRazorpayClient();
  const normalizedOffers = Array.from(
    new Set(
      [...(offerIds || []), ...(offerId ? [offerId] : [])]
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );

  if (!client) {
    // Development / Fallback Mock Mode
    console.log("\n=======================================================");
    console.log("💳 [RAZORPAY DEV MOCK] (RAZORPAY_KEY_ID / SECRET not set)");
    console.log(`Receipt:  ${receipt}`);
    console.log(
      `Amount:   ${formatCurrencyAmount(amount / 100, currency)} (${amount} minor units)`
    );
    console.log(`Currency: ${currency}`);
    if (normalizedOffers.length > 0) {
      console.log(`Offers:   `, normalizedOffers);
    }
    console.log(`Notes:    `, notes);
    console.log("=======================================================\n");

    return {
      id: `order_mock_${Date.now()}`,
      amount,
      currency,
      receipt,
      offer_id: normalizedOffers[0] || null,
      status: "created",
      simulated: true,
    };
  }

  const orderPayload: Parameters<Razorpay["orders"]["create"]>[0] & {
    offers?: string[];
  } = {
    amount,
    currency,
    receipt,
    notes,
  };

  if (normalizedOffers.length === 1) {
    orderPayload.offer_id = normalizedOffers[0];
  }
  if (normalizedOffers.length > 0) {
    orderPayload.offers = normalizedOffers;
  }

  const order = await client.orders.create(orderPayload);

  return {
    ...order,
    simulated: false,
  };
}

export interface GatewayPaymentSnapshot {
  amountMinor?: number;
  offerId?: string | null;
}

/**
 * Fetches authoritative payment entity from Razorpay so gateway-applied
 * Offers / instant discounts inside the checkout popup are reconciled accurately.
 */
export async function fetchGatewayPayment(
  paymentId: string
): Promise<GatewayPaymentSnapshot | null> {
  if (!paymentId || paymentId.startsWith("pay_mock_") || paymentId.startsWith("free_")) {
    return null;
  }

  const client = getRazorpayClient();
  if (!client) {
    return null;
  }

  try {
    const payment = (await client.payments.fetch(paymentId)) as {
      amount?: number | string;
      offer_id?: string | null;
      offers?: { items?: Array<{ id?: string }> };
    };
    const numericAmount =
      typeof payment.amount === "number"
        ? payment.amount
        : typeof payment.amount === "string"
          ? Number(payment.amount)
          : undefined;
    const offerId =
      payment.offer_id ||
      payment.offers?.items?.[0]?.id ||
      null;

    return {
      amountMinor:
        typeof numericAmount === "number" && Number.isFinite(numericAmount)
          ? numericAmount
          : undefined,
      offerId,
    };
  } catch (err) {
    console.warn("[Razorpay Fetch Payment Warning]:", err);
    return null;
  }
}

export function verifyPaymentSignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  if (orderId.startsWith("order_mock_")) {
    return true; // Auto-verify simulated dev orders
  }

  if (!RAZORPAY_KEY_SECRET) {
    console.warn("[Razorpay] Missing RAZORPAY_KEY_SECRET for signature verification.");
    return false;
  }

  const generatedSignature = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  return generatedSignature === signature;
}
