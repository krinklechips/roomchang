import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/pages/legal-page";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "en", namespace: "disclaimer" });
  return { title: t("meta.title"), description: t("meta.description") };
}

export default async function DisclaimerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale: "en", namespace: "disclaimer" });

  return (
    <LegalPage
      translate={t}
      backLinkKey="backLink"
      sections={{
        "generalInfo.heading": [t("generalInfo.body")],
        "consultation.heading": [t("consultation.body")],
        "treatmentResults.heading": [t("treatmentResults.body1"), t("treatmentResults.body2")],
        "websiteAccuracy.heading": [t("websiteAccuracy.body")],
        "contact.heading": [t("contact.body", {
          address: "No. 4, Street 184, Phnom Penh, Cambodia",
          email: "contact@roomchang.com",
          phone1: "+855 69 811 338",
          phone2: "+855 11 811 338",
        })],
      }}
    />
  );
}
