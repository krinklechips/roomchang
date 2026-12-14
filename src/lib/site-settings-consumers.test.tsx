import { fireEvent, screen, within } from "@testing-library/react";
import { NextIntlClientProvider, createTranslator, type AbstractIntlMessages } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/test/render";
import en from "../../messages/en.json";
import km from "../../messages/km.json";
import zh from "../../messages/zh.json";
import LocaleLayout, { generateMetadata } from "@/app/[locale]/layout";
import DirectorMessagePage from "@/app/[locale]/about/director-message/page";
import FacilitiesPage from "@/app/[locale]/about/facilities/page";
import { CookieConsentProvider } from "@/components/site/consent-banner";
import { FloatingContact } from "@/components/site/floating-contact";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { siteSettingsFromMessages } from "@/lib/site-settings";

const state = vi.hoisted(() => ({ locale: "en", messages: {} as AbstractIntlMessages }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => state.locale,
  getMessages: async ({ locale }: { locale?: string } = {}) => {
    if (locale && locale !== state.locale) throw new Error(`Unexpected locale: ${locale}`);
    return state.messages;
  },
  getTranslations: async (namespace: string) => createTranslator({
    locale: state.locale, messages: state.messages, namespace, timeZone: "Asia/Phnom_Penh",
  }),
  setRequestLocale: (locale: string) => { state.locale = locale; },
}));
vi.mock("next/font/google", () => ({
  Battambang: () => ({ variable: "--font-khmer" }),
  Noto_Sans_SC: () => ({ variable: "--font-chinese" }),
}));
vi.mock("@/components/site/site-shell", () => ({ SiteShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/lib/branch-content", () => ({ getBranchDetails: async () => [] }));
vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: { from: () => ({ select: () => ({ order: async () => ({ data: [], error: null }) }) }) },
}));

beforeEach(() => {
  vi.stubEnv("CONTENT_SOURCE", "supabase");
  state.locale = "en";
  state.messages = en;
  document.cookie = "rc_consent=; path=/; max-age=0";
});
afterEach(() => { vi.unstubAllEnvs(); });

const params = () => ({ params: Promise.resolve({ locale: state.locale }) });
const provider = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale={state.locale} messages={state.messages} timeZone="Asia/Phnom_Penh">
    {ui}
  </NextIntlClientProvider>
);
const imageUrl = (image: HTMLElement) => new URL(image.getAttribute("src")!, "https://roomchang.com").searchParams.get("url");

const facilityImages = [
  "EDJI_0381.jpg",
  "facility-treatment-abroad.jpg",
  "facility-room-a.jpg",
  "facility-room-b.jpg",
  "facility-room-c.jpg",
];
const facilityImageBase = `${process.env.NEXT_PUBLIC_CDN_URL || "https://pub-2b835c19d8644293b271deaeb97352b1.r2.dev"}/roomchang/about/facilities/`;
const logo = "/brand/roomchang-logo-header-padded.png";

const baselineMetadata = {
  metadataBase: new URL("https://www.roomchang.com"),
  title: "Roomchang Dental Hospital",
  description: "Premium multilingual dental care in Phnom Penh.",
  openGraph: {
    type: "website",
    siteName: "Roomchang Dental Hospital",
    locale: "en_US",
    images: [{ url: "/og-default.jpg", width: 1200, height: 630, alt: "Roomchang Dental Hospital" }],
  },
  twitter: { card: "summary_large_image", site: "@roomchangdental" },
};

