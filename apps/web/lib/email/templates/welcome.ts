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
  renderSignature,
  safeUrl,
} from "./layout";

export { escapeHtml } from "./layout";

export interface WelcomeEmailProps {
  name?: string | null;
  verificationUrl?: string;
}

const COMPOUNDING_RULES = [
  {
    num: "01",
    title: "Never break the chain twice",
    desc: "Miss a day? Life happens. Simply recommit the very next day so one miss never becomes a pattern.",
  },
  {
    num: "02",
    title: "Make it too small to fail",
    desc: "Start with two-minute versions of your habits and let daily repetition do the heavy lifting.",
  },
  {
    num: "03",
    title: "Protect your momentum",
    desc: "Use flexible day cutoffs and Streak Freezes so late evenings or busy travel never derail progress.",
  },
];

export function getWelcomeEmailHtml({
  name,
  verificationUrl,
}: WelcomeEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const ctaHref = safeUrl(
    verificationUrl,
    `${getPublicAssetBase()}/dashboard`
  );

  const rulesHtml = COMPOUNDING_RULES.map((rule, idx) => {
    const borderBottom =
      idx < COMPOUNDING_RULES.length - 1
        ? " border-bottom: 1px solid #f4f4f5;"
        : "";
    return `
      <tr>
        <td valign="top" width="32" style="width: 32px; padding: 12px 0;${borderBottom}">
          <span style="font-family: ${EMAIL_MONO_STACK}; font-size: 12px; font-weight: 700; color: #16a34a;">${rule.num}</span>
        </td>
        <td valign="top" style="padding: 12px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; line-height: 20px; color: #52525b;${borderBottom}">
          <strong style="color: #09090b; font-weight: 600;">${escapeHtml(rule.title)}:</strong> ${escapeHtml(rule.desc)}
        </td>
      </tr>
    `;
  }).join("");

  const rulesCard = renderBorderedCard(
    `
      <div style="margin: 0 0 4px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #71717a;">
        Three Rules of Daily Compounding
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${rulesHtml}
      </table>
    `,
    { padding: "16px 20px", marginBottom: 6 }
  );

  const contentHtml = `
    ${renderEyebrow("Day One")}
    ${renderHeading(`Welcome to Habitly, ${safeFirstName}`)}
    ${renderParagraph(
      "You just took the first step toward steady daily compounding. Meaningful results aren&rsquo;t built overnight &mdash; they compound 1% every day you show up."
    )}
    ${renderParagraph(
      "Whether you&rsquo;re building deep focus, sharpening your fitness routine, or leaving behind distractions that hold you back, Habitly keeps your system clear without guilt or noise.",
      20
    )}
    ${rulesCard}
    ${renderSignature()}
    ${renderPrimaryButton(ctaHref, "Verify Email & Open Dashboard")}
    ${renderSecondaryNote(
      "P.S. Have a question, feedback, or an idea for Habitly? Hit reply anytime &mdash; I read every note."
    )}
  `;

  return renderEmailLayout({
    title: `Welcome to Habitly, ${firstName}`,
    preheader: "Welcome to Habitly. Your compounding journey starts today.",
    badgeLabel: "Welcome",
    badgeTone: "emerald",
    contentHtml,
    footerNote: "You received this email because you created a Habitly account.",
    settingsUrl: deriveSettingsUrl(verificationUrl),
  });
}
