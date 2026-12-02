import {
  EMAIL_FONT_STACK,
  EMAIL_MONO_STACK,
  deriveSettingsUrl,
  escapeHtml,
  getPublicAssetBase,
  renderBorderedCard,
  renderEmailLayout,
  renderEyebrow,
  renderHeading,
  renderParagraph,
  renderPrimaryButton,
  renderSecondaryNote,
  safeUrl,
} from "./layout";
import { formatCurrencyAmount } from "../../payment-currencies";

export interface PaymentReceiptEmailProps {
  name?: string | null;
  plan: string;
  amount: number; // major currency units, e.g. 9, 72, 99, 8037
  currency?: string;
  orderId: string;
  paymentId?: string;
  bonusSparks?: number;
  dashboardUrl?: string;
  couponCode?: string | null;
  subtotalAmount?: number | null;
  discountAmount?: number | null;
  gatewayOfferId?: string | null;
  gatewayDiscountAmount?: number | null;
  taxableAmount?: number | null;
  taxAmount?: number | null;
  taxRate?: number | null;
  taxType?: string | null;
  taxJurisdiction?: string | null;
  governingLaw?: string | null;
  taxId?: string | null;
  cgstAmount?: number | null;
  sgstAmount?: number | null;
  igstAmount?: number | null;
  sacCode?: string | null;
}

function renderLedgerRow(
  label: string,
  valueHtml: string,
  isLast = false
): string {
  const borderStyle = isLast ? "" : " border-bottom: 1px solid #f4f4f5;";
  return `
    <tr>
      <td style="padding: 9px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; color: #71717a;${borderStyle}">
        ${escapeHtml(label)}
      </td>
      <td align="right" style="padding: 9px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; color: #09090b;${borderStyle}">
        ${valueHtml}
      </td>
    </tr>
  `;
}