describe("existing shared settings without CMS values", () => {
  it.each(["en", "kh", "cn"])("keeps root metadata exactly as before for %s", async (locale) => {
    state.locale = locale;
    expect(await generateMetadata(params())).toEqual(baselineMetadata);
  });

  it("keeps the robots restriction for an unlisted locale", async () => {
    state.locale = "unlisted";
    expect(await generateMetadata(params())).toEqual({ ...baselineMetadata, robots: { index: false, follow: false } });
  });

  it("keeps the original director, facility, and shell images in order", async () => {
    const html = renderToStaticMarkup(provider(<>
      <SiteHeader />
      <FloatingContact />
      {await DirectorMessagePage(params())}
      {await FacilitiesPage(params())}
      {await SiteFooter()}
    </>));
    const container = document.createElement("div");
    container.innerHTML = html;
    expect(within(container).getAllByRole("img").map(imageUrl)).toEqual([
      logo,
      "/brand/roomchang-mark.jpeg",
      "/doctors/dr-tith-hong-yoeu.jpg",
      ...facilityImages.map((path) => `${facilityImageBase}${path}`),
      logo,
    ]);
  });

  it("preserves every floating and footer destination, including different messaging URLs", async () => {
    render(provider(<><FloatingContact />{await SiteFooter()}</>));
    fireEvent.click(screen.getByRole("button", { name: "Open contact options" }));
    expect(screen.getAllByRole("link").slice(0, 5).map((link) => link.getAttribute("href"))).toEqual([
      "https://m.me/roomchangdental", "https://api.whatsapp.com/send/?phone=85569811338&text=",
      "https://telegram.me/roomchang", "weixin://dl/chat?viliyanpink", "/contact#enquiry-form",
    ]);
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.getAllByRole("link").map((link) => link.getAttribute("href")).filter((href) => !href?.startsWith("/"))).toEqual([
      "tel:+85569811338", "tel:+85511811338", "mailto:contact@roomchang.com", "https://wa.me/85569811338",
      "weixin://dl/chat?viliyanpink", "https://t.me/roomchang", "https://www.facebook.com/roomchangdental",
      "https://www.facebook.com/roomchangdental", "https://www.youtube.com/@roomchang",
      "https://www.instagram.com/roomchangdental", "https://t.me/roomchang", "https://www.tiktok.com/@roomchangdental",
      "https://www.linkedin.com/company/roomchang/",
    ]);
    expect(footer.getByRole("link", { name: "+855 69 811 338" })).toBeInTheDocument();
    expect(footer.getByRole("link", { name: "contact@roomchang.com" })).toBeInTheDocument();
    expect(footer.getByRole("link", { name: /book appointment/i })).toHaveAttribute("href", "/en/contact#enquiry-form");
  });

  it("keeps defaults when known settings have the wrong shape and ignores unknown keys", () => {
    const settings = siteSettingsFromMessages({
      siteSettings: { brandLogoImage: 42, metadataTitle: { value: "Wrong shape" }, unrelatedKey: "Unknown" },
    });
    expect(settings.brandLogoImage).toBe("/brand/roomchang-logo-header-padded.png");
    expect(settings.metadataTitle).toBe("Roomchang Dental Hospital");
    expect(settings).not.toHaveProperty("unrelatedKey");
  });
});

const editedSettings = {
  brandLogoImage: "/brand/reviewed-logo.png",
  contactMarkImage: "/brand/reviewed-mark.jpg",
  directorPortraitImage: "/doctors/reviewed-director.jpg",
  facilitiesBuildingImage: "/about/facilities/reviewed-building.jpg",
  facilitiesAbroadImage: "/about/facilities/reviewed-abroad.jpg",
  facilitiesRoomAImage: "/about/facilities/reviewed-room-a.jpg",
  facilitiesRoomBImage: "/about/facilities/reviewed-room-b.jpg",
  facilitiesRoomCImage: "/about/facilities/reviewed-room-c.jpg",
  socialSharingImage: "/reviewed-og.jpg",
  metadataTitle: "Reviewed title",
  metadataDescription: "Reviewed description",
  metadataOpenGraphSiteName: "Reviewed site name",
  metadataImageAlt: "Reviewed image title",
  metadataTwitterSite: "@reviewedhandle",
  floatingWhatsAppUrl: "https://api.whatsapp.com/send/?phone=85500111222&text=",
  footerWhatsAppUrl: "https://wa.me/85500111222",
  enquiryUrl: "/contact#reviewed-enquiry",
};

