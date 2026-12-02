import {
  EMAIL_FONT_STACK,
  deriveSettingsUrl,
  escapeHtml,
  getPublicAssetBase,
  renderEmailLayout,
  renderEyebrow,
  renderHeading,
  renderParagraph,
  renderPrimaryButton,
  safeUrl,
} from "./layout";

export interface WeeklyDigestStats {
  completedCount: number;
  completionRate: number;
  totalXp: number;
  currentLevel: number;
  longestStreak: number;
}

export interface WeeklyDigestEmailProps {
  name?: string | null;
  stats: WeeklyDigestStats;
  appUrl?: string;
}

function renderStatCell(
  label: string,
  valueHtml: string,
  subtext: string,
  valueColor = "#09090b"
): string {
  return `
    <td width="48%" valign="top" class="stat-cell" bgcolor="#ffffff" style="width: 48%; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 10px; padding: 16px 18px;">
      <div style="font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: #71717a;">
        ${escapeHtml(label)}
      </div>
      <div style="margin-top: 6px; font-family: ${EMAIL_FONT_STACK}; font-size: 26px; line-height: 30px; font-weight: 800; letter-spacing: -0.6px; color: ${valueColor};">
        ${valueHtml}
      </div>
      <div style="margin-top: 4px; font-family: ${EMAIL_FONT_STACK}; font-size: 12px; color: #52525b;">
        ${escapeHtml(subtext)}
      </div>
    </td>
  `;
}

export function getWeeklyDigestEmailHtml({
  name,
  stats,
  appUrl,
}: WeeklyDigestEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const safeAppHref = safeUrl(appUrl, `${getPublicAssetBase()}/analytics`);

  const statsGrid = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 8px;">
      <tr>
        ${renderStatCell(
          "Check-ins",
          `${Number(stats.completedCount) || 0}`,
          "Completed this week",
          "#15803d"
        )}
        <td width="4%" class="stat-spacer" style="width: 4%;"></td>
        ${renderStatCell(
          "Consistency",
          `${Number(stats.completionRate) || 0}%`,
          "7-day completion rate",
          "#09090b"
        )}
      </tr>
      <tr>
        <td height="12" colspan="3" style="height: 12px; line-height: 12px; font-size: 0;">&nbsp;</td>
      </tr>
      <tr>
        ${renderStatCell(
          "Player Level",
          `Lv. ${Number(stats.currentLevel) || 1}`,
          `${Number(stats.totalXp) || 0} Total XP`,
          "#09090b"
        )}
        <td width="4%" class="stat-spacer" style="width: 4%;"></td>
        ${renderStatCell(
          "Best Streak",
          `${Number(stats.longestStreak) || 0}d`,
          "Consecutive active days",
          "#b45309"
        )}
      </tr>
    </table>
  `;

  const contentHtml = `
    ${renderEyebrow("Weekly Compounding Report")}
    ${renderHeading(`Your week in review, ${safeFirstName}`)}
    ${renderParagraph(
      "Here is your 7-day summary across all active habits. Steady daily check-ins continue to compound your long-term momentum.",
      22
    )}
    ${statsGrid}
    ${renderPrimaryButton(safeAppHref, "View Full Analytics")}
  `;

  return renderEmailLayout({
    title: "Your Habitly Weekly Compounding Digest",
    preheader: `${stats.completedCount} check-ins completed this week (${stats.completionRate}% consistency).`,
    badgeLabel: "Weekly Digest",
    badgeTone: "neutral",
    contentHtml,
    footerNote:
      "You can adjust weekly digest delivery preferences anytime in Account Settings.",
    settingsUrl: deriveSettingsUrl(appUrl),
  });
}
