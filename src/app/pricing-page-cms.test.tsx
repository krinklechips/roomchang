import { screen } from "@testing-library/react";
import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render } from "@/test/render";
import PricingPage, { generateMetadata } from "./[locale]/pricing/page";
import requestConfig from "../i18n/request";
import registry from "../lib/website-text-registry.json";

vi.mock("next-intl/server", () => ({
  getRequestConfig: (config: unknown) => config,
  getTranslations: async (namespace: string) => {
    const { messages } = await requestConfig({ requestLocale: Promise.resolve("kh") });
    return createTranslator({ locale: "kh", namespace, messages: messages as AbstractIntlMessages });
  },
  setRequestLocale: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), draftMode: async () => ({ isEnabled: false }) }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/components/site/site-shell", () => ({ SiteShell: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/data", () => ({ getPricingCategories: async () => [{
  id: "check-up", title: "Fixture price category", items: [{ name: "Fixture free visit", price: "free" }],
}] }));

beforeEach(() => {
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
});
afterEach(() => vi.unstubAllEnvs());

it("renders the registered pricing copy and published savings alongside existing price rows", async () => {
  const pricing = registry.find(page => page.page === "pricing")!;
  const copy = Object.fromEntries(pricing.fields.filter(field => !field.key.startsWith("pricing.comparison."))
    .map(field => [field.key, field.key === "pricing.itemCount"
      ? "{count, plural, one {One priced service} other {# priced services}}"
      : "CMS " + field.key]));

  vi.stubGlobal("fetch", vi.fn(async (input: string) => ({
    ok: true,
    json: async () => ({ docs: new URL(input).searchParams.get("locale") === "kh"
      ? [{ page: "pricing", copy }]
      : [], hasNextPage: false }),
  })));
  expect(await generateMetadata()).toEqual({
    title: "CMS pricing.meta.title", description: "CMS pricing.meta.description",
  });

  render(await PricingPage({ params: Promise.resolve({ locale: "kh" }) }));
  for (const [key, value] of Object.entries(copy)) {
    if (key.startsWith("pricing.meta.") || key === "pricing.itemCount") continue;
    expect(screen.getAllByText(value).length, key).toBeGreaterThan(0);
  }
  expect(screen.getByText("One priced service")).toBeInTheDocument();
  expect(screen.getByText("Fixture price category")).toBeInTheDocument();
  expect(screen.getByText("Fixture free visit")).toBeInTheDocument();
});
