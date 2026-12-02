'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { toast } from 'react-hot-toast';
import { 
  CheckCircle2, 
  Sparkles, 
  Crown, 
  Zap,
  ArrowRight,
  ShieldCheck,
  LifeBuoy,
  Loader2,
  Check
} from 'lucide-react';

import {
  FALLBACK_USD_RATES,
  PaymentCurrencyCode,
  buildRazorpayDisplayConfig,
} from '@/lib/payment-currencies';
import {
  AppliedDiscountInput,
  calculatePricingBreakdown,
  detectDefaultBillingRegion,
  resolveTaxProfile,
} from '@/lib/tax-compliance';
import { BUILTIN_PROMO_COUPONS } from '@/lib/promo-catalog';
import {
  PlanCheckoutPopup,
  PlanPopupTarget,
  PopupCurrency,
} from '@/components/pricing/plan-checkout-popup';

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: { description?: string };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (res: RazorpayFailureResponse) => void) => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;
type WindowWithRazorpay = Window & { Razorpay?: RazorpayConstructor };

const fontDisplay = { fontFamily: "var(--font-display), ui-sans-serif, system-ui, sans-serif", letterSpacing: "-0.025em" };
const fontMono = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

const PRICING_TIERS = [
  {
    id: 'STARTER',
    name: 'Starter',
    desc: 'Perfect for building your first consistent routine.',
    monthlyPrice: 0,
    yearlyPrice: 0,
    strikeMonthlyPrice: 0,
    strikeYearlyPrice: 0,
    priceLabel: '$0',
    icon: Zap,
    color: '#9CA3AF',
    features: [
      'Track up to 3 daily habits',
      'Basic streak tracking',
      'Standard community access',
      'Bronze & Silver badges',
      '150 Welcome Sparks bonus',
    ],
    buttonText: 'Get Started Free',
    popular: false,
  },
  {
    id: 'PRO',
    name: 'Pro',
    desc: 'Unlock the full potential of your self-improvement journey.',
    strikeMonthlyPrice: 15,
    monthlyPrice: 9,
    strikeYearlyPrice: 9,
    yearlyPrice: 6, // $72/year ($6/mo)
    strikeYearlyTotal: 108,
    yearlyTotal: 72,
    discountBadge: 'Save 40%',
    icon: Sparkles,
    color: 'var(--c-primary)',
    features: [
      'Unlimited habit tracking',
      'Advanced analytics & 140-day heatmaps',
      'Premium gamification (Gold+ tiers)',
      'Global & National Leaderboards',
      'Custom habit schedules (Mon/Wed/Fri)',
      '+500 Bonus Sparks on upgrade',
    ],
    buttonText: 'Upgrade to Pro',
    popular: true,
  },
  {
    id: 'ELITE',
    name: 'Elite',
    desc: 'For the highly dedicated. Pay once, own it forever.',
    strikePrice: 199,
    monthlyPrice: 99,
    yearlyPrice: 99,
    discountBadge: '50% OFF',
    isLifetime: true,
    icon: Crown,
    color: '#F59E0B',
    features: [
      'Everything in Pro forever',
      'Exclusive Elite profile badge 👑',
      'Early access to beta power-ups',
      'Direct priority developer support',
      'Unlimited custom themes',
      '+2,000 Bonus Sparks on upgrade',
    ],
    buttonText: 'Get Lifetime Access',
    popular: false,
  }
];

