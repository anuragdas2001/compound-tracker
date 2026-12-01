# Habitly (Compound Tracker) — Product Status, Functional Audit & Future Roadmap

> **Document Scope**: Snapshot of the repository state as of **December 1, 2026**, audited directly from the codebase (`apps/web`, `apps/api`, `packages/*`).

---

## 1. Architecture & Stack Overview

| Layer | Technology & Implementation | Location |
| --- | --- | --- |
| **Web App** | Next.js 15 (`15.5.28`, App Router), React 18, Tailwind CSS v4, Framer Motion, TanStack React Query, Recoil | [`apps/web`](./apps/web) |
| **Design System** | Habitly theme (`#0c0d11` obsidian dark + mint light mode, `Outfit` / `Instrument Sans` / `JetBrains Mono`, lime-emerald flame ramp) | [`apps/web/app/globals.css`](./apps/web/app/globals.css), [`apps/web/app/habitly.css`](./apps/web/app/habitly.css) |
| **Backend API** | NestJS modular REST API (`auth`, `habits`, `gamification`, `users`, `prisma`) with session guard + rate limiting | [`apps/api/src`](./apps/api/src) |
| **Database** | MongoDB via Prisma ORM (`17` models including habits, logs, notes, gamification, power-ups, ledger, payments, social) | [`packages/db/prisma/schema.prisma`](./packages/db/prisma/schema.prisma) |
| **Authentication** | NextAuth v4 (`Credentials`, `Google`, `GitHub`) + Prisma Adapter + JWT session minting DB `apiToken` for NestJS | [`apps/web/lib/auth.ts`](./apps/web/lib/auth.ts) |
| **Payments** | Razorpay order creation, HMAC verification, webhook processor + dev mock fallback | [`apps/web/lib/razorpay.ts`](./apps/web/lib/razorpay.ts) |
| **Transactional Email & Crons** | Resend email dispatcher (`7` HTML templates) + Vercel Cron endpoints + dev console fallback | [`apps/web/lib/email/resend.ts`](./apps/web/lib/email/resend.ts), [`vercel.json`](./vercel.json) |
| **Shared Monorepo Packages** | `@repo/api` (DTOs), `@repo/db`, `@repo/query`, `@repo/services`, `@repo/store`, `@repo/types`, `@repo/ui` | [`packages/`](./packages) |

---

## 2. What We Have (Implemented & Working Functionality)

### A. Public Surface & Authentication
- **Landing Page (`/`)**: Full Habitly marketing showcase featuring an interactive `TodayCard` (`126` → `127` streak preview), weekly streak node visual, smart reminders preview, 12-week heatmap visual, bar analytics visual, 3-step onboarding walkthrough, and CTA sections ([`apps/web/app/page.tsx`](./apps/web/app/page.tsx)).
- **Unified Auth Flow (`/login`, `/signup`)**:
  - Redesigned to match the landing page aesthetic with clickable Habitly brand logo (no extra navbar), compact split layout fitting `100%` desktop viewports without vertical scrolling, interactive habit preview card, password strength meter, and dark-safe floating inputs ([`auth-layout.tsx`](./apps/web/app/(auth)/auth-layout.tsx), [`auth-fields.tsx`](./packages/ui/src/components/auth/auth-fields.tsx)).
  - Email/password registration (`/api/auth/register`), credentials login, Google OAuth, and GitHub OAuth, plus server/client redirects to `/onboarding` or `/dashboard`.
- **Email Verification Endpoints**: `/api/auth/verify-email` generates a 24-hour `VerificationToken` and dispatches a verification email (with an optional dev `instant` bypass), and `/api/auth/verify` validates the token and sets `emailVerified`.

### B. Multi-Step Onboarding (`/onboarding`)
- 4-step guided flow (`Identity` → `Habits` → `Rhythm` → `Review`) with `localStorage` draft saving (`habitly_onboarding_draft`), `dayCutoffHour` selection (`0–23`, e.g., Night Owl `3 AM`/`4 AM` logical day boundaries), up to 3 starter habits with custom colors, kickoff bonuses (`+150` Sparks, `+50` XP), in-app welcome notification, and onboarding-complete email ([`/api/onboarding/complete`](./apps/web/app/api/onboarding/complete/route.ts)).
- Abandoned onboarding email endpoint ([`/api/onboarding/abandoned`](./apps/web/app/api/onboarding/abandoned/route.ts)) + cron task integration.

