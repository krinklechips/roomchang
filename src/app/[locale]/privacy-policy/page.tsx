import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalList, LegalPage } from "@/components/pages/legal-page";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Privacy Policy | Roomchang Dental Hospital",
  description:
    "Learn how Roomchang Dental Hospital collects, uses, stores, and protects information submitted through its website forms and appointment enquiries.",
};

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale: "en", namespace: "privacyPolicy" });

  return (
    <LegalPage
      translate={t}
      sections={{
        "whoWeAre.heading": [
          t("whoWeAre.intro"),
          t("whoWeAre.contact", {
            address: "No. 4, Street 184, Phnom Penh, Cambodia",
            email: "contact@roomchang.com",
            phone1: "+855 69 811 338",
            phone2: "+855 11 811 338",
          }),
        ],
        "informationWeCollect.heading": [
          t("informationWeCollect.intro"),
          <LegalList
            key="items"
            items={[
              t("informationWeCollect.items.contactDetails"),
              t("informationWeCollect.items.preferences"),
              t("informationWeCollect.items.message"),
            ]}
          />,
          t("informationWeCollect.referral"),
        ],
        "howWeUse.heading": [t("howWeUse.purpose"), t("howWeUse.storage")],
        "clinicalRecords.heading": [t("clinicalRecords.body")],
        "yourRights.heading": [t("yourRights.body", { email: "contact@roomchang.com" })],
        "contact.heading": [t("contact.body", {
          email: "contact@roomchang.com",
          phone1: "+855 69 811 338",
          phone2: "+855 11 811 338",
        })],
      }}
    />
  );
}
