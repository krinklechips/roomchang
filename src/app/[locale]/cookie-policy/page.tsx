import { Fragment } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalList, LegalPage } from "@/components/pages/legal-page";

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
    <LegalPage
      translate={t}
      sections={{
        "usage.heading": [t("usage.body")],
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
            ]}
          />,
        ],
        "analytics.heading": [t("analytics.body")],
        "browserStorage.heading": [
          <p key="storage">
            {t("browserStorage.intro")}
            <span className="font-semibold text-[color:var(--text-main)]"> rc-bubble-seen</span>{" "}
            {t("browserStorage.bubbleSeen")}
            <span className="font-semibold text-[color:var(--text-main)]"> rc-chatbot-session</span>{" "}
            {t("browserStorage.chatbotSession")}
          </p>,
        ],
        "managing.heading": [t("managing.body")],
        "contact.heading": [t("contact.body")],
      }}
    />
  );
}
