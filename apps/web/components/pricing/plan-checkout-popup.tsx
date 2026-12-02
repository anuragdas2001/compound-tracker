'use client';

import { useEffect } from 'react';
import { ArrowRight, Check, Loader2, Tag, X } from 'lucide-react';
import {
  convertUsdMajorToMinor,
  formatCurrencyAmount,
} from '@/lib/payment-currencies';
import { PricingBreakdown } from '@/lib/tax-compliance';

export type PopupCurrency = 'USD' | 'INR';

export interface PlanPopupTarget {
  planId: 'PRO' | 'ELITE';
  planLabel: string;
  interval: 'monthly' | 'yearly' | 'lifetime';
  usdPrice: number;
  listUsdPrice: number;
}

interface PlanCheckoutPopupProps {
  target: PlanPopupTarget | null;
  currency: PopupCurrency;
  rates: Partial<Record<PopupCurrency, number>>;
  couponInput: string;
  appliedCouponCode: string | null;
  couponError: string | null;
  validatingCoupon: boolean;
  breakdown: PricingBreakdown | null;
  submitting: boolean;
  gatewayOpen: boolean;
  errorMessage: string | null;
  onSelectCurrency: (currency: PopupCurrency) => void;
  onChangeCouponInput: (value: string) => void;
  onApplyCoupon: (codeOverride?: string) => void;
  onRemoveCoupon: () => void;
  onProceedToPay: () => void;
  onClose: () => void;
}

const CURRENCY_CHOICES: Array<{
  code: PopupCurrency;
  label: string;
  methodsHint: string;
}> = [
  {
    code: 'USD',
    label: 'US $',
    methodsHint: 'International Cards · 0% Export Tax',
  },
  {
    code: 'INR',
    label: 'INR (₹)',
    methodsHint: 'UPI, Cards, Netbanking · +18% GST',
  },
];

