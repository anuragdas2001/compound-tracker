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
  renderSecondaryNote,
  renderSignature,
  safeUrl,
} from "./layout";

export { escapeHtml } from "./layout";

export interface OnboardingAbandonedEmailProps {
  name?: string | null;
  resumeUrl?: string;
}

const UNLOCK_ITEMS = [
  {
    title: "Daily Habit Dashboard",
    desc: "Your selected habits pre-configured and ready for single-tap check-ins.",
  },
  {
    title: "Streak Shields & Night Owl Cutoff",
    desc: "Protect late evenings and busy travel days so one interruption never resets progress.",
  },
  {
    title: "Visual Progress & Heatmaps",
    desc: "Follow your weekly consistency and compounding score in real time.",
  },
];

export function getOnboardingAbandonedEmailHtml({
  name,
  resumeUrl,
}: OnboardingAbandonedEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const resumeHref = safeUrl(
    resumeUrl,
    `${getPublicAssetBase()}/onboarding`
  );

  const checklistCard = renderBorderedCard(
    `
      <div style="margin: 0 0 8px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #71717a;">
        Ready When You Resume
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${UNLOCK_ITEMS.map((item, idx) => {
          const border =
            idx < UNLOCK_ITEMS.length - 1
              ? " border-bottom: 1px solid #f4f4f5;"
              : "";
          return `
            <tr>
              <td style="padding: 10px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #52525b;${border}">
                <strong style="color: #09090b; font-weight: 600;">${escapeHtml(item.title)}:</strong> ${escapeHtml(item.desc)}
              </td>
            </tr>
          `;
        }).join("")}
      </table>
    `,
    { accentLeftColor: "#d97706", padding: "16px 20px", marginBottom: 6 }
  );

  const contentHtml = `
    ${renderEyebrow("Resume Setup", "#b45309")}
    ${renderHeading(`Your routine is saved and waiting, ${safeFirstName}`)}
    ${renderParagraph(
      "You started setting up your personal compounding system on Habitly, then paused right before locking in Day 1."
    )}
    ${renderParagraph(
      "Your chosen habits and preferences are preserved. You&rsquo;re roughly 45 seconds away from launching your daily dashboard.",
      20
    )}
    ${checklistCard}
    ${renderSignature()}
    ${renderPrimaryButton(resumeHref, "Resume Setup")}
    ${renderSecondaryNote(
      "P.S. Run into any friction during setup? Hit reply &mdash; I read every message."
    )}
  `;

  return renderEmailLayout({
    title: `Don't leave your new streak behind, ${firstName}`,
    preheader:
      "You're 45 seconds away from launching your Day 1 streak on Habitly.",
    badgeLabel: "Setup Paused",
    badgeTone: "amber",
    contentHtml,
    footerNote:
      "You received this reminder because you started onboarding on Habitly.",
    settingsUrl: deriveSettingsUrl(resumeUrl),
  });
}
