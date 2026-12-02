import {
  EMAIL_FONT_STACK,
  deriveSettingsUrl,
  escapeHtml,
  getPublicAssetBase,
  renderBorderedCard,
  renderEmailLayout,
  renderEyebrow,
  renderHeading,
  renderParagraph,
  renderPrimaryButton,
  safeUrl,
} from "./layout";

export interface StreakWarningEmailProps {
  name?: string | null;
  habitTitle: string;
  currentStreak: number;
  appUrl?: string;
}

export function getStreakWarningEmailHtml({
  name,
  habitTitle,
  currentStreak,
  appUrl,
}: StreakWarningEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const safeHabitTitle = escapeHtml(habitTitle);
  const streakCount = Number.isFinite(currentStreak) ? currentStreak : 0;
  const safeAppHref = safeUrl(appUrl, `${getPublicAssetBase()}/dashboard`);

  const streakHeroCard = renderBorderedCard(
    `
      <div style="margin: 0 0 6px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #b91c1c;">
        Active Streak at Risk
      </div>
      <div style="font-family: ${EMAIL_FONT_STACK}; font-size: 36px; line-height: 40px; font-weight: 800; letter-spacing: -1px; color: #09090b;">
        ${streakCount} <span style="font-size: 16px; font-weight: 700; color: #71717a; letter-spacing: 0.4px; text-transform: uppercase;">days</span>
      </div>
      <div style="margin-top: 6px; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; color: #52525b;">
        Habit: <strong style="color: #09090b;">${safeHabitTitle}</strong>
      </div>
    `,
    {
      borderColor: "#fecaca",
      accentLeftColor: "#dc2626",
      padding: "20px 22px",
      marginBottom: 6,
    }
  );

  const shieldTipCard = renderBorderedCard(
    `
      <div style="font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #3f3f46;">
        <strong style="color: #15803d;">Streak Protection:</strong> Can&rsquo;t complete this check-in today? Open the Vault Shop in Habitly to activate a <strong style="color: #09090b;">Streak Freeze Shield</strong> before rollover.
      </div>
    `,
    { padding: "14px 18px", marginBottom: 4 }
  );

  const contentHtml = `
    ${renderEyebrow("Daily Check-in Reminder", "#b91c1c")}
    ${renderHeading(`Protect your ${streakCount}-day streak, ${safeFirstName}`)}
    ${renderParagraph(
      `You haven&rsquo;t logged <strong style="color: #09090b;">&ldquo;${safeHabitTitle}&rdquo;</strong> yet today. Check in before your daily cutoff window closes to keep your streak intact.`,
      20
    )}
    ${streakHeroCard}
    ${renderPrimaryButton(safeAppHref, "Check In Now")}
    ${shieldTipCard}
  `;

  return renderEmailLayout({
    title: `Streak at Risk: ${habitTitle} (${streakCount}-day streak)`,
    preheader: `Check in on "${habitTitle}" before cutoff to protect your ${streakCount}-day streak.`,
    badgeLabel: "Streak at Risk",
    badgeTone: "red",
    contentHtml,
    footerNote:
      "You received this alert because streak reminder emails are enabled in your settings.",
    settingsUrl: deriveSettingsUrl(appUrl),
  });
}
