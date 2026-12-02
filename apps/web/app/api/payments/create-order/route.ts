import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma, Plan } from "@repo/db";
import {
  PRICING_CONFIG,
  RAZORPAY_KEY_ID,
  createOrder,
  getConfiguredRazorpayOfferIds,
} from "@/lib/razorpay";
import { normalizePaymentCurrency } from "@/lib/payment-currencies";
import { getUsdExchangeRates } from "@/lib/exchange-rates";
import { resolveValidatedCoupon } from "@/lib/coupons";
import {
  DEFAULT_SELLER_GST_STATE,
  calculatePricingBreakdown,
  normalizeBillingCountry,
  resolveTaxProfile,
} from "@/lib/tax-compliance";
import { completePaymentActivation } from "@/lib/payment-fulfillment";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required to initiate checkout" },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      plan: "PRO" | "ELITE";
      interval?: "monthly" | "yearly" | "lifetime";
      currency?: string;
      couponCode?: string;
      billingCountry?: string;
      billingState?: string;
      taxId?: string;
    };

    const headerCountry =
      req.headers.get("x-vercel-ip-country") ||
      req.headers.get("cf-ipcountry") ||
      undefined;

    const {
      plan,
      interval = "monthly",
      currency = headerCountry === "IN" || !headerCountry ? "INR" : "USD",
      couponCode,
      billingCountry = headerCountry || "IN",
      billingState,
      taxId,
    } = body;

    if (plan !== "PRO" && plan !== "ELITE") {
      return NextResponse.json(
        { error: "Invalid plan. Choose either 'PRO' or 'ELITE'." },
        { status: 400 }
      );
    }

    const paymentCurrency = normalizePaymentCurrency(currency);
    if (!paymentCurrency) {
      return NextResponse.json(
        {
          error:
            "Unsupported payment currency. Choose USD, INR, EUR, GBP, SGD, AUD, or CAD.",
        },
        { status: 400 }
      );
    }

    // Determine pricing configuration in canonical USD
    let selectedTier;
    if (plan === "PRO") {
      selectedTier =
        interval === "yearly"
          ? PRICING_CONFIG.PRO.yearly
          : PRICING_CONFIG.PRO.monthly;
    } else {
      selectedTier = PRICING_CONFIG.ELITE.lifetime;
    }

    const dbUser = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, name: true, email: true, plan: true },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (dbUser.plan === "ELITE") {
      return NextResponse.json(
        { error: "You already hold an Elite Lifetime membership." },
        { status: 400 }
      );
    }

    if (dbUser.plan === "PRO" && plan === "PRO") {
      return NextResponse.json(
        { error: "You already have an active Pro subscription." },
        { status: 400 }
      );
    }

    // Validate optional coupon on server
    let appliedCoupon = null;
    if (couponCode && couponCode.trim().length > 0) {
      const couponResult = await resolveValidatedCoupon({
        code: couponCode,
        plan,
        baseUsdPrice: selectedTier.displayPrice,
      });
      if (!couponResult.valid) {
        return NextResponse.json(
          { error: couponResult.error },
          { status: 400 }
        );
      }
      appliedCoupon = couponResult.coupon;
    }

    // Resolve governing tax / GST rules per region & B2B Tax ID
    const normalizedCountry = normalizeBillingCountry(billingCountry);
    const sellerStateCode =
      process.env.SELLER_GST_STATE || DEFAULT_SELLER_GST_STATE;
    const taxProfile = resolveTaxProfile({
      countryCode: normalizedCountry,
      stateCode: billingState,
      taxId,
      sellerStateCode,
    });

    if (taxId && taxId.trim().length > 0 && taxProfile.taxIdError) {
      return NextResponse.json(
        { error: taxProfile.taxIdError },
        { status: 400 }
      );
    }

    const { rates } = await getUsdExchangeRates();
    const breakdown = calculatePricingBreakdown({
      baseUsdPrice: selectedTier.displayPrice,
      listUsdPrice: selectedTier.listPrice,
      currency: paymentCurrency,
      rates,
      coupon: appliedCoupon,
      taxProfile,
    });

    const metadataPayload = {
      cgstMinor: breakdown.cgstMinor,
      sgstMinor: breakdown.sgstMinor,
      igstMinor: breakdown.igstMinor,
      sacCode: taxProfile.sacCode || null,
      governingLaw: taxProfile.governingLaw,
      reverseCharge: taxProfile.reverseCharge,
      b2bTaxIdValid: taxProfile.b2bTaxIdValid,
      baseUsdPrice: selectedTier.displayPrice,
      listUsdPrice: selectedTier.listPrice,
      planDiscountMinor: breakdown.planDiscountMinor,
    };

    // Handle 100%-discounted complimentary activation cleanly on server
    if (breakdown.totalMinor <= 0) {
      const freeOrderId = `order_free_${Date.now()}`;
      const freePayment = await prisma.payment.create({
        data: {
          userId: dbUser.id,
          razorpayOrderId: freeOrderId,
          amount: 0,
          currency: paymentCurrency,
          plan: plan as Plan,
          interval,
          status: "created",
          couponCode: appliedCoupon?.code || null,
          subtotalAmount: breakdown.subtotalMinor,
          discountAmount: breakdown.couponDiscountMinor,
          taxableAmount: 0,
          taxAmount: 0,
          taxRate: 0,
          taxType: taxProfile.taxType,
          taxJurisdiction: taxProfile.jurisdictionLabel,
          billingCountry: taxProfile.countryCode,
          billingState: taxProfile.stateCode,
          taxId: taxProfile.taxId || null,
          metadata: metadataPayload,
        },
        include: { user: true },
      });

      const activation = await completePaymentActivation({
        payment: freePayment,
        paymentId: `free_${Date.now()}`,
        signature: "complimentary_coupon_100",
      });

      return NextResponse.json({
        success: true,
        freeActivation: true,
        orderId: freeOrderId,
        amount: 0,
        currency: paymentCurrency,
        plan: activation.upgradedPlan,
        message: `Successfully upgraded to ${activation.upgradedPlan}!`,
        bonusSparks: activation.bonusSparks,
        breakdown,
      });
    }

    const receipt = `rcpt_${dbUser.id.slice(-6)}_${Date.now().toString().slice(-6)}`;

    const linkedOfferId = appliedCoupon?.razorpayOfferId || null;
    const configuredGatewayOffers =
      !appliedCoupon && paymentCurrency === "INR"
        ? getConfiguredRazorpayOfferIds()
        : [];
    const candidateOfferIds = linkedOfferId
      ? [linkedOfferId]
      : configuredGatewayOffers;

    const orderNotes = {
      userId: dbUser.id,
      plan,
      interval,
      couponCode: appliedCoupon?.code || "",
      billingCountry: taxProfile.countryCode,
      billingState: taxProfile.stateCode,
      taxType: taxProfile.taxType,
      taxRate: String(taxProfile.ratePercent),
      taxAmountMinor: String(breakdown.taxAmountMinor),
      paymentCurrency,
      userEmail: dbUser.email || "",
    };

    let order;
    try {
      order = await createOrder({
        amount: breakdown.totalMinor,
        currency: paymentCurrency,
        receipt,
        notes: orderNotes,
        offerId: linkedOfferId,
        offerIds: candidateOfferIds,
      });
    } catch (gatewayErr: unknown) {
      const gatewayDesc =
        typeof gatewayErr === "object" &&
        gatewayErr !== null &&
        "error" in gatewayErr &&
        typeof (gatewayErr as { error?: { description?: unknown } }).error?.description === "string"
          ? (gatewayErr as { error: { description: string } }).error.description
          : gatewayErr instanceof Error
            ? gatewayErr.message
            : "Failed to initialize Razorpay order.";

      // If configured Razorpay Offer IDs failed (e.g. min order or currency mismatch), retry cleanly without them
      if (candidateOfferIds.length > 0 && /offer/i.test(gatewayDesc)) {
        try {
          order = await createOrder({
            amount: breakdown.totalMinor,
            currency: paymentCurrency,
            receipt,
            notes: orderNotes,
          });
        } catch (retryErr: unknown) {
          const retryMsg =
            retryErr instanceof Error ? retryErr.message : gatewayDesc;
          return NextResponse.json({ error: retryMsg }, { status: 400 });
        }
      } else {
        const isCurrencyUnsupported =
          /currency|international|not supported|not enabled/i.test(gatewayDesc);

        return NextResponse.json(
          {
            error: isCurrencyUnsupported
              ? `${paymentCurrency} is not enabled on this Razorpay merchant account yet. Select INR (UPI/Cards/Netbanking) or enable International Payments in Razorpay Dashboard.`
              : gatewayDesc,
          },
          { status: 400 }
        );
      }
    }

    await prisma.payment.create({
      data: {
        userId: dbUser.id,
        razorpayOrderId: order.id,
        amount: Number(order.amount),
        currency: order.currency,
        plan: plan as Plan,
        interval,
        status: "created",
        couponCode: appliedCoupon?.code || null,
        subtotalAmount: breakdown.subtotalMinor,
        discountAmount: breakdown.couponDiscountMinor,
        taxableAmount: breakdown.taxableMinor,
        taxAmount: breakdown.taxAmountMinor,
        taxRate: taxProfile.ratePercent,
        taxType: taxProfile.taxType,
        taxJurisdiction: taxProfile.jurisdictionLabel,
        billingCountry: taxProfile.countryCode,
        billingState: taxProfile.stateCode,
        taxId: taxProfile.taxId || null,
        metadata: metadataPayload,
      },
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      offerId: linkedOfferId || candidateOfferIds[0] || null,
      usdDisplayPrice: selectedTier.displayPrice,
      planName: selectedTier.planName,
      keyId: RAZORPAY_KEY_ID || "rzp_test_mock_key",
      simulated: Boolean((order as { simulated?: boolean }).simulated),
      breakdown,
      user: {
        name: dbUser.name || session.user.name || "Explorer",
        email: dbUser.email,
      },
    });
  } catch (error: unknown) {
    console.error("[Create Order Error]:", error);
    const msg = error instanceof Error ? error.message : "Failed to create order";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