### C. Core Habit Tracking (`/dashboard`, `/habits`)
- **Habit CRUD & Archiving**: Create, edit, archive/restore, and permanently delete habits ([`habits.service.ts`](./apps/api/src/habits/habits.service.ts), [`habits-client.tsx`](./apps/web/app/habits/habits-client.tsx)). Supports `/habits?new=true` quick creation modal trigger.
- **Flexible Scheduling & Goals**:
  - Schedule modes: `daily`, custom weekdays (`days`), and weekly quota (`flex`, `perWeek`).
  - Goal modes: binary completion (`done`) or quantitative targets (`count` with `target`, `unit`, `+`/`-` steppers).
  - Behavioral extras: `why` intention statement, `mini` (2-minute fallback that keeps streaks alive on hard days), custom Lucide icons, categories, and color accents.
- **Plan Enforcement**: `STARTER` users are capped at `3` active habits and `daily` mode; `PRO` and `ELITE` unlock unlimited habits and `days`/`flex` custom schedules ([`habits.service.ts`](./apps/api/src/habits/habits.service.ts)).
- **Today Command Center & Weekly Momentum Matrix**:
  - `TodayView`: Segmented progress bar, interactive checklist, 2-Min fallback action, 7-day `Daily streaks` badges, `Daily Reflection` journal note persisted via `/api/habits/notes` & NestJS `/habits/notes` (`DailyNote`), and daily tip card.
  - `InsightsView`: Year/Month/Week navigator, interactive 7-day habit matrix with past-day completion lock and unscheduled-day validation, weekly bar completion chart, and top habits leaderboard.
  - `ArchivedView` & `SettingsView`: Restore/delete archived habits, toggle email reminders/digests, and export full habit history as **CSV** or **JSON**.

### D. Gamification, Store & Progression Economy
- **XP, Levels & Sparks Ledger**: `+10` base XP (scaled by active boost multiplier) and `+5` Sparks per completion (revoked when unchecked), dynamic player leveling (`calculateLevel`), automatic streak milestone rewards (`7`, `14`, `30`, `50`, `100`, `365` days), and paginated `GamificationLedger` modal ([`gamification.service.ts`](./apps/api/src/gamification/gamification.service.ts), [`transaction-ledger-modal.tsx`](./apps/web/components/transaction-ledger-modal.tsx)).
- **Power-Up & Theme Store (`StoreView`)**:
  - Power-ups: `STREAK_SHIELD` (`100` Sparks), `STREAK_FREEZE` (`75`), `XP_BOOST` (`1.5×` for 48h, `90`), `DOUBLE_XP` (`2×` for 24h, `150`), `STREAK_RECOVERY` (repairs streaks up to 14 days back, `200`), and `ELITE_AURA` (`3×` for 24h, free Beta claim for `ELITE`).
  - Accent Themes: `green` (default), `blue`, `purple`, `rose`, `gold` (purchasable with Sparks, or all unlocked on `ELITE`).
- **Streak Defense Center (`PlayerStatusBar`)**: Modal to apply Streak Shields to missed days, trigger 24h Streak Freeze, recover broken streaks, or run `auto-protect`, plus real-time notification dropdown with mark-read actions.
- **Achievements (`/achievements`)**: `11` database-persisted system badges (`FIRST_HABIT` to `STREAK_100` & `PERFECT_MONTH`) with progress meters and native Share / clipboard sharing.
- **Challenges & Community Quests (`/challenges`)**: `5` live challenges (`SPRINT_7`, `PERFECT_WEEK_CHALLENGE`, `CONSISTENCY_30`, `CENTURION_100`, and global collective `COMMUNITY_COLLECTIVE`) awarding Sparks, XP, and power-ups (`STREAK_SHIELD`, `DOUBLE_XP`, `XP_BOOST`).

