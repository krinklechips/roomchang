import { describe, expect, it, vi } from "vitest";
import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { warrantyTermsFixture } from "@/test/warranty-fixture";

type WarrantyFixture = typeof warrantyTermsFixture;
const state = vi.hoisted(() => ({
  locale: "en",
  terms: null as WarrantyFixture | null,
  copy: {} as Record<string, string>,
}));
vi.mock("@/lib/data", () => ({ getWarrantyTerms: async () => state.terms }));
vi.mock("@/components/site/site-shell", () => ({ SiteShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href: `/${state.locale}${href}`, ...props }, children),
}));
vi.mock("next-intl/server", () => ({
  setRequestLocale: (locale: string) => { state.locale = locale; },
  getTranslations: async ({ locale, namespace }: { locale: string; namespace: "warrantyPage" }) => {
    const { createTranslator } = await import("next-intl");
    const { WARRANTY_TEXT_DEFAULTS } = await vi.importActual<typeof import("@/lib/warranty-content")>("@/lib/warranty-content");
    return createTranslator({
      locale, namespace,
      messages: { warrantyPage: { ...WARRANTY_TEXT_DEFAULTS, ...state.copy } },
    });
  },
}));

async function warrantyMetadata(locale: string): Promise<Metadata> {
  const page = await import("./[locale]/pricing/warranty/page");
  if ("generateMetadata" in page && typeof page.generateMetadata === "function") {
    return page.generateMetadata({ params: Promise.resolve({ locale }) });
  }
  return (page as unknown as { metadata: Metadata }).metadata;
}

describe("English-only warranty indexing", () => {
  it.each(["kh", "cn"])("does not index the untranslated %s duplicate", async (locale) => {
    const metadata = await warrantyMetadata(locale);
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates?.canonical).toBe("https://www.roomchang.com/en/pricing/warranty");
  });

  it("preserves English warranty metadata", async () => {
    const metadata = await warrantyMetadata("en");
    expect(metadata.title).toBe("Dental Services Warranty Terms | Roomchang Dental Hospital");
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe("https://www.roomchang.com/en/pricing/warranty");
  });
});

// Exact static markup from ab0d5fa with the synthetic fixture and empty response.
describe.each([
  ["en", "e78492e268d7d1e1da1bb7cf26cac1f10172929090ad2727ea51e83b56716a05", "fa0701116fa47f3af58878d510913587e12508e00e5f9c39e7514ec8b62e9219"],
  ["kh", "6cf7c26d1665bb6f11a494fa2b35d767c2bc69561a5e42016a0a5cf8cca4bcce", "f5d9e83a100fe0a9e7e615e442c009b79e829b9dd814fdf67b86fc1e0ef052fe"],
  ["cn", "db0f3f232e8fa84e25d71a4ff27b2f6517f99228eb212bdaec284e3857d3dc17", "271a0f7c9ccac6e167616ef34aa986237c7d42f7ab3f37207e5151264450b686"],
])("Warranty output for %s", (locale, fullMarkup, unavailableMarkup) => {
  it.each(["full", "unavailable"])("preserves the existing %s output and metadata", async (scenario) => {
    state.terms = scenario === "full" ? warrantyTermsFixture : null;
    const { default: page } = await import("./[locale]/pricing/warranty/page");
    const markup = renderToStaticMarkup(await page({ params: Promise.resolve({ locale }) }));
    expect(createHash("sha256").update(markup).digest("hex")).toBe(scenario === "full" ? fullMarkup : unavailableMarkup);
    expect(await warrantyMetadata(locale)).toEqual({
      title: "Dental Services Warranty Terms | Roomchang Dental Hospital",
      description: "Roomchang Dental Hospital's Dental Services Warranty Program: coverage periods for implants, crowns, veneers and composite restorations, what is and isn't covered, validity conditions, and the post-warranty benefit.",
      alternates: { canonical: "https://www.roomchang.com/en/pricing/warranty" },
      ...(locale === "en" ? {} : { robots: { index: false, follow: true } }),
    });
  });

  it("uses the configured warranty copy for the page and metadata", async () => {
    state.terms = null;
    state.copy = { title: "Reviewed warranty terms", metadataTitle: "Reviewed warranty title" };
    try {
      const { default: page } = await import("./[locale]/pricing/warranty/page");
      const markup = renderToStaticMarkup(await page({ params: Promise.resolve({ locale }) }));
      expect(markup).toContain(">Reviewed warranty terms</h1>");
      expect((await warrantyMetadata(locale)).title).toBe("Reviewed warranty title");
    } finally {
      state.copy = {};
    }
  });
});
