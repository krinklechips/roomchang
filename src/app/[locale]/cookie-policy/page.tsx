import { Link } from "@/i18n/navigation";
import { CookieSettingsButton } from "@/components/site/consent-banner";
import { SiteShell } from "@/components/site/site-shell";
import { ArrowLeft } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Cookie Policy | Roomchang Dental Hospital",
  description:
    "Review the cookies, anonymous analytics, and browser storage used by the Roomchang Dental Hospital website, including referral and preview cookies.",
};

export default async function CookiePolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale: "en", namespace: "cookiePolicy" });

  return (
    <SiteShell>
      {/* Header */}
      <div className="border-b border-[color:var(--border-strong)] bg-[color:var(--surface)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-20 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--brand)] transition hover:text-[color:var(--brand-deep)]"
          >
            <ArrowLeft size={13} strokeWidth={2.5} aria-hidden="true" /> {t("backToHome")}
          </Link>
          <h1 className="mt-4 font-display text-5xl leading-none text-[color:var(--text-main)] sm:text-6xl">
            {t("title")}
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-20 lg:px-8">
        <div className="space-y-8 text-base leading-8 text-[color:var(--text-soft)]">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--brand)]">
            Last updated: December 2026
          </p>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              {t("usage.heading")}
            </h2>
            <p>
              This policy explains the cookies and browser storage used on this website. You can use the website and send appointment requests and enquiries with optional analytics and advertising turned off.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              {t("essential.heading")}
            </h2>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <span className="font-semibold text-[color:var(--text-main)]">rc_ref:</span>{" "}
                {t("essential.rcRef")}
              </li>
              <li>
                <span className="font-semibold text-[color:var(--text-main)]">rc_preview_session:</span>{" "}
                {t("essential.rcPreviewSession")}
              </li>
              <li>
                <span className="font-semibold text-[color:var(--text-main)]">rc_consent</span>{" "}
                remembers your choices in this browser for up to one year.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              {t("analytics.heading")}
            </h2>
            <p>
              If you allow analytics, Vercel Web Analytics and Speed Insights measure page visits and site performance. We configure these tools to exclude URL query strings and fragments from page reports.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              Advertising Measurement
            </h2>
            <p>
              If you allow advertising measurement on the live website, Google Ads may set cookies to measure advertising. We disable ad personalization and keep appointment and enquiry form details out of advertising measurement. Sandbox does not connect to the live Google Ads account.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              {t("browserStorage.heading")}
            </h2>
            <p>
              {t("browserStorage.intro")}
              <span className="font-semibold text-[color:var(--text-main)]"> rc-bubble-seen</span>{" "}
              {t("browserStorage.bubbleSeen")}
              <span className="font-semibold text-[color:var(--text-main)]"> rc-chatbot-session</span>{" "}
              {t("browserStorage.chatbotSession")}
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              {t("managing.heading")}
            </h2>
            <p>
              Open Cookie Settings here or in the footer to change your choices. Your browser settings can also clear previously stored cookies.
            </p>
            <CookieSettingsButton className="font-semibold text-[color:var(--brand-deep)] underline underline-offset-2" />
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
              {t("contact.heading")}
            </h2>
            <p>
              {t("contact.body")}
            </p>
          </section>
        </div>
      </div>
    </SiteShell>
  );
}