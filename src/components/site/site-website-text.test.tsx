import { createTranslator, NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { render } from "@/test/render";
import en from "../../../messages/en.json";
import requestConfig from "@/i18n/request";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

const state = vi.hoisted(() => ({ messages: {} as AbstractIntlMessages }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getRequestConfig: (config: unknown) => config,
    getLocale: async () => { throw new Error("Must use URL locale"); },
    getMessages: async () => state.messages,
    getTranslations: async (namespace: string) => createTranslator({ locale: "en", messages: state.messages, namespace }),
  };
});
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: false }), headers: async () => new Headers() }));
afterEach(() => { vi.unstubAllEnvs(); });

it("shares edited navigation labels with the footer without changing existing links", async () => {
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ docs: [
    { id: 1, page: "navigation", copy: { "nav.dentures": "Reviewed dentures", "nav.aboutRoomchang": "Reviewed about" } },
    { id: 2, page: "footer", copy: { "footer.heading.services": "Reviewed services", "footer.tagline": "Reviewed introduction", "footer.copyright": "Reviewed {year}" } },
  ] }) }));
  const config = await requestConfig({ requestLocale: Promise.resolve("en") });
  state.messages = config.messages as AbstractIntlMessages;
  render(<NextIntlClientProvider locale="en" messages={state.messages} timeZone="Asia/Phnom_Penh">
    <SiteHeader />
    {await SiteFooter()}
  </NextIntlClientProvider>);

  const header = within(screen.getByRole("banner"));
  const footer = within(screen.getByRole("contentinfo"));
  for (const region of [header, footer]) {
    expect(region.getByRole("link", { name: "Reviewed dentures" })).toHaveAttribute("href", "/en/services/dentures");
    expect(region.getByRole("link", { name: "Reviewed about" })).toHaveAttribute("href", "/en/about");
  }
  expect(footer.getByText("Reviewed services")).toBeInTheDocument();
  expect(footer.getByText("Reviewed introduction")).toBeInTheDocument();
  expect(footer.getByText(`Reviewed ${new Date().getFullYear()}`)).toBeInTheDocument();
  const t = createTranslator({ locale: "en", messages: state.messages as typeof en });
  expect(footer.getByRole("link", { name: t("footer.link.chooseYourCountry") })).toHaveAttribute("href", "/intl");
  expect(footer.getByRole("link", { name: t("footer.link.bookAppointment") })).toHaveAttribute("href", "/en/contact#enquiry-form");
  expect(footer.getByRole("link", { name: t("footer.social.whatsapp") })).toHaveAttribute("href", "https://wa.me/85569811338");
});
