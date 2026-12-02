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

export interface HabitItem {
  title?: string;
  name?: string;
  category?: string | null;
}

export interface OnboardingCompleteEmailProps {
  name?: string | null;
  habits?: Array<HabitItem | string>;
  dashboardUrl?: string;
  identityTitle?: string | null;
  identityQuote?: string | null;
  dayCutoffHour?: number | null;
  sparksEarned?: number | null;
  xpEarned?: number | null;
}

const IDENTITY_QUOTES: Record<string, string> = {
  "High Performer & Builder":
    "Execute with relentless focus, eliminate distractions, and ship meaningful work.",
  "high performer & builder":
    "Execute with relentless focus, eliminate distractions, and ship meaningful work.",
  "Iron Discipline & Fitness":
    "Build unstoppable daily physical vitality, energy, endurance, and strength.",
  "Lifelong Learner & Thinker":
    "Compound knowledge daily through deliberate reading, reflection, and curiosity.",
  "Mindful & Balanced":
    "I guard my calm, my sleep and my attention.",
};

function formatCutoff(cutoffHour?: number | null): { title: string; desc: string } {
  switch (cutoffHour) {
    case 3:
      return {
        title: "3:00 AM · Night Owl",
        desc: "Your daily progress rolls over at 3:00 AM rather than midnight.",
      };
    case 4:
      return {
        title: "4:00 AM · Late Shift",
        desc: "Your daily progress rolls over at 4:00 AM rather than midnight.",
      };
    case 5:
      return {
        title: "5:00 AM · Dawn Patrol",
        desc: "Your day rolls over at dawn so early check-ins stay protected.",
      };
    case 0:
    default:
      return {
        title: "12:00 AM · Standard Midnight",
        desc: "Your daily progress rolls over at midnight each calendar day.",
      };
  }
}

export function getOnboardingCompleteEmailHtml({
  name,
  habits = [],
  dashboardUrl,
  identityTitle,
  identityQuote,
  dayCutoffHour,
  sparksEarned = 150,
  xpEarned = 50,
}: OnboardingCompleteEmailProps): string {
  const firstName = name?.trim().split(/\s+/)[0] || "Friend";
  const safeFirstName = escapeHtml(firstName);
  const dashboardHref = safeUrl(
    dashboardUrl,
    `${getPublicAssetBase()}/dashboard`
  );
  const cutoffInfo = formatCutoff(dayCutoffHour);

  const safeIdentityTitle = identityTitle
    ? escapeHtml(identityTitle.trim())
    : "";
  const resolvedQuote =
    identityQuote ||
    (identityTitle && IDENTITY_QUOTES[identityTitle]) ||
    (identityTitle && IDENTITY_QUOTES[identityTitle.toLowerCase()]) ||
    "Execute with relentless focus, eliminate distractions, and ship meaningful work.";

  const parsedHabits = Array.isArray(habits)
    ? habits
        .map((h) => {
          if (typeof h === "string") return { title: h, category: "" };
          const title = h?.title || h?.name || "";
          return { title, category: h?.category || "" };
        })
        .filter((h) => h.title.trim().length > 0)
    : [];

  const habitsCard =
    parsedHabits.length > 0
      ? renderBorderedCard(
          `
            <div style="margin: 0 0 10px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #71717a;">
              Starting Habits (${parsedHabits.length})
            </div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              ${parsedHabits
                .map((h, idx) => {
                  const border =
                    idx < parsedHabits.length - 1
                      ? " border-bottom: 1px solid #f4f4f5;"
                      : "";
                  return `
                    <tr>
                      <td style="padding: 8px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 14px; color: #09090b; font-weight: 600;${border}">
                        ${escapeHtml(h.title)}
                      </td>
                      <td align="right" style="padding: 8px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 12px; color: #71717a;${border}">
                        ${h.category ? escapeHtml(h.category) : ""}
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </table>
          `,
          { padding: "16px 20px", marginBottom: 18 }
        )
      : "";

  const identityCard = safeIdentityTitle
    ? renderBorderedCard(
        `
          <div style="margin: 0 0 4px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #15803d;">
            Guiding Identity &middot; ${safeIdentityTitle}
          </div>
          <div style="font-family: ${EMAIL_FONT_STACK}; font-size: 14px; line-height: 22px; color: #27272a; font-style: italic;">
            &ldquo;${escapeHtml(resolvedQuote)}&rdquo;
          </div>
        `,
        { accentLeftColor: "#16a34a", padding: "14px 18px", marginBottom: 18 }
      )
    : "";

  const momentumCard = renderBorderedCard(
    `
      <div style="margin: 0 0 8px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #71717a;">
        Starting System Configuration
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="padding: 6px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; color: #71717a; border-bottom: 1px solid #f4f4f5;">
            Welcome Bonus
          </td>
          <td align="right" style="padding: 6px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; font-weight: 700; color: #15803d; border-bottom: 1px solid #f4f4f5;">
            +${Number(sparksEarned) || 150} Sparks &amp; +${Number(xpEarned) || 50} XP
          </td>
        </tr>
        <tr>
          <td valign="top" style="padding: 8px 0 2px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; color: #71717a;">
            Daily Reset
          </td>
          <td align="right" style="padding: 8px 0 2px 0; font-family: ${EMAIL_FONT_STACK}; font-size: 13px; font-weight: 600; color: #09090b;">
            ${escapeHtml(cutoffInfo.title)}
            <div style="font-size: 12px; font-weight: 400; color: #71717a; margin-top: 2px;">${escapeHtml(cutoffInfo.desc)}</div>
          </td>
        </tr>
      </table>
    `,
    { padding: "16px 20px", marginBottom: 6 }
  );

  const contentHtml = `
    ${renderEyebrow("A Note from the Founder")}
    ${renderHeading(`Welcome to Habitly, ${safeFirstName}`)}
    ${renderParagraph(
      "I&rsquo;m Anurag, the founder of Habitly, and I wanted to thank you personally for setting up your routine."
    )}
    ${renderParagraph(
      "The direction of our lives is shaped by the small actions we repeat each day. Whether you&rsquo;re building sharper focus, consistent training, or leaving old distractions behind, Habitly is designed to support steady momentum without guilt or overwhelm."
    )}
    ${renderParagraph(
      "You don&rsquo;t need perfection on day one. You just need a clear system you can show up for tomorrow and the day after.",
      22
    )}
    ${habitsCard}
    ${identityCard}
    ${momentumCard}
    ${renderSignature()}
    ${renderPrimaryButton(dashboardHref, "Start Your Habitly Journey")}
    ${renderSecondaryNote(
      "P.S. Have a question, suggestion, or feedback? Just reply to this email &mdash; I read every note."
    )}
  `;

  return renderEmailLayout({
    title: `A personal welcome to Habitly, ${firstName}`,
    preheader:
      "A personal note from Anurag, founder of Habitly. Your compounding system is ready.",
    badgeLabel: "System Ready",
    badgeTone: "emerald",
    contentHtml,
    footerNote:
      "You received this email because you completed onboarding on Habitly.",
    settingsUrl: deriveSettingsUrl(dashboardUrl),
  });
}
