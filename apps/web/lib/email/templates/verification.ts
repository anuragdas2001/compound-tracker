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

export interface VerificationEmailProps {
  name?: string | null;
  verificationUrl: string;
}

export function getVerificationEmailHtml({
  name,
  verificationUrl,
}: VerificationEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const safeHref = safeUrl(
    verificationUrl,
    `${getPublicAssetBase()}/verify-email`
  );

  const fallbackBox = renderBorderedCard(
    `
      <div style="margin: 0 0 6px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #71717a;">
        Verification Link
      </div>
      <div style="font-family: ${EMAIL_MONO_STACK}; font-size: 12px; line-height: 19px; color: #3f3f46; word-break: break-all;">
        <a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="color: #15803d; text-decoration: underline;">${safeHref}</a>
      </div>
    `,
    { padding: "14px 18px", marginBottom: 6 }
  );

  const contentHtml = `
    ${renderEyebrow("Account Security")}
    ${renderHeading("Confirm your email address")}
    ${renderParagraph(
      `Hi ${safeFirstName}, please verify your email address below to secure your Habitly account and keep your streak data synced across devices.`,
      6
    )}
    ${renderPrimaryButton(safeHref, "Verify Email Address")}
    ${fallbackBox}
    ${renderSecondaryNote(
      "This verification link expires in 24 hours. If you did not create a Habitly account, you can safely ignore this email."
    )}
  `;

  return renderEmailLayout({
    title: "Verify your Habitly email address",
    preheader:
      "Confirm your email address to secure your Habitly account and sync your routines.",
    badgeLabel: "Verification",
    badgeTone: "emerald",
    contentHtml,
    footerNote:
      "Sent because an email confirmation was requested for your Habitly account.",
    settingsUrl: deriveSettingsUrl(verificationUrl),
  });
}
