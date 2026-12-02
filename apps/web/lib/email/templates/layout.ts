const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value: unknown): string =>
  String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char);

export function getPublicAssetBase(): string {
  return (
    process.env.APP_PUBLIC_URL ||
    (process.env.NEXTAUTH_URL && !process.env.NEXTAUTH_URL.includes("localhost")
      ? process.env.NEXTAUTH_URL
      : "https://compoundio.vercel.app")
  );
}

export function safeUrl(
  value: string | undefined,
  fallback = `${getPublicAssetBase()}/dashboard`
): string {
  if (!value) return escapeHtml(fallback);
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol)
      ? escapeHtml(url.toString())
      : escapeHtml(fallback);
  } catch {
    return escapeHtml(fallback);
  }
}

export type EmailBadgeTone = "emerald" | "amber" | "red" | "neutral";

const BADGE_STYLES: Record<EmailBadgeTone, { color: string; border: string; bg: string }> = {
  emerald: { color: "#15803d", border: "#bbf7d0", bg: "#ffffff" },
  amber: { color: "#b45309", border: "#fde68a", bg: "#ffffff" },
  red: { color: "#b91c1c", border: "#fecaca", bg: "#ffffff" },
  neutral: { color: "#3f3f46", border: "#e4e4e7", bg: "#ffffff" },
};

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const MONO_STACK =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

export interface EmailLayoutOptions {
  title: string;
  preheader: string;
  badgeLabel: string;
  badgeTone?: EmailBadgeTone;
  contentHtml: string;
  footerNote: string;
  settingsUrl?: string;
}

/**
 * Shared pure-white transactional email layout (Stripe/Linear-inspired).
 * Uses seamless #ffffff backgrounds across body, canvas, and content rows
 * so messages integrate cleanly in white mail panes with zero gray wrapper.
 */
export function renderEmailLayout({
  title,
  preheader,
  badgeLabel,
  badgeTone = "emerald",
  contentHtml,
  footerNote,
  settingsUrl = `${getPublicAssetBase()}/settings`,
}: EmailLayoutOptions): string {
  const logoMarkUrl = escapeHtml(`${getPublicAssetBase()}/habitly-mark.png`);
  const safeSettingsHref = safeUrl(settingsUrl, `${getPublicAssetBase()}/settings`);
  const badge = BADGE_STYLES[badgeTone];

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(title)}</title>
  <style>
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      background-color: #ffffff !important;
    }
    table { border-collapse: collapse; }
    img { border: 0; outline: none; text-decoration: none; }
    a { text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; }
      .email-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .email-h1 { font-size: 22px !important; line-height: 29px !important; }
      .email-cta { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }
      .stat-cell { display: block !important; width: 100% !important; box-sizing: border-box !important; margin-bottom: 12px !important; }
      .stat-spacer { display: none !important; width: 0 !important; height: 0 !important; }
    }
  </style>