describe("published shared settings in the website messages", () => {
  it.each([["en", en], ["kh", km], ["cn", zh]] as const)("updates image and link consumers while retaining localized labels in %s", async (locale, catalogue) => {
    state.locale = locale;
    state.messages = { ...catalogue, consent: en.consent, siteSettings: editedSettings };
    render(provider(<>
      <SiteHeader />
      <FloatingContact />
      {await DirectorMessagePage(params())}
      {await FacilitiesPage(params())}
      {await SiteFooter()}
    </>));
    const images = screen.getAllByRole("img");
    expect(images.map(imageUrl)).toEqual([
      "/brand/reviewed-logo.png", "/brand/reviewed-mark.jpg", "/doctors/reviewed-director.jpg",
      "/about/facilities/reviewed-building.jpg", "/about/facilities/reviewed-abroad.jpg",
      "/about/facilities/reviewed-room-a.jpg", "/about/facilities/reviewed-room-b.jpg",
      "/about/facilities/reviewed-room-c.jpg", "/brand/reviewed-logo.png",
    ]);
    expect(images[0]).toHaveAttribute("alt", catalogue.header.logoAlt);
    expect(images[2]).toHaveAttribute("alt", catalogue.directorMessage.portrait.alt);
    expect(images[3]).toHaveAttribute("alt", catalogue.facilities.buildingHero.imageAlt);
    const toggle = screen.getByRole("button", { name: catalogue.floatingContact.openAriaLabel });
    fireEvent.click(toggle);
    const floating = within(toggle.parentElement!);
    const footer = within(screen.getByRole("contentinfo"));
    expect(floating.getByRole("link", { name: catalogue.floatingContact.whatsapp })).toHaveAttribute("href", "https://api.whatsapp.com/send/?phone=85500111222&text=");
    expect(footer.getByRole("link", { name: catalogue.footer.social.whatsapp })).toHaveAttribute("href", "https://wa.me/85500111222");
    expect(floating.getByRole("link", { name: catalogue.floatingContact.enquiry })).toHaveAttribute("href", "/contact#reviewed-enquiry");
    expect(footer.getByRole("link", { name: catalogue.footer.link.bookAppointment })).toHaveAttribute("href", `/${locale}/contact#reviewed-enquiry`);
  });

  it("updates the root metadata fields while preserving their shape", async () => {
    state.messages = { ...en, siteSettings: editedSettings };
    expect(await generateMetadata(params())).toEqual({
      ...baselineMetadata,
      title: "Reviewed title",
      description: "Reviewed description",
      openGraph: {
        type: "website", siteName: "Reviewed site name", locale: "en_US",
        images: [{ url: "/reviewed-og.jpg", width: 1200, height: 630, alt: "Reviewed image title" }],
      },
      twitter: { card: "summary_large_image", site: "@reviewedhandle" },
    });
  });

  it("passes shared settings to the root client provider", async () => {
    state.messages = { ...en, siteSettings: { brandLogoImage: "/brand/reviewed-logo.png" } };
    const layout = await LocaleLayout({ ...params(), children: <SiteHeader /> });
    const body = layout.props.children;
    const intl = body.props.children.find((child: React.ReactElement) => child.type === NextIntlClientProvider);
    expect(intl.props.messages.siteSettings).toEqual({ brandLogoImage: "/brand/reviewed-logo.png" });
  });

  it.each([
    [{}, "https://www.roomchang.com/brand/roomchang-logo-header-padded.png", "https://www.roomchang.com/og-default.jpg"],
    [editedSettings, "https://www.roomchang.com/brand/reviewed-logo.png", "https://www.roomchang.com/reviewed-og.jpg"],
  ])("sets absolute organization image URLs from the site settings", async (siteSettings, logo, image) => {
    state.messages = { ...en, siteSettings };
    const layout = await LocaleLayout({ ...params(), children: <SiteHeader /> });
    const body = layout.props.children;
    const script = body.props.children.find((child: React.ReactElement) => child.type === "script");
    const { "@graph": [organization] } = JSON.parse(script.props.dangerouslySetInnerHTML.__html);
    expect(organization).toMatchObject({ "@id": "https://www.roomchang.com/#organization", logo, image });
  });

  it("renders reviewed consent text in English and preserves the locale policy link", () => {
    state.locale = "cn";
    state.messages = { ...zh, consent: { ...en.consent, title: "Reviewed cookie notice" } };
    render(provider(<CookieConsentProvider>Page</CookieConsentProvider>));
    expect(screen.getByRole("region", { name: "Reviewed cookie notice" })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("link", { name: "Cookie Policy" })).toHaveAttribute("href", "/cn/cookie-policy");
  });
});
