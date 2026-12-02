import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalList, LegalPage } from "@/components/pages/legal-page";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Booking & Cancellation Policy | Roomchang Dental Hospital",
  description:
    "Learn how appointment requests, confirmations, rescheduling, and cancellations work at Roomchang Dental Hospital in Phnom Penh.",
};

export default async function BookingCancellationPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale: "en", namespace: "bookingPolicy" });

  return (
    <LegalPage
      translate={t}
      sections={{
        "appointmentRequests.heading": [t("appointmentRequests.body1"), t("appointmentRequests.body2")],
        "informationNeeded.heading": [t("informationNeeded.body")],
        "rescheduling.heading": [
          t("rescheduling.body"),
          <LegalList
            key="contacts"
            items={[
              t("rescheduling.contactEmail"),
              t("rescheduling.contactPhone1"),
              t("rescheduling.contactPhone2"),
            ]}
          />,
        ],
        "clinicHours.heading": [t("clinicHours.body")],
        "location.heading": [t("location.body")],
      }}
    />
  );
}
