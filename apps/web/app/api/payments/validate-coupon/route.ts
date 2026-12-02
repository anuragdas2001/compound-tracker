import { NextRequest, NextResponse } from "next/server";
import { PRICING_CONFIG } from "@/lib/razorpay";
import { resolveValidatedCoupon } from "@/lib/coupons";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      code?: string;
      plan?: "PRO" | "ELITE";
      interval?: "monthly" | "yearly" | "lifetime";
    };

    const plan =
      body.plan === "PRO" || body.plan === "ELITE" ? body.plan : undefined;

    const baseUsdPrice = plan
      ? plan === "PRO"
        ? body.interval === "yearly"
          ? PRICING_CONFIG.PRO.yearly.displayPrice
          : PRICING_CONFIG.PRO.monthly.displayPrice
        : PRICING_CONFIG.ELITE.lifetime.displayPrice
      : undefined;

    const result = await resolveValidatedCoupon({
      code: body.code,
      plan,
      baseUsdPrice,
    });

    if (!result.valid) {
      return NextResponse.json(
        { valid: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      coupon: result.coupon,
    });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Failed to validate coupon";
    return NextResponse.json({ valid: false, error: msg }, { status: 500 });
  }
}
