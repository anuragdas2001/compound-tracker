export interface PromoCouponSpec {
  code: string;
  description: string;
  discountType: "PERCENTAGE" | "FIXED_USD";
  discountValue: number;
  applicablePlans: Array<"PRO" | "ELITE">;
  minUsdAmount?: number;
  quickApply?: boolean;
}

export const BUILTIN_PROMO_COUPONS: Record<string, PromoCouponSpec> = {
  LAUNCH20: {
    code: "LAUNCH20",
    description: "20% launch discount on Pro & Elite",
    discountType: "PERCENTAGE",
    discountValue: 20,
    applicablePlans: ["PRO", "ELITE"],
    quickApply: true,
  },
  COMPOUND10: {
    code: "COMPOUND10",
    description: "10% off any paid membership",
    discountType: "PERCENTAGE",
    discountValue: 10,
    applicablePlans: ["PRO", "ELITE"],
    quickApply: true,
  },
  ELITE15: {
    code: "ELITE15",
    description: "$15 off Elite Lifetime membership",
    discountType: "FIXED_USD",
    discountValue: 15,
    applicablePlans: ["ELITE"],
    minUsdAmount: 50,
    quickApply: true,
  },
  STUDENT25: {
    code: "STUDENT25",
    description: "25% student discount on Pro plans",
    discountType: "PERCENTAGE",
    discountValue: 25,
    applicablePlans: ["PRO"],
    quickApply: true,
  },
};

export const QUICK_PROMO_COUPONS: PromoCouponSpec[] = Object.values(
  BUILTIN_PROMO_COUPONS
).filter((c) => c.quickApply);

