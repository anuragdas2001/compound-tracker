import { prisma, Payment, User } from "@repo/db";
import { sendPaymentReceiptEmail } from "@/lib/email/resend";

interface PaymentWithUser extends Payment {
  user: User;
}

interface TaxMetadata {
  cgstMinor?: number;
  sgstMinor?: number;
  igstMinor?: number;
  sacCode?: string;
  governingLaw?: string;
  gatewayOfferId?: string | null;
  gatewayDiscountMinor?: number;
  preGatewayOrderMinor?: number;
}

const minorToMajor = (minor?: number | null): number | undefined =>
  typeof minor === "number" ? Number((minor / 100).toFixed(2)) : undefined;

/**
 * Computes gateway-applied offer discounts by comparing the pre-gateway order amount
 * with the actual amount captured inside Razorpay Checkout.
 */
export function reconcileGatewayDiscount(
  orderMinor: number,
  capturedAmountMinor?: number | null
): { finalAmountMinor: number; gatewayDiscountMinor: number } {
  if (
    typeof capturedAmountMinor === "number" &&
    Number.isFinite(capturedAmountMinor) &&
    capturedAmountMinor >= 0 &&
    capturedAmountMinor < orderMinor
  ) {
    return {
      finalAmountMinor: capturedAmountMinor,
      gatewayDiscountMinor: orderMinor - capturedAmountMinor,
    };
  }
  return {
    finalAmountMinor: orderMinor,
    gatewayDiscountMinor: 0,
  };
}

/**
 * Shared atomic fulfillment for verified payments, webhooks, and $0 100%-off coupon redemptions.
 * Reconciles any Razorpay Gateway offer discount applied inside the checkout window,
 * grants plan tier + bonus Sparks, increments coupon usage, and sends itemized receipt.
 */
export async function completePaymentActivation({
  payment,
  paymentId,
  signature,
  capturedAmountMinor,
  gatewayOfferId,
}: {
  payment: PaymentWithUser;
  paymentId?: string;
  signature?: string;
  capturedAmountMinor?: number | null;
  gatewayOfferId?: string | null;
}): Promise<{
  alreadyCaptured: boolean;
  upgradedPlan: Payment["plan"];
  bonusSparks: number;
  finalAmountMinor: number;
  gatewayDiscountMinor: number;
}> {
  const upgradedPlan = payment.plan;
  const bonusSparks = upgradedPlan === "ELITE" ? 2000 : 500;

  if (payment.status === "captured") {
    return {
      alreadyCaptured: true,
      upgradedPlan,
      bonusSparks: 0,
      finalAmountMinor: payment.amount,
      gatewayDiscountMinor: 0,
    };
  }

  const { finalAmountMinor, gatewayDiscountMinor } = reconcileGatewayDiscount(
    payment.amount,
    capturedAmountMinor
  );
  const existingMeta = (payment.metadata ?? {}) as Record<string, unknown>;
  const resolvedOfferId =
    gatewayOfferId ||
    (typeof existingMeta.gatewayOfferId === "string"
      ? existingMeta.gatewayOfferId
      : null);

  const updatedMetadata = {
    ...existingMeta,
    ...(resolvedOfferId ? { gatewayOfferId: resolvedOfferId } : {}),
    ...(gatewayDiscountMinor > 0
      ? {
          gatewayDiscountMinor,
          preGatewayOrderMinor: payment.amount,
        }
      : {}),
  };

  const ledgerKey = `upgrade_${payment.id}`;
  const existingLedger = await prisma.gamificationLedger.findFirst({
    where: { userId: payment.userId, sourceId: ledgerKey },
  });

  const dbCoupon = payment.couponCode
    ? await prisma.coupon
        .findUnique({ where: { code: payment.couponCode } })
        .catch(() => null)
    : null;

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "captured",
        amount: finalAmountMinor,
        razorpayPaymentId: paymentId || payment.razorpayPaymentId,
        razorpaySignature: signature || payment.razorpaySignature || "verified",
        metadata: updatedMetadata,
      },
    }),
    prisma.user.update({
      where: { id: payment.userId },
      data: { plan: upgradedPlan },
    }),
    ...(dbCoupon
      ? [
          prisma.coupon.update({
            where: { id: dbCoupon.id },
            data: { usedCount: { increment: 1 } },
          }),
        ]
      : []),
    ...(existingLedger
      ? []
      : [
          prisma.userGamification.upsert({
            where: { userId: payment.userId },
            create: {
              userId: payment.userId,
              totalXp: 100,
              level: 1,
              sparksBalance: 150 + bonusSparks,
            },
            update: {
              sparksBalance: { increment: bonusSparks },
            },
          }),
          prisma.gamificationLedger.create({
            data: {
              userId: payment.userId,
              type: "EARN",
              amount: bonusSparks,
              sourceType: "PLAN_UPGRADE_BONUS",
              sourceId: ledgerKey,
              metadata: {
                plan: upgradedPlan,
                orderId: payment.razorpayOrderId,
                paymentId: paymentId || payment.razorpayPaymentId || null,
                gatewayOfferId: resolvedOfferId,
                gatewayDiscountMinor,
              },
            },
          }),
          prisma.notification.create({
            data: {
              userId: payment.userId,
              type: "PLAN_UPGRADE",
              title: `Welcome to ${upgradedPlan}! ⚡`,
              body: `Your account is now upgraded to ${upgradedPlan}. +${bonusSparks} bonus Sparks have been credited to your vault!`,
              deduplicationKey: ledgerKey,
            },
          }),
        ]),
  ]);

  if (payment.user?.email) {
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3001";
    const meta = updatedMetadata as TaxMetadata;
    try {
      await sendPaymentReceiptEmail({
        email: payment.user.email,
        name: payment.user.name,
        plan: upgradedPlan,
        amount: Number((finalAmountMinor / 100).toFixed(2)),
        currency: payment.currency || "USD",
        orderId: payment.razorpayOrderId,
        paymentId: paymentId || payment.razorpayPaymentId || undefined,
        bonusSparks,
        dashboardUrl: `${baseUrl}/dashboard`,
        couponCode: payment.couponCode,
        subtotalAmount: minorToMajor(payment.subtotalAmount),
        discountAmount: minorToMajor(payment.discountAmount),
        gatewayOfferId: resolvedOfferId,
        gatewayDiscountAmount:
          gatewayDiscountMinor > 0 ? minorToMajor(gatewayDiscountMinor) : undefined,
        taxableAmount: minorToMajor(payment.taxableAmount),
        taxAmount: minorToMajor(payment.taxAmount),
        taxRate: payment.taxRate,
        taxType: payment.taxType,
        taxJurisdiction: payment.taxJurisdiction,
        governingLaw: meta.governingLaw,
        taxId: payment.taxId,
        cgstAmount: minorToMajor(meta.cgstMinor),
        sgstAmount: minorToMajor(meta.sgstMinor),
        igstAmount: minorToMajor(meta.igstMinor),
        sacCode: meta.sacCode,
      });
    } catch (emailErr) {
      console.error("Failed to send payment receipt email:", emailErr);
    }
  }

  return {
    alreadyCaptured: false,
    upgradedPlan,
    bonusSparks,
    finalAmountMinor,
    gatewayDiscountMinor,
  };
}
