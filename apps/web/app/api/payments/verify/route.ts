import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@repo/db";
import { fetchGatewayPayment, verifyPaymentSignature } from "@/lib/razorpay";
import { completePaymentActivation } from "@/lib/payment-fulfillment";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required to verify payment" },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      orderId: string;
      paymentId: string;
      signature: string;
    };
    const { orderId, paymentId, signature } = body;

    if (!orderId || !paymentId) {
      return NextResponse.json(
        { error: "Missing required payment details (orderId, paymentId)" },
        { status: 400 }
      );
    }

    const isValid = verifyPaymentSignature({ orderId, paymentId, signature });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid payment signature. Payment could not be verified." },
        { status: 400 }
      );
    }

    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId: orderId },
      include: { user: true },
    });

    if (!payment) {
      return NextResponse.json(
        { error: "Order record not found" },
        { status: 404 }
      );
    }

    const gatewaySnapshot = await fetchGatewayPayment(paymentId);

    const activation = await completePaymentActivation({
      payment,
      paymentId,
      signature: signature || "simulated_signature",
      capturedAmountMinor: gatewaySnapshot?.amountMinor,
      gatewayOfferId: gatewaySnapshot?.offerId,
    });

    if (activation.alreadyCaptured) {
      return NextResponse.json({
        success: true,
        plan: activation.upgradedPlan,
        message: `Already upgraded to ${activation.upgradedPlan}!`,
        bonusSparks: 0,
      });
    }

    return NextResponse.json({
      success: true,
      plan: activation.upgradedPlan,
      message: `Successfully upgraded to ${activation.upgradedPlan}!`,
      bonusSparks: activation.bonusSparks,
    });
  } catch (error: unknown) {
    console.error("[Payment Verification Error]:", error);
    const msg = error instanceof Error ? error.message : "Failed to verify payment";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
