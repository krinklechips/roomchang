import { Fragment } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CookieSettingsButton } from "@/components/site/consent-banner";
import { LegalList, LegalPage } from "@/components/pages/legal-page";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "en", namespace: "cookiePolicy" });
  return { title: t("meta.title"), description: t("meta.description") };
}

export default async function CookiePolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale: "en", namespace: "cookiePolicy" });

  return (
    <LegalPage
      translate={(key) => t(key === "lastUpdated" ? "consentUpdated" : key)}
      sections={{
        "usage.heading": [t("consentUsage")],
        "essential.heading": [
          <LegalList
            key="cookies"
            items={[
              <Fragment key="rc_ref">
                <span className="font-semibold text-[color:var(--text-main)]">rc_ref:</span>{" "}
                {t("essential.rcRef")}
              </Fragment>,
              <Fragment key="rc_preview_session">
                <span className="font-semibold text-[color:var(--text-main)]">rc_preview_session:</span>{" "}
                {t("essential.rcPreviewSession")}
              </Fragment>,
              <Fragment key="rc_consent">
                <span className="font-semibold text-[color:var(--text-main)]">rc_consent</span>{" "}
                {t("consentCookie")}
              </Fragment>,
            ]}
          />,
        ],
        "analytics.heading": [t("consentAnalytics")],
        advertisingHeading: [t("consentAdvertising")],
        "browserStorage.heading": [
          <p key="storage">
            {t("browserStorage.intro")}
            <span className="font-semibold text-[color:var(--text-main)]"> rc-bubble-seen</span>{" "}
            {t("browserStorage.bubbleSeen")}
            <span className="font-semibold text-[color:var(--text-main)]"> rc-chatbot-session</span>{" "}
            {t("browserStorage.chatbotSession")}
          </p>,
        ],
        "managing.heading": [
          t("consentManaging"),
          <CookieSettingsButton key="settings" className="font-semibold text-[color:var(--brand-deep)] underline underline-offset-2" />,
        ],
        "contact.heading": [t("contact.body")],
      }}
    />
  );
}
