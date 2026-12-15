import React from "react";
import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import km from "../../messages/km.json";
import zh from "../../messages/zh.json";
import * as booking from "@/app/[locale]/booking-cancellation-policy/page";
import * as cookies from "@/app/[locale]/cookie-policy/page";
import * as disclaimer from "@/app/[locale]/disclaimer/page";
import * as privacy from "@/app/[locale]/privacy-policy/page";
import * as terms from "@/app/[locale]/terms-of-service/page";
import { LegalList, LegalPage } from "@/components/pages/legal-page";
import { withLegalMetadataDefaults } from "@/lib/website-text";

type Locale = "en" | "kh" | "cn";
const messagesByLocale: Record<Locale, AbstractIntlMessages> = {
  en: withLegalMetadataDefaults(en) as AbstractIntlMessages,
  kh: km,
  cn: zh,
};

const { request } = vi.hoisted(() => ({ request: { locale: undefined as Locale | undefined } }));

// Replace Next's request cache while keeping actual ICU messages and locale-aware links.
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    setRequestLocale: (locale: Locale) => { request.locale = locale; },
    getTranslations: async ({ locale = request.locale ?? "en", namespace }: { locale?: Locale; namespace: string }) =>
      createTranslator({ locale, messages: messagesByLocale[locale], namespace }),
  };
});

// Render the real SiteShell and legal page. The surrounding site chrome has its own tests.
vi.mock("@/components/site/site-header", () => ({ SiteHeader: () => null }));
vi.mock("@/components/site/site-footer", () => ({ SiteFooter: () => null }));
vi.mock("@/components/site/floating-contact", () => ({ FloatingContact: () => null }));
vi.mock("@/components/site/consent-banner", () => ({ CookieSettingsButton: () => null }));

const pages = [
  ["booking-cancellation-policy", booking],
  ["cookie-policy", cookies],
  ["disclaimer", disclaimer],
  ["privacy-policy", privacy],
  ["terms-of-service", terms],
] as const;

beforeEach(() => {
  request.locale = undefined;
});

describe.each(pages)("%s", (route, page) => {
  it.each(["en", "kh", "cn"])("preserves the server output for /%s", async (locale) => {
    const body = await page.default({ params: Promise.resolve({ locale }) });
    expect(request.locale).toBe(locale);

    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale={request.locale} timeZone="Asia/Phnom_Penh">
        {body}
      </NextIntlClientProvider>,
    );
    expect(html).toContain(`href="/${locale}"`);

    if (route === "cookie-policy") {
      expect(html).toContain("If you allow advertising measurement");
      expect(html).toContain("rc_consent");
      expect(html).not.toContain("We do not use third-party advertising or marketing cookies");
    }

    // Keep one small HTML fingerprint per route and locale.
    expect({
      htmlSha256: createHash("sha256").update(html).digest("hex"),
      metadata: await page.generateMetadata(),
      revalidate: page.revalidate,
    }).toMatchSnapshot();
  });
});

it("renders text paragraphs, rich paragraphs and lists in section order", () => {
  const messages: Record<string, string> = {
    backToHome: "Back to Home",
    title: "Policy",
    lastUpdated: "Last updated yesterday",
    "details.heading": "Details",
    "contact.heading": "Contact",
  };

  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="kh" timeZone="Asia/Phnom_Penh">
      <LegalPage
        translate={(key) => messages[key]}
        sections={{
          "details.heading": [
            "First paragraph",
            <LegalList key="details" items={["First item", <strong key="second">Second item</strong>]} />,
            "Last paragraph",
          ],
          "contact.heading": [<p key="mail">Email <a href="mailto:legal@example.com">the team</a>.</p>],
        }}
      />
    </NextIntlClientProvider>,
  );

  const container = document.createElement("div");
  container.innerHTML = html;
  expect(container.querySelector("main a")).toHaveAttribute("href", "/kh");
  expect(container.querySelector("h1")).toHaveTextContent("Policy");
  const sections = Array.from(container.querySelectorAll("section"));
  expect(sections.map((section) => section.querySelector("h2")?.textContent)).toEqual(["Details", "Contact"]);
  expect(Array.from(sections[0].children).slice(1).map((block) => block.outerHTML)).toEqual([
    "<p>First paragraph</p>",
    '<ul class="list-disc space-y-2 pl-6"><li>First item</li><li><strong>Second item</strong></li></ul>',
    "<p>Last paragraph</p>",
  ]);
  expect(sections[1].querySelector("p")?.outerHTML).toBe(
    '<p>Email <a href="mailto:legal@example.com">the team</a>.</p>',
  );
});