### E. Analytics, Social & Account Management
- **Analytics (`/analytics`)**: Consistency heatmap (`4` weeks / `28` days for Starter; `20` weeks / `140` days for Pro/Elite), weekly trend charts, weekday performance breakdown, habit-pair conditional lift correlations, and `/api/ai/insights` (gated to `PRO`/`ELITE`, computing conditional habit lift + friction days, optionally enhanced with OpenAI `gpt-4o-mini` when `OPENAI_API_KEY` is configured).
- **Leaderboards & Social Graph (`/leaderboard`, `/profile`, `/u/[username]`)**: Global, Weekly, Monthly, and Friends rankings; friend requests (`FRIEND`) and one-way follows (`FOLLOW`); privacy control (`isPublicProfile`) gating `/u/[username]`; profile editing (`EditProfileModal`) for name, avatar URL, and password changes.
- **Settings (`/settings`)**: Dark/Light mode toggle, store accent themes, IANA timezone picker, Night Owl `dayCutoffHour` selector, `streakStyle` (`flame`, `numeric`, `minimal`), customizable `dashboardPrefs` widget toggles, email notification preferences, email verification trigger, and permanent account deletion.
- **Pricing & Checkout (`/pricing`)**: Starter (`₹0`), Pro (`₹599/mo` or `₹4,999/yr`), and Elite Lifetime (`₹14,999`) checkout via Razorpay, upgrading user plans and crediting `+500` / `+2,000` bonus Sparks + receipt email.

### F. Observed Verification Health
- **API Unit Tests (`pnpm --filter api test`)**: `12/12` test suites and `41/41` unit tests pass (`53.81%` line coverage across `apps/api/src`; Prisma mocked).
- **Web Type-Check (`pnpm --filter web check-types`)**: `tsc --noEmit` passes with `0` errors.

---

## 3. What We Don't Have Yet (Gaps, Stubs & Caveats)

### A. Missing Pages & Dead Links
- **Unimplemented Auth/Legal Routes**:
  - `/forgot-password` linked from [`login-form.tsx`](./packages/ui/src/components/auth/login-form.tsx) has no page or password-reset token email flow (returns `404`).
  - `/terms` and `/privacy` linked from [`signup-form.tsx`](./packages/ui/src/components/auth/signup-form.tsx) do not exist (return `404`).
  - Landing page footer links (`Privacy`, `Terms`, `Support`, `Contact` in [`apps/web/app/page.tsx`](./apps/web/app/page.tsx)) use placeholder `href="#"`.

### B. Placeholder / Informational Features
- **Google Calendar Sync Is UI Copy Only**: In [`settings/page.tsx`](./apps/web/app/settings/page.tsx), the **Integrations & Sync** tab displays `"Google Calendar Sync — Active via Sync API"`, but there is no Google Calendar OAuth scope, `/api/integrations/*` handler, or calendar event sync engine.
- **Starter Template Scaffold Left in `apps/api`**: [`links.service.ts`](./apps/api/src/links/links.service.ts) is the leftover Turborepo example module returning `TODO:` strings on `create`, `findOne`, `update`, and `remove`.
- **Legacy `"Compound"` Branding Remnants**: Internal fallback emails (`explorer@compound.app`), `u/[username]` share copy, `COMMUNITY_COLLECTIVE` description (`"Compound builders"`), and the AI coach system prompt still reference `"Compound"` instead of `"Habitly"`.

