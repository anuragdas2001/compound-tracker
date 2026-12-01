"use client";

import { useState, type Dispatch, SetStateAction } from "react";
import {
  Crown,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Trophy,
  Zap,
  RotateCcw,
  History,
  ChevronRight,
  Flame,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { toast } from "react-hot-toast";
import {
  usePurchaseItem,
  useInventory,
  useActivateBoost,
  useStoreItems,
} from "@repo/query/gamification/useGamificationMutations";
import { useGamificationSummary } from "@repo/query/gamification/useGamificationSummary";

import { C, fontDisplay, fontMono } from "./constants";
import TransactionLedgerModal from "../transaction-ledger-modal";

type StoreViewProps = {
  sparks: number;
  setSparks: Dispatch<SetStateAction<number>>;
  ownedThemes: string[];
  setOwnedThemes: Dispatch<SetStateAction<string[]>>;
  activeTheme: string;
  setActiveTheme: (id: string, color: string) => void;
};

const themes = [
  { id: "green", itemType: "THEME_GREEN", name: "Emerald", color: "22, 163, 74", price: 0 },
  { id: "blue", itemType: "THEME_BLUE", name: "Ocean", color: "59, 130, 246", price: 50 },
  { id: "purple", itemType: "THEME_PURPLE", name: "Amethyst", color: "168, 85, 247", price: 100 },
  { id: "rose", itemType: "THEME_ROSE", name: "Rose", color: "244, 63, 94", price: 150 },
  { id: "gold", itemType: "THEME_GOLD", name: "Obsidian Gold", color: "245, 158, 11", price: 250 },
];

export function StoreView({
  sparks,
  setSparks,
  ownedThemes,
  setOwnedThemes,
  activeTheme,
  setActiveTheme,
}: StoreViewProps) {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const userPlan = (session?.user as any)?.plan || "STARTER";
  const purchaseItemMutation = usePurchaseItem();
  const activateBoostMutation = useActivateBoost();
  const { data: inventory = [] } = useInventory(userId);
  const { data: summary } = useGamificationSummary(userId);
  const { data: catalog = [] } = useStoreItems();

  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const realSparks = summary?.sparksBalance ?? sparks;

  const getInventoryCount = (type: string): number => {
    const item = inventory.find((i: any) => i.powerUpType === type);
    return item?.quantity || 0;
  };

  const shieldCount = getInventoryCount("STREAK_SHIELD");
  const freezeCount = getInventoryCount("STREAK_FREEZE");
  const xpBoostCount = getInventoryCount("XP_BOOST");
  const doubleXpCount = getInventoryCount("DOUBLE_XP");
  const recoveryCount = getInventoryCount("STREAK_RECOVERY");
  const eliteAuraCount = getInventoryCount("ELITE_AURA");

  const isBoostActive = summary?.isBoostActive;
  const boostExpiresAt = summary?.boostExpiresAt;

  // Merge DB-owned themes with starter green & Elite perks
  const effectiveOwnedThemes = new Set<string>(["green", ...ownedThemes]);
  for (const t of themes) {
    if (getInventoryCount(t.itemType) > 0 || userPlan === "ELITE") {
      effectiveOwnedThemes.add(t.id);
    }
  }

  const handleBuyTheme = (theme: (typeof themes)[number]) => {
    if (effectiveOwnedThemes.has(theme.id)) {
      setActiveTheme(theme.id, theme.color);
      toast.success(`${theme.name} theme activated!`);
      return;
    }

    const effectivePrice = userPlan === "ELITE" ? 0 : theme.price;
    if (realSparks >= effectivePrice && userId) {
      purchaseItemMutation.mutate(
        { userId, itemType: theme.itemType },
        {
          onSuccess: () => {
            setSparks((s) => Math.max(0, s - effectivePrice));
            setOwnedThemes([...Array.from(effectiveOwnedThemes), theme.id]);
            setActiveTheme(theme.id, theme.color);
            toast.success(`${theme.name} theme unlocked and activated!`);
          },
          onError: (err: any) => {
            toast.error(err.response?.data?.message || "Failed to unlock theme.");
          },
        }
      );
    }
  };

  const handleBuyPowerUp = (itemType: string, itemName: string, cost: number) => {
    if (!userId) {
      toast.error("Please sign in to purchase power-ups.");
      return;
    }
    if (realSparks < cost) {
      toast.error(`Not enough Sparks. You need ${cost} Sparks for ${itemName}.`);
      return;
    }

    purchaseItemMutation.mutate(
      { userId, itemType },
      {
        onSuccess: (res: any) => {
          if (typeof res?.data?.summary?.sparksBalance === "number") {
            setSparks(res.data.summary.sparksBalance);
          } else {
            setSparks((s) => Math.max(0, s - cost));
          }
          toast.success(res?.data?.message || `${itemName} added to your inventory! 🛡️`);
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || `Failed to purchase ${itemName}.`);
        },
      }
    );
  };

  const handleActivateBoost = (powerUpType: "DOUBLE_XP" | "XP_BOOST" | "ELITE_AURA", label: string) => {
    if (!userId) return;
    activateBoostMutation.mutate(
      { userId, powerUpType },
      {
        onSuccess: (res: any) => {
          toast.success(res?.data?.message || `${label} activated!`);
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || `Failed to activate ${label}.`);
        },
      }
    );
  };

  const getCatalogCost = (itemType: string, fallback: number) =>
    catalog.find((c) => c.itemType === itemType)?.effectiveCost ?? fallback;

  return (
    <>
      <div className="mx-auto max-w-4xl space-y-8">
        {/* WALLET BANNER */}
        <div
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-[28px] border p-6"
          style={{ borderColor: C.border, backgroundColor: C.surface }}
        >
          <div>
            <h2 className="mb-1 text-xl font-bold" style={{ color: C.text, ...fontDisplay }}>
              Rewards Wallet &amp; Store
            </h2>
            <p className="text-sm" style={{ color: C.muted }}>
              Earn Sparks by checking in daily &amp; hit milestones to unlock shields, XP Boosts, and custom themes.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-3 rounded-2xl border border-amber-500/30 px-5 py-3"
              style={{ backgroundColor: C.surfaceSoft }}
            >
              <Sparkles className="h-6 w-6 text-amber-400" />
              <div className="flex flex-col">
                <span className="text-2xl font-black text-amber-400" style={fontMono}>
                  {realSparks}
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: C.muted }}>
                  Sparks Balance
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLedgerModalOpen(true)}
              className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-3 text-xs font-semibold text-slate-200 transition-all shadow-sm"
              title="Open audit ledger recording all earned and spent Sparks/XP"
            >
              <History className="h-4 w-4 text-emerald-400" />
              <span>Audit Ledger</span>
            </button>
          </div>
        </div>

        {/* INVENTORY & ACTIVE POWER-UPS */}
        <section className="rounded-2xl border p-6" style={{ borderColor: C.border, backgroundColor: C.surface }}>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3" style={{ borderColor: C.border }}>
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-400" />
              <h3 className="text-base font-bold" style={{ color: C.text, ...fontDisplay }}>
                Your Inventory &amp; Active Power-Ups
              </h3>
            </div>
            {isBoostActive && (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-400 animate-pulse">
                <Flame className="h-3.5 w-3.5 fill-amber-400" />
                <span>
                  {summary?.boostMultiplier || 2}× XP Boost Active{" "}
                  {boostExpiresAt ? `(until ${new Date(boostExpiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})` : ""}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {/* Streak Shield */}
            <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: C.border, backgroundColor: C.surfaceSoft }}>
              <div className="flex items-center justify-between">
                <Shield className="h-5 w-5 text-blue-400" />
                <span className="text-xl font-black text-blue-400" style={fontMono}>{shieldCount}</span>
              </div>
              <span className="mt-2 text-xs font-medium" style={{ color: C.text }}>Streak Shield</span>
              <span className="text-[10px]" style={{ color: C.muted }}>Protects missed days</span>
            </div>

            {/* Streak Freeze */}
            <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: C.border, backgroundColor: C.surfaceSoft }}>
              <div className="flex items-center justify-between">
                <Zap className="h-5 w-5 text-emerald-400" />
                <span className="text-xl font-black text-emerald-400" style={fontMono}>{freezeCount}</span>
              </div>
              <span className="mt-2 text-xs font-medium" style={{ color: C.text }}>Streak Freeze</span>
              <span className="text-[10px]" style={{ color: C.muted }}>Pause chain 24h</span>
            </div>

            {/* XP Boost 1.5x */}
            <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: C.border, backgroundColor: C.surfaceSoft }}>
              <div className="flex items-center justify-between">
                <TrendingUp className="h-5 w-5 text-sky-400" />
                <span className="text-xl font-black text-sky-400" style={fontMono}>{xpBoostCount}</span>
              </div>
              <span className="mt-2 text-xs font-medium" style={{ color: C.text }}>XP Boost (1.5×)</span>
              {xpBoostCount > 0 && !isBoostActive ? (
                <button
                  type="button"
                  onClick={() => handleActivateBoost("XP_BOOST", "XP Boost (1.5×)")}
                  disabled={activateBoostMutation.isPending}
                  className="mt-2 rounded-lg bg-sky-400 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-300 transition-colors"
                >
                  Activate (48h)
                </button>
              ) : (
                <span className="text-[10px]" style={{ color: C.muted }}>{xpBoostCount === 0 ? "None owned" : "Boost active"}</span>
              )}
            </div>

            {/* Double XP Boost 2x */}
            <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: isBoostActive ? "rgba(251, 191, 36, 0.4)" : C.border, backgroundColor: C.surfaceSoft }}>
              <div className="flex items-center justify-between">
                <Flame className="h-5 w-5 text-amber-400" />
                <span className="text-xl font-black text-amber-400" style={fontMono}>{doubleXpCount}</span>
              </div>
              <span className="mt-2 text-xs font-medium" style={{ color: C.text }}>Double XP (2×)</span>
              {doubleXpCount > 0 && !isBoostActive ? (
                <button
                  type="button"
                  onClick={() => handleActivateBoost("DOUBLE_XP", "Double XP Boost")}
                  disabled={activateBoostMutation.isPending}
                  className="mt-2 rounded-lg bg-amber-400 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 transition-colors"
                >
                  {activateBoostMutation.isPending ? "Activating..." : "Activate (24h)"}
                </button>
              ) : isBoostActive ? (
                <span className="mt-2 text-[10px] font-bold text-amber-400">ACTIVE ✓</span>
              ) : (
                <span className="text-[10px]" style={{ color: C.muted }}>None owned</span>
              )}
            </div>

            {/* Streak Recovery */}
            <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: C.border, backgroundColor: C.surfaceSoft }}>
              <div className="flex items-center justify-between">
                <RotateCcw className="h-5 w-5 text-purple-400" />
                <span className="text-xl font-black text-purple-400" style={fontMono}>{recoveryCount}</span>
              </div>
              <span className="mt-2 text-xs font-medium" style={{ color: C.text }}>Recovery Kit</span>
              <span className="text-[10px]" style={{ color: C.muted }}>Restore broken chains</span>
            </div>

            {/* Elite Beta Aura */}
            <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: userPlan === "ELITE" ? "rgba(245,158,11,0.35)" : C.border, backgroundColor: C.surfaceSoft }}>
              <div className="flex items-center justify-between">
                <Crown className="h-5 w-5 text-amber-400" />
                <span className="text-xl font-black text-amber-400" style={fontMono}>{eliteAuraCount}</span>
              </div>
              <span className="mt-2 text-xs font-medium" style={{ color: C.text }}>Elite Aura (3×)</span>
              {eliteAuraCount > 0 && !isBoostActive ? (
                <button
                  type="button"
                  onClick={() => handleActivateBoost("ELITE_AURA", "Elite Aura (3×)")}
                  disabled={activateBoostMutation.isPending}
                  className="mt-2 rounded-lg bg-amber-400 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 transition-colors"
                >
                  Activate (24h)
                </button>
              ) : (
                <span className="text-[10px]" style={{ color: C.muted }}>{userPlan === "ELITE" ? "Elite Beta" : "Elite Only"}</span>
              )}
            </div>
          </div>
        </section>

        {/* POWER-UPS SHOP SECTION */}
        <section>
          <div className="mb-6 flex items-center justify-between border-b pb-2" style={{ borderColor: C.border }}>
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5" style={{ color: C.primary }} />
              <h3 className="text-lg font-semibold" style={{ color: C.text, ...fontDisplay }}>
                Power-Up Shop
              </h3>
            </div>
            <span className="text-xs uppercase tracking-wider" style={{ color: C.muted, ...fontMono }}>
              Server-Validated Economy
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Streak Shield Card */}
            <PowerUpShopCard
              icon={<Shield className="h-6 w-6" />}
              accent="blue"
              title="Streak Shield"
              cost={getCatalogCost("STREAK_SHIELD", 100)}
              description="Protects one active habit streak when you miss a scheduled day. Prevents your chain from breaking back to 0."
              sparks={realSparks}
              pending={purchaseItemMutation.isPending}
              buttonLabel="Get Streak Shield"
              onBuy={() => handleBuyPowerUp("STREAK_SHIELD", "Streak Shield", getCatalogCost("STREAK_SHIELD", 100))}
            />

            {/* Streak Freeze Card */}
            <PowerUpShopCard
              icon={<Zap className="h-6 w-6" />}
              accent="emerald"
              title="Streak Freeze"
              cost={getCatalogCost("STREAK_FREEZE", 75)}
              description="Freezes all routines for 24 hours during travel, illness, or rest without forfeiting streak momentum."
              sparks={realSparks}
              pending={purchaseItemMutation.isPending}
              buttonLabel="Get Streak Freeze"
              onBuy={() => handleBuyPowerUp("STREAK_FREEZE", "Streak Freeze", getCatalogCost("STREAK_FREEZE", 75))}
            />

            {/* XP Boost 1.5x Card */}
            <PowerUpShopCard
              icon={<TrendingUp className="h-6 w-6" />}
              accent="sky"
              title="XP Boost (+50%)"
              cost={getCatalogCost("XP_BOOST", 90)}
              description="Earn 1.5× XP across every habit completion for 48 hours after activation."
              sparks={realSparks}
              pending={purchaseItemMutation.isPending}
              buttonLabel="Get XP Boost"
              onBuy={() => handleBuyPowerUp("XP_BOOST", "XP Boost (+50%)", getCatalogCost("XP_BOOST", 90))}
            />

            {/* Double XP Card */}
            <PowerUpShopCard
              icon={<Flame className="h-6 w-6" />}
              accent="amber"
              title="Double XP 24-Hour Boost"
              cost={getCatalogCost("DOUBLE_XP", 150)}
              description="Supercharge your leveling journey. All habit check-ins award 2× XP for a full 24-hour period."
              sparks={realSparks}
              pending={purchaseItemMutation.isPending}
              buttonLabel="Get Double XP Boost"
              onBuy={() => handleBuyPowerUp("DOUBLE_XP", "Double XP Boost", getCatalogCost("DOUBLE_XP", 150))}
            />

            {/* Streak Recovery Kit Card */}
            <PowerUpShopCard
              icon={<RotateCcw className="h-6 w-6" />}
              accent="purple"
              title="Streak Recovery Kit"
              cost={getCatalogCost("STREAK_RECOVERY", 200)}
              description="Repair a broken streak up to 14 days in the past and restore your compounding trajectory."
              sparks={realSparks}
              pending={purchaseItemMutation.isPending}
              buttonLabel="Get Streak Recovery Kit"
              onBuy={() => handleBuyPowerUp("STREAK_RECOVERY", "Streak Recovery Kit", getCatalogCost("STREAK_RECOVERY", 200))}
            />

            {/* Elite Beta Power-up */}
            <div
              className="flex flex-col justify-between rounded-2xl border p-6 transition-all hover:border-amber-500/40"
              style={{ borderColor: userPlan === "ELITE" ? "rgba(245,158,11,0.35)" : C.border, backgroundColor: C.surface }}
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                    <Crown className="h-6 w-6" />
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-400">
                    {userPlan === "ELITE" ? "Free Beta Perk" : "Elite Only"}
                  </span>
                </div>
                <h4 className="text-base font-bold" style={{ color: C.text }}>
                  Elite Aura (3× XP Beta)
                </h4>
                <p className="mt-2 text-xs leading-relaxed" style={{ color: C.muted }}>
                  Early-access 3× XP surge for 24 hours, included exclusively for lifetime Elite members.
                </p>
              </div>

              {userPlan === "ELITE" ? (
                <button
                  type="button"
                  onClick={() => handleBuyPowerUp("ELITE_AURA", "Elite Aura Boost", 0)}
                  disabled={purchaseItemMutation.isPending}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/20 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400/30 transition-all"
                >
                  <Crown className="h-4 w-4" />
                  Claim Beta Power-Up
                </button>
              ) : (
                <Link
                  href="/pricing"
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20 transition-all"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Unlock with Elite
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* THEMES SECTION */}
        <section>
          <div className="mb-6 flex items-center justify-between border-b pb-2" style={{ borderColor: C.border }}>
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5" style={{ color: C.primary }} />
              <h3 className="text-lg font-semibold" style={{ color: C.text, ...fontDisplay }}>Custom Themes</h3>
            </div>
            {userPlan === "ELITE" && (
              <span className="text-xs font-bold text-amber-400">👑 All Themes Unlocked with Elite</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {themes.map((t) => {
              const isOwned = effectiveOwnedThemes.has(t.id);
              const isActive = activeTheme === t.id;
              const price = userPlan === "ELITE" ? 0 : t.price;
              const canAfford = realSparks >= price;

              return (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => handleBuyTheme(t)}
                  disabled={!isOwned && !canAfford}
                  className={`relative flex flex-col items-center rounded-2xl border p-5 transition-all ${
                    isActive ? "scale-105" : ""
                  } ${!isOwned && !canAfford ? "cursor-not-allowed opacity-50" : ""}`}
                  style={{
                    borderColor: isActive ? C.borderHover : C.border,
                    backgroundColor: isActive ? C.surfaceSoft : C.surface,
                  }}
                >
                  <div
                    className="mb-3 h-11 w-11 rounded-full border-2"
                    style={{ backgroundColor: `rgb(${t.color})`, borderColor: C.bg }}
                  />
                  <span className="mb-2 text-sm font-medium" style={{ color: C.text }}>{t.name}</span>

                  {isOwned ? (
                    <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ color: isActive ? C.primary : C.muted, backgroundColor: C.bg }}>
                      {isActive ? "Active" : "Owned"}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 rounded-full bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-400">
                      <Sparkles className="h-3 w-3" /> {price}
                    </span>
                  )}

                  {!isOwned && !canAfford && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-2xl backdrop-blur-[1px]" style={{ backgroundColor: `${C.bg}99` }}>
                      <Lock className="h-5 w-5" style={{ color: C.muted }} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* MILESTONE & ACHIEVEMENTS CALLOUT */}
        <section className="rounded-2xl border p-6" style={{ borderColor: C.border, backgroundColor: C.surface }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold" style={{ color: C.text, ...fontDisplay }}>
                  Streak Milestones &amp; Badges
                </h3>
                <p className="text-xs" style={{ color: C.muted }}>
                  Reach 7, 14, 30, 50, 100, and 365-day streaks to automatically unlock XP bonuses, Sparks rewards, and trophies.
                </p>
              </div>
            </div>
            <Link
              href="/achievements"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 px-4 py-2.5 text-xs font-bold text-white transition-colors"
            >
              <span>View Badges &amp; Trophy Gallery</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>

      <TransactionLedgerModal isOpen={ledgerModalOpen} onClose={() => setLedgerModalOpen(false)} />
    </>
  );
}

function PowerUpShopCard({
  icon,
  accent,
  title,
  cost,
  description,
  sparks,
  pending,
  buttonLabel,
  onBuy,
}: {
  icon: React.ReactNode;
  accent: "blue" | "emerald" | "sky" | "amber" | "purple";
  title: string;
  cost: number;
  description: string;
  sparks: number;
  pending: boolean;
  buttonLabel: string;
  onBuy: () => void;
}) {
  const styles = {
    blue: {
      iconBox: "border-blue-500/30 bg-blue-500/10 text-blue-400",
      btn: "border-blue-500/40 bg-blue-500/20 text-blue-300 hover:bg-blue-500/30",
    },
    emerald: {
      iconBox: "border-[#3ae484]/35 bg-[#3ae484]/12 text-[var(--c-accent-text)]",
      btn: "app-gradient-btn border-[#3ae484]/60 text-[#07140c]",
    },
    sky: {
      iconBox: "border-sky-500/30 bg-sky-500/10 text-sky-400",
      btn: "border-sky-500/40 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30",
    },
    amber: {
      iconBox: "border-amber-500/30 bg-amber-500/10 text-amber-400",
      btn: "border-amber-500/40 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30",
    },
    purple: {
      iconBox: "border-purple-500/30 bg-purple-500/10 text-purple-400",
      btn: "border-purple-500/40 bg-purple-500/20 text-purple-300 hover:bg-purple-500/30",
    },
  }[accent];

  const canBuy = sparks >= cost;

  return (
    <div
      className="flex flex-col justify-between rounded-2xl border p-6 transition-all hover:border-[var(--c-border-hover)]"
      style={{ borderColor: C.border, backgroundColor: C.surface }}
    >
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${styles.iconBox}`}>
            {icon}
          </div>
          <span className="flex items-center gap-1 rounded-full bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-400">
            <Sparkles className="h-3 w-3" /> {cost} Sparks
          </span>
        </div>
        <h4 className="text-base font-bold" style={{ color: C.text }}>
          {title}
        </h4>
        <p className="mt-2 text-xs leading-relaxed" style={{ color: C.muted }}>
          {description}
        </p>
      </div>

      <button
        type="button"
        onClick={onBuy}
        disabled={!canBuy || pending}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition-all ${
          canBuy
            ? styles.btn
            : "cursor-not-allowed border-neutral-700 bg-neutral-800/40 text-neutral-500"
        }`}
      >
        {pending ? "Purchasing..." : buttonLabel}
      </button>
    </div>
  );
}