const FAQS = [
  {
    q: 'How does the Razorpay checkout work?',
    a: 'Razorpay provides instant payment support for UPI (Google Pay, PhonePe, Paytm), credit/debit cards, netbanking, EMI, and active Razorpay Checkout offers with bank-grade 256-bit encryption.'
  },
  {
    q: 'Can I change my plan later?',
    a: 'Absolutely. You can upgrade to Elite lifetime anytime, or downgrade back to Starter from your profile settings.'
  },
  {
    q: 'Is the Elite plan really a one-time payment?',
    a: 'Yes! You pay once via Razorpay and get lifetime access to all current and future Pro/Elite features forever. No monthly or annual renewals.'
  },
  {
    q: 'What happens immediately after payment?',
    a: 'Your account is automatically upgraded instantly in real time. Your habit limit is lifted to unlimited, and bonus Sparks are credited directly to your vault.'
  }
];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && (window as WindowWithRazorpay).Razorpay) {
      return resolve(true);
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PricingPage() {
  const [isYearly, setIsYearly] = useState(true);
  const [loadingTier, setLoadingTier] = useState<string | null>(null);
  const [popupTarget, setPopupTarget] = useState<PlanPopupTarget | null>(null);
  const [currency, setCurrency] = useState<PopupCurrency>('INR');
  const [rates, setRates] = useState<Record<PaymentCurrencyCode, number>>(FALLBACK_USD_RATES);
  const [ratesLoaded, setRatesLoaded] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedDiscountInput | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const { data: session, update: updateSession } = useSession();
  const router = useRouter();

  const currentPlan = (session?.user as { plan?: string } | undefined)?.plan || 'STARTER';

  const openPlanPopup = (planId: 'PRO' | 'ELITE') => {
    if (!session?.user) {
      toast.error('Please sign in to upgrade your plan.');
      router.push(`/login?callbackUrl=${encodeURIComponent('/pricing')}`);
      return;
    }

    const interval: PlanPopupTarget['interval'] =
      planId === 'ELITE' ? 'lifetime' : isYearly ? 'yearly' : 'monthly';
    const usdPrice = planId === 'ELITE' ? 99 : isYearly ? 72 : 9;
    const listUsdPrice = planId === 'ELITE' ? 199 : isYearly ? 108 : 15;
    const planLabel =
      planId === 'ELITE'
        ? 'Elite (Lifetime)'
        : isYearly
          ? 'Pro (Annual)'
          : 'Pro (Monthly)';

    const detected = detectDefaultBillingRegion();
    const defaultCoupon = BUILTIN_PROMO_COUPONS.LAUNCH20 ?? null;
    setCurrency(detected.currency === 'INR' ? 'INR' : 'USD');
    setAppliedCoupon(defaultCoupon);
    setCouponInput(defaultCoupon?.code || '');
    setCouponError(null);
    setCheckoutError(null);
    setGatewayOpen(false);
    setPopupTarget({ planId, planLabel, interval, usdPrice, listUsdPrice });

    if (!ratesLoaded) {
      fetch('/api/payments/rates')
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (payload?.rates) {
            setRates(payload.rates);
            setRatesLoaded(true);
          }
        })
        .catch(() => {
          // Retain fallback rates cleanly
        });
    }
  };

  const handleApplyCoupon = async (codeOverride?: string) => {
    if (!popupTarget) return;
    const candidate = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!candidate) {
      setCouponError('Enter a coupon code.');
      return;
    }

    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await fetch('/api/payments/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: candidate,
          plan: popupTarget.planId,
          interval: popupTarget.interval,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setCouponError(data.error || 'Invalid coupon code.');
        setValidatingCoupon(false);
        return;
      }
      setCouponInput(candidate);
      setAppliedCoupon(data.coupon);
      setCheckoutError(null);
      toast.success(`Coupon ${data.coupon.code} applied!`);
    } catch {
      setCouponError('Could not validate coupon. Please try again.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const billingCountry = currency === 'INR' ? 'IN' : 'ROW';
  const billingState = currency === 'INR' ? '29' : 'EXPORT';
  const popupBreakdown = popupTarget
    ? calculatePricingBreakdown({
        baseUsdPrice: popupTarget.usdPrice,
        listUsdPrice: popupTarget.listUsdPrice,
        currency,
        rates,
        coupon: appliedCoupon,
        taxProfile: resolveTaxProfile({
          countryCode: billingCountry,
          stateCode: billingState,
        }),
      })
    : null;

  const handleProceedToPay = async () => {
    if (!popupTarget) return;

    const { planId, interval } = popupTarget;
    setLoadingTier(planId);
    setCheckoutError(null);

    try {
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: planId,
          interval,
          currency,
          couponCode: appliedCoupon?.code || undefined,
          billingCountry,
          billingState,
        }),
      });

      const orderData = await orderRes.json();

      if (!orderRes.ok) {
        const msg = orderData.error || 'Failed to create order.';
        setCheckoutError(msg);
        toast.error(msg);
        setLoadingTier(null);
        return;
      }

      if (orderData.freeActivation) {
        setPopupTarget(null);
        toast.success(`🎉 ${orderData.message || 'Upgraded successfully!'}`);
        await updateSession();
        router.push('/dashboard?upgraded=true');
        setLoadingTier(null);
        return;
      }

      // If in Dev / Mock mode without real Razorpay keys
      if (orderData.simulated) {
        toast.loading('Simulating payment confirmation...', { duration: 1500 });

        const verifyRes = await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: orderData.orderId,
            paymentId: `pay_mock_${Date.now()}`,
            signature: 'simulated_dev_signature',
          }),
        });

        const verifyData = await verifyRes.json();

        if (verifyRes.ok) {
          setPopupTarget(null);
          toast.success(`🎉 ${verifyData.message || 'Upgraded successfully!'}`);
          await updateSession();
          router.push('/dashboard?upgraded=true');
        } else {
          const msg = verifyData.error || 'Verification failed.';
          setCheckoutError(msg);
          toast.error(msg);
        }
        setLoadingTier(null);
        return;
      }

      // Launch native Razorpay Checkout
      const scriptLoaded = await loadRazorpayScript();
      const RazorpayCtor = (window as WindowWithRazorpay).Razorpay;
      if (!scriptLoaded || !RazorpayCtor) {
        const msg = 'Could not load Razorpay payment gateway. Please check your internet connection.';
        setCheckoutError(msg);
        toast.error(msg);
        setLoadingTier(null);
        return;
      }

      const displayConfig = buildRazorpayDisplayConfig(currency);

      const options: Record<string, unknown> = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || currency,
        name: 'Habitly',
        description: `Upgrade to ${orderData.planName}`,
        order_id: orderData.orderId,
        ...(orderData.offerId ? { offer_id: orderData.offerId } : {}),
        prefill: {
          name: orderData.user?.name || '',
          email: orderData.user?.email || '',
        },
        config: displayConfig,
        theme: {
          color: '#a8fe43',
          backdrop_color: 'rgba(12, 13, 17, 0.9)',
        },
        handler: async function (response: RazorpaySuccessResponse) {
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyRes.ok) {
              setGatewayOpen(false);
              setPopupTarget(null);
              toast.success(`🎉 ${verifyData.message || 'Payment successful!'}`);
              await updateSession();
              router.push('/dashboard?upgraded=true');
            } else {
              const msg = verifyData.error || 'Payment verification failed.';
              setGatewayOpen(false);
              setCheckoutError(msg);
              toast.error(msg);
            }
          } catch {
            setGatewayOpen(false);
            setCheckoutError('Error verifying payment.');
            toast.error('Error verifying payment.');
          } finally {
            setLoadingTier(null);
          }
        },
        modal: {
          ondismiss: function () {
            setGatewayOpen(false);
            setLoadingTier(null);
          },
        },
      };

      const rzp = new RazorpayCtor(options);
      rzp.on('payment.failed', function (response: RazorpayFailureResponse) {
        const desc = response.error?.description || 'Transaction unsuccessful';
        setGatewayOpen(false);
        setCheckoutError(`Payment failed: ${desc}`);
        toast.error(`Payment failed: ${desc}`);
        setLoadingTier(null);
      });
      setGatewayOpen(true);
      rzp.open();
    } catch {
      setGatewayOpen(false);
      setCheckoutError('Network error while launching checkout.');
      toast.error('Network error while launching checkout.');
      setLoadingTier(null);
    }
  };

  return (
    <main className="min-h-screen text-[var(--c-text)] pb-28 relative overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 pt-16 relative z-10">
        
        {/* Header Section */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#3ae484]/10 text-[var(--c-accent-text)] border border-[#3ae484]/25 text-sm font-bold tracking-wide uppercase mb-6 shadow-[0_0_20px_rgba(58,228,132,0.1)]">
            <Sparkles size={16} />
            <span className="app-gradient-text">Level Up Your Life</span>
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold text-[var(--c-text)] tracking-tight drop-shadow-sm mb-6" style={fontDisplay}>
            Invest in your <span className="app-gradient-text">consistency.</span>
          </h1>
          <p className="text-xl text-[var(--c-muted)] font-medium leading-relaxed">
            Join thousands of others building unstoppable habits with Razorpay-powered instant activation.
          </p>

          {/* Billing Toggle */}
          <div className="mt-10 flex items-center justify-center gap-4">
            <span className={`text-sm font-semibold transition-colors duration-300 ${!isYearly ? 'text-[var(--c-text)]' : 'text-[var(--c-muted)]'}`}>Monthly</span>
            <button 
              onClick={() => setIsYearly(!isYearly)}
              className="relative w-16 h-8 rounded-full bg-[var(--c-surface-soft)] border border-[var(--c-border)] transition-colors focus:outline-none"
            >
              <div 
                className={`app-gradient-btn absolute top-1 bottom-1 w-6 rounded-full shadow-sm transition-all duration-500 ease-out ${isYearly ? 'left-[calc(100%-1.75rem)]' : 'left-1'}`}
              />
            </button>
            <span className={`text-sm font-semibold flex items-center gap-2 transition-colors duration-300 ${isYearly ? 'text-[var(--c-text)]' : 'text-[var(--c-muted)]'}`}>
              Yearly
              <span className="bg-[#3ae484]/15 text-[var(--c-accent-text)] text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full font-bold border border-[#3ae484]/30">Save 33%</span>
            </span>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-8 items-center max-w-5xl mx-auto mb-32">
          {PRICING_TIERS.map((tier) => {
            const isPro = tier.id === 'PRO';
            const isElite = tier.id === 'ELITE';
            const isCurrent = currentPlan === tier.id;
            const isLoading = loadingTier === tier.id;

            return (
              <div 
                key={tier.id} 
                className={`relative rounded-[28px] transition-all duration-300 flex flex-col ${
                  isPro 
                    ? 'app-spotlight border-[#3ae484]/55 md:-translate-y-3 z-10'
                    : 'app-tile'
                }`}
              >
                {/* Popular Badge */}
                {isPro && (
                  <div className="app-mono app-gradient-btn absolute -top-3.5 left-1/2 -translate-x-1/2 border border-[#3ae484]/60 text-[#07140c] text-[11px] font-bold uppercase tracking-widest px-4 py-1 rounded-full shadow-md whitespace-nowrap z-20">
                    Most Popular
                  </div>
                )}

                <div className="p-8 pb-0">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl shadow-sm" style={{ backgroundColor: `${tier.color}15`, color: tier.color }}>
                        <tier.icon size={22} />
                      </div>
                      <h3 className="text-2xl font-bold text-[var(--c-text)]" style={fontDisplay}>{tier.name}</h3>
                    </div>

                    {isCurrent && (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#3ae484]/15 text-[var(--c-accent-text)] border border-[#3ae484]/35 flex items-center gap-1">
                        <Check size={12} /> <span className="app-gradient-text">Active Plan</span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--c-muted)] font-medium h-10">{tier.desc}</p>
                  
                  <div className="mt-6 mb-3 flex flex-wrap items-baseline gap-2.5">
                    {tier.id !== 'STARTER' && (
                      <span
                        className="text-xl sm:text-2xl font-medium text-[var(--c-faint)] line-through decoration-[var(--c-faint)] decoration-2"
                        style={fontMono}
                        aria-label="Original price"
                      >
                        ${(tier.isLifetime
                          ? tier.strikePrice
                          : isYearly
                            ? tier.strikeYearlyPrice
                            : tier.strikeMonthlyPrice
                        )?.toLocaleString()}
                      </span>
                    )}
                    <span className="text-4xl sm:text-5xl font-bold text-[var(--c-text)] tracking-tight" style={fontMono}>
                      {tier.id === 'STARTER' 
                        ? '$0' 
                        : tier.isLifetime 
                          ? `$${tier.monthlyPrice.toLocaleString()}` 
                          : `$${(isYearly ? tier.yearlyPrice : tier.monthlyPrice).toLocaleString()}`
                      }
                    </span>
                    {!tier.isLifetime && tier.id !== 'STARTER' && (
                      <span className="text-[var(--c-muted)] font-medium mb-1">/mo</span>
                    )}
                    {tier.discountBadge && (
                      <span
                        className={`app-mono ml-auto rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                          isElite
                            ? 'border-amber-400/35 bg-amber-400/12 text-amber-400'
                            : 'border-[#3ae484]/35 bg-[#3ae484]/12 text-[var(--c-accent-text)]'
                        }`}
                      >
                        {isElite ? tier.discountBadge : isYearly ? 'Save 33%' : tier.discountBadge}
                      </span>
                    )}
                  </div>
                  
                  {/* Billing subtitle */}
                  <div className="min-h-5 mb-6">
                    {tier.id === 'STARTER' && (
                      <p className="text-xs text-[var(--c-muted)] font-medium">Free forever &bull; No credit card required</p>
                    )}
                    {isYearly && isPro && (
                      <p className="text-xs text-[var(--c-accent-text)] font-semibold">
                        Billed annually (
                        <span className="line-through text-[var(--c-faint)] mr-1 font-normal">
                          ${tier.strikeYearlyTotal?.toLocaleString()}
                        </span>
                        ${tier.yearlyTotal?.toLocaleString()}/year)
                      </p>
                    )}
                    {!isYearly && isPro && (
                      <p className="text-xs text-[var(--c-muted)] font-medium">
                        Billed monthly (
                        <span className="line-through text-[var(--c-faint)] mr-1">
                          ${tier.strikeMonthlyPrice?.toLocaleString()}
                        </span>
                        ${tier.monthlyPrice.toLocaleString()}/month)
                      </p>
                    )}
                    {isElite && (
                      <p className="text-xs text-[#F59E0B] font-semibold">
                        Pay once (
                        <span className="line-through text-[var(--c-faint)] mr-1 font-normal">
                          ${tier.strikePrice?.toLocaleString()}
                        </span>
                        ${tier.monthlyPrice.toLocaleString()}) &bull; Lifetime ownership
                      </p>
                    )}
                  </div>

                  {/* Action CTA Button */}
                  {tier.id === 'STARTER' ? (
                    <Link 
                      href={session?.user ? "/dashboard" : "/signup"}
                      className="w-full py-4 rounded-[16px] font-bold text-[15px] transition-all duration-300 flex items-center justify-center gap-2 bg-[var(--c-surface)] text-[var(--c-text)] border border-[var(--c-border)] hover:border-[var(--c-primary)]/50 hover:bg-[var(--c-surface-soft)]"
                    >
                      {session?.user ? "Go to Dashboard" : "Get Started Free"}
                      <ArrowRight size={18} />
                    </Link>
                  ) : (
                    <button
                      onClick={() => openPlanPopup(tier.id as 'PRO' | 'ELITE')}
                      disabled={isCurrent || isLoading}
                      className={`app-btn w-full py-3.5 text-[15px] group ${
                        isCurrent 
                          ? 'opacity-60 cursor-not-allowed bg-[var(--c-inset)] text-[var(--c-muted)] border border-[var(--c-border)]'
                          : isPro 
                            ? 'app-btn-primary' 
                            : 'bg-amber-400 text-[#07140c] hover:brightness-105'
                      }`}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          <span>Preparing Razorpay...</span>
                        </>
                      ) : isCurrent ? (
                        <span>Currently Subscribed</span>
                      ) : (
                        <>
                          <span>{tier.buttonText}</span>
                          <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="p-8 pt-8 mt-4 border-t border-[var(--c-border)]/40 flex-1 flex flex-col justify-end">
                  <p className="text-xs font-bold uppercase tracking-widest text-[var(--c-muted)] mb-4">What&apos;s included</p>
                  <ul className="space-y-4">
                    {tier.features.map((feature, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-3">
                        <div className="shrink-0 mt-0.5">
                           <CheckCircle2 size={18} className={isPro ? 'text-[var(--c-primary)]' : isElite ? 'text-[#F59E0B]' : 'text-[var(--c-muted)]'} />
                        </div>
                        <span className="text-sm font-medium text-[var(--c-text)]/90">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

              </div>
            );
          })}
        </div>
        
        {/* Trusted By / Feature highlights row */}
        <div className="border-y border-[var(--c-border)]/40 py-12 mb-24 bg-[var(--c-surface-soft)]/20">
          <div className="flex flex-col md:flex-row items-center justify-center gap-12 text-center">
            <div className="flex items-center gap-3">
              <ShieldCheck size={28} className="text-[var(--c-primary)]" />
              <div className="text-left">
                <p className="font-bold text-[var(--c-text)]">Razorpay Secured</p>
                <p className="text-xs text-[var(--c-muted)] font-medium">UPI, Cards, Netbanking & EMI</p>
              </div>
            </div>
            <div className="hidden md:block w-px h-10 bg-[var(--c-border)]" />
            <div className="flex items-center gap-3">
              <LifeBuoy size={28} className="text-[#3B82F6]" />
              <div className="text-left">
                <p className="font-bold text-[var(--c-text)]">24/7 Priority Support</p>
                <p className="text-xs text-[var(--c-muted)] font-medium">Always here to help you compound</p>
              </div>
            </div>
            <div className="hidden md:block w-px h-10 bg-[var(--c-border)]" />
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full border-2 border-[var(--c-bg)] bg-gradient-to-br from-[#F59E0B] to-[#EF4444]" />
                <div className="w-8 h-8 rounded-full border-2 border-[var(--c-bg)] bg-gradient-to-br from-[var(--c-primary)] to-[#3B82F6]" />
                <div className="w-8 h-8 rounded-full border-2 border-[var(--c-bg)] bg-gradient-to-br from-[#8B5CF6] to-[#EC4899]" />
              </div>
              <div className="text-left ml-2">
                <p className="font-bold text-[var(--c-text)]">10,000+ Habit Architects</p>
                <p className="text-xs text-[var(--c-muted)] font-medium">Building unstoppable momentum daily</p>
              </div>
            </div>
          </div>
        </div>

        {/* FAQs */}
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-[var(--c-text)] mb-10" style={fontDisplay}>Frequently Asked Questions</h2>
          <div className="space-y-4">
            {FAQS.map((faq, idx) => (
              <div key={idx} className="p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)] hover:bg-[var(--c-surface-soft)]/50 transition-colors">
                <h4 className="text-lg font-bold text-[var(--c-text)] mb-2">{faq.q}</h4>
                <p className="text-[var(--c-muted)] font-medium leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

      </div>

      <PlanCheckoutPopup
        target={popupTarget}
        currency={currency}
        rates={rates}
        couponInput={couponInput}
        appliedCouponCode={appliedCoupon?.code || null}
        couponError={couponError}
        validatingCoupon={validatingCoupon}
        breakdown={popupBreakdown}
        submitting={loadingTier !== null}
        gatewayOpen={gatewayOpen}
        errorMessage={checkoutError}
        onSelectCurrency={(next) => {
          setCurrency(next);
          setCheckoutError(null);
        }}
        onChangeCouponInput={(val) => {
          setCouponInput(val);
          setCouponError(null);
        }}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={() => {
          setAppliedCoupon(null);
          setCouponInput('');
          setCouponError(null);
        }}
        onProceedToPay={handleProceedToPay}
        onClose={() => {
          if (loadingTier === null) {
            setPopupTarget(null);
            setCheckoutError(null);
          }
        }}
      />
    </main>
  );
}