### C. Incomplete Production & Security Wiring
- **Signup Does Not Auto-Send Verification Email**: `/api/auth/register` creates a `VerificationToken` in MongoDB, but does not invoke `sendWelcomeEmail` or `sendVerificationEmail`—users must manually click **Verify Email** in Profile/Settings afterward.
- **Security Hardening Needed on Select Next.js Routes**:
  - [`/api/email/test`](./apps/web/app/api/email/test/route.ts) has no session/admin guard and allows dispatching test emails if reachable in production.
  - [`/api/habits/notes`](./apps/web/app/api/habits/notes/route.ts) accepts `userId` from query/request body rather than strictly binding to the authenticated `session.user.id`.
  - [`/api/payments/webhook`](./apps/web/app/api/payments/webhook/route.ts) skips signature enforcement if `RAZORPAY_WEBHOOK_SECRET` is unset, and Dev Mock payments (`order_mock_*`) auto-verify when `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are absent.
  - No rate limiting exists on Next.js API routes (unlike NestJS `RateLimitGuard`), and `.env.example` does not document `OPENAI_API_KEY` or `CRON_SECRET`.
- **Billing Lifecycle Gap**: Pricing FAQ mentions downgrading in Settings, and `create-order` blocks repurchasing `PRO`, but there is no self-service subscription cancellation, downgrade endpoint, or invoice history UI for Razorpay payments.
- **Reminder & Mobile Delivery Channels**: Notifications currently live in-app (`Notification` table) and via daily/weekly Resend emails (`vercel.json` runs crons in UTC only, not per-user local timezones). There is no Web Push / Service Worker, PWA offline queue, or native mobile client.
- **Monorepo Tooling & Test Coverage Gaps**:
  - Standalone `pnpm --filter @repo/ui check-types` fails with 5 pre-existing `TS2209` `rootDir` errors in `packages/ui/tsconfig.json` (though `apps/web` type-checks imported UI modules cleanly).
  - `pnpm --filter web lint` (`--max-warnings 0`) fails on pre-existing `@typescript-eslint/no-explicit-any` warnings and `turbo/no-undeclared-env-vars`.
  - Zero frontend unit, React Testing Library, or Playwright E2E tests currently exist in `apps/web`.

---

## 4. Future Scope & High-Impact Feature Suggestions

### Phase 1 — Production Readiness & Polishing (Immediate Priority)
1. **Complete Auth & Legal Routes**:
   - Build `/forgot-password` + `/reset-password` (reusing `VerificationToken` and a new Resend reset template) so credential users can recover accounts.
   - Publish real `/terms`, `/privacy`, and `/support` pages and link them from Landing, Login, and Signup.
2. **Harden API Routes & Verification Flow**:
   - Require authentication and environment guards (`NODE_ENV !== 'production'` or admin role) on `/api/email/test`.
   - Enforce `session.user.id` strictly in `/api/habits/notes`, fail closed when `RAZORPAY_WEBHOOK_SECRET` is missing in production, and auto-trigger `sendWelcomeEmail` inside `/api/auth/register`.
   - Clean up unused `apps/api/src/links` scaffold and replace remaining `"Compound"` copy with `"Habitly"`.
3. **Billing Portal & Subscription Management**:
   - Add a **Billing & Invoices** panel in `/settings` showing `Payment` history, current plan renewal status, and plan cancellation/downgrade handling.
4. **Tooling & E2E Confidence**:
   - Fix `packages/ui/tsconfig.json` `rootDir` config, incrementally replace `any` types across `apps/web`, and add Playwright E2E smoke tests covering signup → onboarding → habit check-in → store purchase.

### Phase 2 — Retention & Core Experience Upgrades
5. **Timezone-Aware Push & Smart Reminders**:
   - Replace the static landing `"Smart reminders"` promise with real **Web Push (`VAPID` + Service Worker)** and per-habit reminder times (`reminderTime` field + hourly cron matching `UserSettings.timezone`).
   - Turn the web app into an installable **PWA** with offline optimistic check-in queueing so users can log habits cleanly without internet.
6. **Richer Habit Flexibility (Vacation, Pause & Notes History)**:
   - Add **Habit Vacation / Pause Mode** (distinct from `STREAK_FREEZE`, allowing planned breaks on individual habits without breaking history).
   - Add a searchable **Reflection Journal Archive** (`/journal`) surfacing past `DailyNote` entries alongside each day's completion score instead of only showing today's note.
   - Allow **Habit Reordering / Morning–Afternoon–Evening Routine Grouping** (Time-of-day blocks) in `TodayView` and Dashboard.

### Phase 3 — Social Accountability, AI & Ecosystem
7. **Accountability Partners & Shared Habit Pacts**:
   - Evolve the existing `Friendship` graph (`FRIEND`/`FOLLOW`) into **Shared Habit Pacts / Duos** where two friends commit to the same routine or a private 7-day group sprint with shared streak visibility and nudges.
   - Add an **Activity / Cheer Feed** allowing friends to react (`Flame` / `Cheer`) to milestone unlocks.
8. **True Integrations (Replace Settings Placeholder)**:
   - Implement real **Google Calendar Sync** (blocking time slots for scheduled habits using OAuth calendar scope) and **Apple Health / Google Fit / GitHub Contribution Auto-Check-ins** (e.g., auto-completing `"Write code"` on GitHub commits via webhook).
9. **Interactive AI Habit Coach & Weekly Reviews**:
   - Upgrade `/api/ai/insights` from a one-shot card into an **Interactive Habit Review Assistant** that analyzes missed-day patterns, suggests schedule tweaks (`days` vs `flex`, adjusting `dayCutoffHour`, tuning unrealistic `target` counts), and auto-generates personalized `mini` 2-minute fallbacks.
10. **Native Companion & Home-Screen Widgets**:
    - Package mobile/desktop companions (`Expo` / `Capacitor` or `Tauri`) reusing `@repo/query` and `@repo/types` so iOS/Android home-screen widgets can display live streaks and 1-tap check-ins.
