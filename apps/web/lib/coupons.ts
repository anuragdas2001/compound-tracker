import { prisma } from "@repo/db";
import { BUILTIN_PROMO_COUPONS } from "./promo-catalog";
import { AppliedDiscountInput } from "./tax-compliance";

export type CouponValidationResult =
  | {
      valid: true;
      coupon: AppliedDiscountInput;
      fromDatabase: boolean;
    }
  | {
      valid: false;
      error: string;
    };

/**
 * Validates a promo/coupon code against MongoDB `Coupon` records first,
 * falling back to the curated built-in promo catalog.
 */
export async function resolveValidatedCoupon({
  code,
  plan,
  baseUsdPrice,
}: {
  code?: string | null;
  plan?: "PRO" | "ELITE";
  baseUsdPrice?: number;
}): Promise<CouponValidationResult> {
  const normalizedCode = (code ?? "").trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, error: "Enter a coupon code." };
  }

  let dbCoupon = null;
  try {
    dbCoupon = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });
  } catch (err) {
    console.warn("[Coupon Lookup Warning]:", err);
  }

  if (dbCoupon) {
    if (!dbCoupon.isActive) {
      return { valid: false, error: `Coupon "${normalizedCode}" is inactive.` };
    }
    if (dbCoupon.expiresAt && dbCoupon.expiresAt.getTime() < Date.now()) {
      return { valid: false, error: `Coupon "${normalizedCode}" has expired.` };
    }
    if (
      typeof dbCoupon.maxUses === "number" &&
      dbCoupon.usedCount >= dbCoupon.maxUses
    ) {
      return {
        valid: false,
        error: `Coupon "${normalizedCode}" has reached its redemption limit.`,
      };
    }
    if (
      plan &&
      dbCoupon.applicablePlans.length > 0 &&
      !dbCoupon.applicablePlans.includes(plan)
    ) {
      return {
        valid: false,
        error: `Coupon "${normalizedCode}" is only valid for ${dbCoupon.applicablePlans.join(", ")} plans.`,
      };
    }
    if (
      typeof baseUsdPrice === "number" &&
      typeof dbCoupon.minUsdAmount === "number" &&
      baseUsdPrice < dbCoupon.minUsdAmount
    ) {
      return {
        valid: false,
        error: `Coupon "${normalizedCode}" requires a minimum order of $${dbCoupon.minUsdAmount}.`,
      };
    }

    return {
      valid: true,
      fromDatabase: true,
      coupon: {
        code: dbCoupon.code,
        description: dbCoupon.description,
        discountType:
          dbCoupon.discountType === "FIXED_USD" ? "FIXED_USD" : "PERCENTAGE",
        discountValue: dbCoupon.discountValue,
        razorpayOfferId: dbCoupon.razorpayOfferId,
        applicablePlans: dbCoupon.applicablePlans,
      },
    };
  }

  const builtin = BUILTIN_PROMO_COUPONS[normalizedCode];
  if (!builtin) {
    return { valid: false, error: `Invalid coupon code "${normalizedCode}".` };
  }

  if (
    plan &&
    builtin.applicablePlans.length > 0 &&
    !builtin.applicablePlans.includes(plan)
  ) {
    return {
      valid: false,
      error: `Coupon "${normalizedCode}" is only valid for ${builtin.applicablePlans.join(", ")} plans.`,
    };
  }

  if (
    typeof baseUsdPrice === "number" &&
    typeof builtin.minUsdAmount === "number" &&
    baseUsdPrice < builtin.minUsdAmount
  ) {
    return {
      valid: false,
      error: `Coupon "${normalizedCode}" requires a minimum order of $${builtin.minUsdAmount}.`,
    };
  }

  return {
    valid: true,
    fromDatabase: false,
    coupon: {
      code: builtin.code,
      description: builtin.description,
      discountType: builtin.discountType,
      discountValue: builtin.discountValue,
      applicablePlans: builtin.applicablePlans,
    },
  };
}