</head>
<body bgcolor="#ffffff" style="margin: 0; padding: 0; width: 100%; background-color: #ffffff; font-family: ${FONT_STACK}; color: #18181b; -webkit-font-smoothing: antialiased;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; color: transparent; mso-hide: all;">
    ${escapeHtml(preheader)}&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;&#847;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width: 100%; margin: 0; padding: 0; background-color: #ffffff;">
    <tr>
      <td align="center" bgcolor="#ffffff" style="background-color: #ffffff; padding: 0;">
        <table role="presentation" width="580" class="email-container" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width: 100%; max-width: 580px; margin: 0 auto; background-color: #ffffff;">
          <!-- Header -->
          <tr>
            <td class="email-pad" bgcolor="#ffffff" style="background-color: #ffffff; padding: 28px 24px 20px 24px; border-bottom: 1px solid #e4e4e7;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle" align="left">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="28" height="28" align="center" valign="middle" bgcolor="#0c0d11" style="width: 28px; height: 28px; background-color: #0c0d11; border-radius: 7px; text-align: center; vertical-align: middle;">
                          <img src="${logoMarkUrl}" alt="H" width="18" height="18" style="display: block; width: 18px; height: 18px; margin: 0 auto; color: #a8fe43; font-size: 13px; font-weight: 700;" />
                        </td>
                        <td valign="middle" style="padding-left: 10px;">
                          <span style="font-family: ${FONT_STACK}; font-size: 18px; font-weight: 700; letter-spacing: -0.5px; color: #09090b;">habitly</span><span style="font-family: ${MONO_STACK}; font-size: 12px; font-weight: 600; color: #16a34a; margin-left: 2px;">.dev</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td valign="middle" align="right">
                    <span style="display: inline-block; background-color: ${badge.bg}; color: ${badge.color}; border: 1px solid ${badge.border}; font-family: ${FONT_STACK}; font-size: 11px; font-weight: 600; letter-spacing: 0.4px; text-transform: uppercase; padding: 4px 10px; border-radius: 9999px; white-space: nowrap;">
                      ${escapeHtml(badgeLabel)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td class="email-pad" bgcolor="#ffffff" style="background-color: #ffffff; padding: 30px 24px 32px 24px;">
              ${contentHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="email-pad" bgcolor="#ffffff" style="background-color: #ffffff; padding: 22px 24px 36px 24px; border-top: 1px solid #e4e4e7;">
              <p style="margin: 0 0 6px 0; font-family: ${FONT_STACK}; font-size: 12px; font-weight: 600; color: #52525b; line-height: 1.5;">
                Habitly &middot; Daily Micro-Habit Compounding System
              </p>
              <p style="margin: 0 0 8px 0; font-family: ${FONT_STACK}; font-size: 12px; color: #71717a; line-height: 1.6;">
                ${escapeHtml(footerNote)}
              </p>
              <p style="margin: 0; font-family: ${FONT_STACK}; font-size: 12px; color: #a1a1aa; line-height: 1.5;">
                <a href="${safeSettingsHref}" target="_blank" rel="noopener noreferrer" style="color: #52525b; text-decoration: underline;">Manage email preferences</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export function renderEyebrow(text: string, color = "#16a34a"): string {
  return `<div style="margin: 0 0 8px 0; font-family: ${FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: ${color};">${escapeHtml(text)}</div>`;
}

export function renderHeading(htmlText: string): string {
  return `<h1 class="email-h1" style="margin: 0 0 12px 0; font-family: ${FONT_STACK}; font-size: 24px; line-height: 31px; font-weight: 700; letter-spacing: -0.5px; color: #09090b;">${htmlText}</h1>`;
}

export function renderParagraph(htmlText: string, marginBottom = 16): string {
  return `<p style="margin: 0 0 ${marginBottom}px 0; font-family: ${FONT_STACK}; font-size: 15px; line-height: 24px; color: #3f3f46;">${htmlText}</p>`;
}

export function renderPrimaryButton(href: string, label: string): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td align="left" style="padding: 20px 0 16px 0;">
          <a href="${href}" target="_blank" rel="noopener noreferrer" class="email-cta" style="display: inline-block; background-color: #0c0d11; color: #ffffff; font-family: ${FONT_STACK}; font-size: 14px; font-weight: 600; line-height: 20px; padding: 12px 24px; border-radius: 8px; text-decoration: none;">
            ${escapeHtml(label)} &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;
}

export function renderSecondaryNote(htmlText: string): string {
  return `<p style="margin: 14px 0 0 0; font-family: ${FONT_STACK}; font-size: 13px; line-height: 20px; color: #71717a;">${htmlText}</p>`;
}

export function renderSignature(): string {
  return `
    <div style="margin-top: 22px; padding-top: 18px; border-top: 1px solid #f4f4f5;">
      <p style="margin: 0 0 2px 0; font-family: ${FONT_STACK}; font-size: 14px; color: #52525b; line-height: 20px;">Warmly,</p>
      <p style="margin: 0; font-family: ${FONT_STACK}; font-size: 15px; font-weight: 700; color: #09090b; line-height: 22px;">Anurag Das</p>
      <p style="margin: 0; font-family: ${FONT_STACK}; font-size: 13px; color: #71717a; line-height: 18px;">Founder, Habitly</p>
    </div>
  `;
}

export function deriveSettingsUrl(appUrl?: string): string {
  const fallback = `${getPublicAssetBase()}/settings`;
  if (!appUrl) return fallback;
  try {
    const parsed = new URL(appUrl);
    return `${parsed.origin}/settings`;
  } catch {
    return fallback;
  }
}

export function renderBorderedCard(
  innerHtml: string,
  {
    borderColor = "#e4e4e7",
    accentLeftColor,
    padding = "18px 20px",
    marginBottom = 20,
  }: {
    borderColor?: string;
    accentLeftColor?: string;
    padding?: string;
    marginBottom?: number;
  } = {}
): string {
  const leftBorderStyle = accentLeftColor
    ? ` border-left: 3px solid ${accentLeftColor};`
    : "";
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width: 100%; background-color: #ffffff; border: 1px solid ${borderColor};${leftBorderStyle} border-radius: 10px; margin-bottom: ${marginBottom}px;">
      <tr>
        <td style="padding: ${padding};">
          ${innerHtml}
        </td>
      </tr>
    </table>
  `;
}

export const EMAIL_FONT_STACK = FONT_STACK;
export const EMAIL_MONO_STACK = MONO_STACK;
