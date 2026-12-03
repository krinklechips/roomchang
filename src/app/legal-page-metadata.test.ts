import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import { generateMetadata as privacyPolicy } from "./[locale]/privacy-policy/page";
import { generateMetadata as termsOfService } from "./[locale]/terms-of-service/page";
import { generateMetadata as cookiePolicy } from "./[locale]/cookie-policy/page";
import { generateMetadata as disclaimer } from "./[locale]/disclaimer/page";
import { generateMetadata as bookingPolicy } from "./[locale]/booking-cancellation-policy/page";
import requestConfig from "../i18n/request";

vi.mock("next-intl/server", () => ({
  getRequestConfig: (config: unknown) => config,
  getTranslations: async ({ locale, namespace }: { locale: string; namespace: string }) => {
    const { messages } = await requestConfig({ requestLocale: Promise.resolve(locale) });
    return createTranslator({ locale, namespace, messages: messages as Parameters<typeof createTranslator>[0]["messages"] });
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), draftMode: async () => ({ isEnabled: false }) }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const cases = [
  ["privacy-policy", "privacyPolicy", privacyPolicy, "Privacy Policy | Roomchang Dental Hospital",
    "Learn how Roomchang Dental Hospital collects, uses, stores, and protects information submitted through its website forms and appointment enquiries."],
  ["terms-of-service", "termsOfService", termsOfService, "Terms of Service | Roomchang Dental Hospital",
    "Read the terms that apply when using the Roomchang Dental Hospital website, including informational content, intellectual property, and liability limits."],
  ["cookie-policy", "cookiePolicy", cookiePolicy, "Cookie Policy | Roomchang Dental Hospital",
    "Review the cookies, anonymous analytics, and browser storage used by the Roomchang Dental Hospital website, including referral and preview cookies."],
  ["disclaimer", "disclaimer", disclaimer, "Disclaimer | Roomchang Dental Hospital",
    "Understand the medical and informational limits of the Roomchang Dental Hospital website, including dental advice, treatment outcomes, and illustrative cases."],
  ["booking-policy", "bookingPolicy", bookingPolicy, "Booking & Cancellation Policy | Roomchang Dental Hospital",
    "Learn how appointment requests, confirmations, rescheduling, and cancellations work at Roomchang Dental Hospital in Phnom Penh."],
] as const;

describe.each(cases)("%s metadata", (page, namespace, metadata, title, description) => {
  it("preserves the published English fixture", async () => {
    vi.stubEnv("CONTENT_SOURCE", "supabase");
    try {
      expect(await metadata()).toEqual({ title, description });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("uses the English CMS metadata from the same record as the policy body", async () => {
    vi.stubEnv("CONTENT_SOURCE", "payload");
    vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      expect(new URL(input).searchParams.get("locale")).toBe("en");
      return {
        ok: true,
        json: async () => ({ docs: [{ page, copy: {
          [namespace + ".meta.title"]: "English CMS title",
          [namespace + ".meta.description"]: "English CMS description",
        } }], hasNextPage: false }),
      };
    }));
    try {
      expect(await metadata()).toEqual({ title: "English CMS title", description: "English CMS description" });
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});