export function getPaymentReceiptEmailHtml({
  name,
  plan,
  amount,
  currency = "USD",
  orderId,
  paymentId,
  bonusSparks = 500,
  dashboardUrl,
  couponCode,
  subtotalAmount,
  discountAmount,
  gatewayOfferId,
  gatewayDiscountAmount,
  taxableAmount,
  taxAmount,
  taxRate,
  taxType,
  taxJurisdiction,
  governingLaw,
  taxId,
  cgstAmount,
  sgstAmount,
  igstAmount,
  sacCode,
}: PaymentReceiptEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const safePlan = escapeHtml(plan.trim() || "Pro");
  const safeOrderId = escapeHtml(orderId);
  const safePaymentId = paymentId ? escapeHtml(paymentId) : "";
  const sparksCount = Number.isFinite(bonusSparks) ? Number(bonusSparks) : 500;
  const safeDashboardHref = safeUrl(
    dashboardUrl,
    `${getPublicAssetBase()}/dashboard`
  );

  const amountLabel = formatCurrencyAmount(amount, currency);
  const formattedAmount = escapeHtml(amountLabel);
  const currentDate = escapeHtml(
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  );

  const fmt = (val: number) => escapeHtml(formatCurrencyAmount(val, currency));

  const rowDefinitions: Array<{ label: string; valueHtml: string }> = [
    {
      label: "Membership Plan",
      valueHtml: `<strong style="color: #15803d; font-weight: 600;">${safePlan} Plan</strong>`,
    },
    ...(typeof subtotalAmount === "number"
      ? [{ label: "Plan Subtotal", valueHtml: fmt(subtotalAmount) }]
      : []),
    ...(typeof discountAmount === "number" && discountAmount > 0
      ? [
          {
            label: couponCode ? `Coupon (${couponCode})` : "Discount",
            valueHtml: `<span style="color: #15803d; font-weight: 600;">-${fmt(discountAmount)}</span>`,
          },
        ]
      : []),
    ...(typeof gatewayDiscountAmount === "number" && gatewayDiscountAmount > 0
      ? [
          {
            label: gatewayOfferId
              ? `Razorpay Offer (${gatewayOfferId})`
              : "Razorpay Gateway Discount",
            valueHtml: `<span style="color: #15803d; font-weight: 600;">-${fmt(gatewayDiscountAmount)}</span>`,
          },
        ]
      : []),
    ...(typeof taxableAmount === "number"
      ? [{ label: "Net Taxable Value", valueHtml: fmt(taxableAmount) }]
      : []),
    ...(taxType === "CGST+SGST" &&
    typeof cgstAmount === "number" &&
    typeof sgstAmount === "number"
      ? [
          { label: "CGST (9%)", valueHtml: fmt(cgstAmount) },
          { label: "SGST (9%)", valueHtml: fmt(sgstAmount) },
        ]
      : taxType === "IGST" &&
          typeof (igstAmount ?? taxAmount) === "number"
        ? [
            {
              label: `IGST (${typeof taxRate === "number" ? `${taxRate}%` : "18%"})`,
              valueHtml: fmt((igstAmount ?? taxAmount) as number),
            },
          ]
        : typeof taxAmount === "number"
          ? [
              {
                label: `${taxType || "Tax"} (${typeof taxRate === "number" ? `${taxRate}%` : "0%"})`,
                valueHtml:
                  taxAmount > 0
                    ? fmt(taxAmount)
                    : `<span style="color: #71717a;">${fmt(0)}</span>`,
              },
            ]
          : []),
    {
      label: "Total Paid",
      valueHtml: `<strong style="font-size: 14px; font-weight: 700; color: #09090b;">${formattedAmount}</strong>`,
    },
    { label: "Billing Date", valueHtml: currentDate },
    ...(taxJurisdiction
      ? [
          {
            label: "Tax Jurisdiction",
            valueHtml: `<span style="font-size: 12px; color: #52525b;">${escapeHtml(taxJurisdiction)}</span>`,
          },
        ]
      : []),
    ...(sacCode
      ? [
          {
            label: "SAC Code",
            valueHtml: `<span style="font-family: ${EMAIL_MONO_STACK}; font-size: 12px; color: #52525b;">${escapeHtml(sacCode)}</span>`,
          },
        ]
      : []),
    ...(taxId
      ? [
          {
            label: "Buyer Tax / GSTIN",
            valueHtml: `<span style="font-family: ${EMAIL_MONO_STACK}; font-size: 12px; color: #09090b;">${escapeHtml(taxId)}</span>`,
          },
        ]
      : []),
    {
      label: "Order ID",
      valueHtml: `<span style="font-family: ${EMAIL_MONO_STACK}; font-size: 12px; color: #52525b;">${safeOrderId}</span>`,
    },
    ...(safePaymentId
      ? [
          {
            label: "Payment ID",
            valueHtml: `<span style="font-family: ${EMAIL_MONO_STACK}; font-size: 12px; color: #52525b;">${safePaymentId}</span>`,
          },
        ]
      : []),
  ];

  const ledgerRows = rowDefinitions
    .map((row, idx) =>
      renderLedgerRow(row.label, row.valueHtml, idx === rowDefinitions.length - 1)
    )
    .join("");

  const receiptCard = renderBorderedCard(
    `
      <div style="margin: 0 0 8px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #71717a;">
        ${governingLaw ? `Tax Invoice · ${escapeHtml(governingLaw)}` : "Transaction Summary"}
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${ledgerRows}
      </table>
    `,
    { padding: "16px 20px", marginBottom: 18 }
  );

  const perksCard = renderBorderedCard(
    `
      <div style="margin: 0 0 10px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #15803d;">
        ${safePlan} Membership Benefits
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="padding: 3px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #3f3f46;">
            &#10003;&nbsp;&nbsp;Unlimited daily habit tracking with full schedule rules
          </td>
        </tr>
        <tr>
          <td style="padding: 3px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #3f3f46;">
            &#10003;&nbsp;&nbsp;Custom day cutoff hours to protect late-night routines
          </td>
        </tr>
        <tr>
          <td style="padding: 3px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #3f3f46;">
            &#10003;&nbsp;&nbsp;Extended 140-day compounding analytics &amp; heatmaps
          </td>
        </tr>
        <tr>
          <td style="padding: 3px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #09090b;">
            &#10003;&nbsp;&nbsp;<strong>+${sparksCount} Sparks</strong> credited directly to your Vault
          </td>
        </tr>
      </table>
    `,
    { accentLeftColor: "#16a34a", padding: "16px 20px", marginBottom: 6 }
  );

  const contentHtml = `
    ${renderEyebrow("Payment Receipt & Tax Invoice")}
    ${renderHeading(`Welcome to Habitly ${safePlan}, ${safeFirstName}`)}
    ${renderParagraph(
      amount > 0
        ? `Thank you for investing in your daily compounding. Your Razorpay payment of <strong style="color: #09090b;">${formattedAmount}</strong> has been confirmed and your ${safePlan} membership is now active.`
        : `Your ${safePlan} membership coupon was verified and your ${safePlan} access has been activated immediately.`,
      22
    )}
    ${receiptCard}
    ${perksCard}
    ${renderPrimaryButton(safeDashboardHref, "Open Dashboard")}
    ${renderSecondaryNote(
      "Need an updated GST/VAT invoice or have a billing question? Simply reply directly to this email."
    )}
  `;

  return renderEmailLayout({
    title: `Payment Confirmed — Habitly ${plan} Plan`,
    preheader: `Your invoice of ${amountLabel} for Habitly ${plan} is confirmed.`,
    badgeLabel: "Payment Confirmed",
    badgeTone: "emerald",
    contentHtml,
    footerNote:
      "Automatic tax invoice generated for your Habitly subscription.",
    settingsUrl: deriveSettingsUrl(dashboardUrl),
  });
}