export function PlanCheckoutPopup({
  target,
  currency,
  rates,
  couponInput,
  appliedCouponCode,
  couponError,
  validatingCoupon,
  breakdown,
  submitting,
  gatewayOpen,
  errorMessage,
  onSelectCurrency,
  onChangeCouponInput,
  onApplyCoupon,
  onRemoveCoupon,
  onProceedToPay,
  onClose,
}: PlanCheckoutPopupProps) {
  useEffect(() => {
    if (!target || gatewayOpen || submitting) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, gatewayOpen, submitting, onClose]);

  if (!target || gatewayOpen || !breakdown) {
    return null;
  }

  const fmt = (minor: number) =>
    formatCurrencyAmount(Number((minor / 100).toFixed(2)), currency);

  const totalFormatted = fmt(breakdown.totalMinor);
  const usdLabel = formatCurrencyAmount(target.usdPrice, 'USD');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-checkout-popup-title"
    >
      <div className="relative w-full max-w-[400px] rounded-[22px] border border-[var(--c-border)] bg-[var(--c-surface)] p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close popup"
          className="absolute right-4 top-4 rounded-lg p-1 text-[var(--c-muted)] hover:bg-[var(--c-surface-soft)] hover:text-[var(--c-text)] transition-colors disabled:opacity-50"
        >
          <X size={16} />
        </button>

        {/* Header */}
        <div className="pr-7">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--c-accent-text)]">
            {target.planLabel} &bull; {usdLabel} USD
          </div>
          <h3
            id="plan-checkout-popup-title"
            className="mt-1 text-lg font-bold text-[var(--c-text)] tracking-tight"
          >
            Choose Currency &amp; Discount
          </h3>
        </div>

        {/* 1. US $ or INR Selector */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {CURRENCY_CHOICES.map((choice) => {
            const isSelected = currency === choice.code;
            const convertedMinor = convertUsdMajorToMinor(
              target.usdPrice,
              choice.code,
              rates
            );
            return (
              <button
                key={choice.code}
                type="button"
                disabled={submitting}
                onClick={() => onSelectCurrency(choice.code)}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? 'border-[var(--c-primary)] bg-[#3ae484]/12 shadow-[0_0_0_1px_rgba(58,228,132,0.25)]'
                    : 'border-[var(--c-border)] bg-[var(--c-inset)]/60 hover:border-[var(--c-muted)]/60'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-bold text-[var(--c-text)]">
                    {choice.label}
                  </span>
                  {isSelected && (
                    <Check size={14} className="text-[var(--c-primary)]" />
                  )}
                </div>
                <span className="mt-1 text-base font-extrabold text-[var(--c-accent-text)]">
                  {formatCurrencyAmount(convertedMinor / 100, choice.code)}
                </span>
                <span className="mt-0.5 text-[10px] leading-tight text-[var(--c-faint)]">
                  {choice.methodsHint}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2. Discount / Coupon Chooser */}
        <div className="mt-3.5">
          <div className="flex items-center gap-1.5 mb-2">
            <Tag size={12} className="text-[var(--c-primary)]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--c-muted)]">
              Discount / Coupon
            </span>
          </div>

          {appliedCouponCode ? (
            <div className="flex items-center justify-between rounded-xl border border-[#3ae484]/35 bg-[#3ae484]/10 px-3 py-2 text-xs">
              <span className="font-semibold text-[#3ae484]">
                {appliedCouponCode} applied (-{fmt(breakdown.couponDiscountMinor)})
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={onRemoveCoupon}
                aria-label="Remove coupon"
                className="text-[var(--c-muted)] hover:text-[var(--c-text)]"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={couponInput}
                  disabled={submitting || validatingCoupon}
                  onChange={(e) => onChangeCouponInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onApplyCoupon();
                    }
                  }}
                  placeholder="Enter coupon code"
                  className="flex-1 min-w-0 rounded-lg border border-[var(--c-border)] bg-[var(--c-inset)] px-2.5 py-1.5 text-xs font-mono uppercase text-[var(--c-text)] placeholder:text-[var(--c-faint)] focus:border-[var(--c-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={submitting || validatingCoupon || !couponInput.trim()}
                  onClick={() => onApplyCoupon()}
                  className="rounded-lg border border-[var(--c-border)] bg-[var(--c-inset)] px-3 py-1.5 text-xs font-bold text-[var(--c-text)] hover:border-[var(--c-primary)] disabled:opacity-50"
                >
                  {validatingCoupon ? '...' : 'Apply'}
                </button>
              </div>
              {couponError && (
                <p className="mt-1 text-[11px] text-red-400">{couponError}</p>
              )}
            </>
          )}
        </div>

        {/* 3. Compact Totals Summary */}
        <div className="mt-3.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-inset)]/45 px-3 py-2.5 text-xs space-y-1">
          <div className="flex justify-between text-[var(--c-muted)]">
            <span>Subtotal</span>
            <span className="text-[var(--c-text)]">{fmt(breakdown.subtotalMinor)}</span>
          </div>

          {breakdown.couponDiscountMinor > 0 && (
            <div className="flex justify-between text-[#3ae484]">
              <span>Coupon ({appliedCouponCode})</span>
              <span>-{fmt(breakdown.couponDiscountMinor)}</span>
            </div>
          )}

          {currency === 'INR' ? (
            <div className="flex justify-between text-[var(--c-muted)]">
              <span>GST (18% India · CGST+SGST)</span>
              <span className="text-[var(--c-text)]">+{fmt(breakdown.taxAmountMinor)}</span>
            </div>
          ) : (
            <div className="flex justify-between text-[var(--c-muted)]">
              <span>Tax (0% Export LUT)</span>
              <span className="text-[var(--c-text)]">{fmt(0)}</span>
            </div>
          )}

          <div className="flex items-baseline justify-between border-t border-[var(--c-border)]/70 pt-1.5">
            <span className="font-bold text-[var(--c-text)]">Total Payable</span>
            <span className="text-base font-extrabold text-[var(--c-accent-text)]">
              {totalFormatted} {currency}
            </span>
          </div>
        </div>

        {errorMessage && (
          <div className="mt-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {errorMessage}
          </div>
        )}

        {/* 4. Proceed to Pay CTA */}
        <button
          type="button"
          disabled={submitting}
          onClick={onProceedToPay}
          className="app-btn app-btn-primary mt-4 w-full py-3 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              <span>Opening Razorpay...</span>
            </>
          ) : breakdown.totalMinor <= 0 ? (
            <>
              <span>Proceed &amp; Activate Free</span>
              <ArrowRight size={17} />
            </>
          ) : (
            <>
              <span>Proceed to Pay &middot; {totalFormatted}</span>
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

