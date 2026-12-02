import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/pages/legal-page";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Terms of Service | Roomchang Dental Hospital",
  description:
    "Read the terms that apply when using the Roomchang Dental Hospital website, including informational content, intellectual property, and liability limits.",
};

export default async function TermsOfServicePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale: "en", namespace: "termsOfService" });

  return (
    <LegalPage
      translate={t}
      backLinkKey="backLink"
      titleKey="pageTitle"
      sections={{
        "agreement.heading": [t("agreement.body1"), t("agreement.body2")],
        "content.heading": [t("content.body1"), t("content.body2")],
        "appointments.heading": [t("appointments.body")],
        "intellectualProperty.heading": [t("intellectualProperty.body")],
        "liability.heading": [t("liability.body")],
        "governingLaw.heading": [t("governingLaw.body")],
        "contact.heading": [t("contact.body")],
      }}
    />
  );
}
