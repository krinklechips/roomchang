import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { render } from "@/test/render";
import en from "../../../messages/en.json";
import km from "../../../messages/km.json";
import zh from "../../../messages/zh.json";
import { MobileNav } from "./mobile-nav";
import { NAV_ITEMS } from "./navigation-items";
import { SiteHeader } from "./site-header";
import { SiteNavigationProvider } from "./site-navigation";

type MenuLink = readonly [key: keyof typeof en.nav, href: string];
type MenuItem = readonly [key: MenuLink[0], href: string, children?: readonly MenuLink[]];

const baselineMenu: readonly MenuItem[] = [
  ["home", "/"],
  ["about", "/about", [
    ["aboutRoomchang", "/about"],
    ["ourFacilities", "/about/facilities"],
    ["visionMission", "/about/vision-mission-values"],
    ["directorMessage", "/about/director-message"],
    ["newsEvents", "/about/news"],
    ["communityCharity", "/about/community"],
    ["corporatePartnerships", "/about/partnerships"],
    ["employmentOpportunities", "/about/careers"],
  ]],
  ["services", "/services", [
    ["preventiveDentistry", "/services/preventive-dentistry"],
    ["cosmeticDentistry", "/services/cosmetic-dentistry"],
    ["endodontics", "/services/endodontics"],
    ["dentalCrowns", "/services/dental-crowns"],
    ["orthodontics", "/services/orthodontics"],
    ["pediatricDentistry", "/services/pediatric-dentistry"],
    ["periodontalDentistry", "/services/periodontics"],
    ["dentures", "/services/dentures"],
    ["dentalImplants", "/services/dental-implants"],
    ["oralSurgery", "/services/oral-surgery"],
    ["fullMouthReconstruction", "/services/full-mouth-reconstruction"],
    ["teethWhitening", "/services/teeth-whitening"],
    ["snoringApnea", "/services/sleep-apnea"],
  ]],
  ["doctors", "/team"],
  ["technology", "/technology", [
    ["cadCam", "/technology/cad-cam"],
    ["clearAligner", "/technology/ca-clear-aligner"],
    ["invisalign", "/technology/invisalign"],
    ["orthoTain", "/technology/ortho-tain"],
    ["resmedApnealink", "/technology/resmed-apnealink"],
    ["beyondWhitening", "/technology/beyond-whitening"],
    ["iconVestibular", "/technology/icon-vestibular"],
    ["sterilisationTech", "/technology/sterilisation"],
  ]],
  ["international", "/international"],
  ["pricing", "/pricing", [
    ["dentalTreatmentCosts", "/pricing"],
    ["priceComparison", "/international/price-comparison"],
    ["implantsComparison", "/pricing/implants-comparison"],
  ]],
  ["clinicalResults", "/clinical-results", [
    ["fullMouthReconstructionResults", "/clinical-results/category/full-mouth-reconstruction"],
    ["implantsCrowns", "/clinical-results/category/implants-and-crowns"],
    ["implantBridges", "/clinical-results/category/implant-bridges"],
    ["orthodonticsResults", "/clinical-results/category/orthodontics"],
    ["cosmeticEmax", "/clinical-results/category/cosmetic-and-emax"],
    ["patientTestimonials", "/about/testimonials"],
  ]],
  ["educationBlog", "/blog", [
    ["faq", "/blog/faq"],
    ["dentistTalks", "/blog/dentist-talks"],
    ["publications", "/blog/publications"],
  ]],
];

it("exports the complete ordered navigation from the shared configuration", () => {
  expect(NAV_ITEMS).toEqual(baselineMenu.map(([tKey, href, children]) => ({
    tKey,
    href,
    ...(children && { children: children.map(([tKey, href]) => ({ tKey, href })) }),
  })));
});

function renderedLinks(nav: HTMLElement) {
  return Array.from(nav.querySelectorAll("a"), (link) => [link.textContent, link.getAttribute("href")]);
}

it("appends one unique CMS Technology link to the existing desktop and mobile menus", async () => {
  const user = userEvent.setup();
  const { container } = render(
    <SiteNavigationProvider technologyLinks={[
      { href: "/technology/cad-cam", label: "Duplicate built-in" },
      { href: "/technology/durr-dental", label: "DÜRR DENTAL" },
      { href: "/technology/durr-dental", label: "Duplicate page" },
    ]}>
      <SiteHeader />
    </SiteNavigationProvider>,
  );

  const desktopMenu = container.querySelector<HTMLElement>("#desktop-subnav-technology");
  expect(desktopMenu).not.toBeNull();
  const expected = (baselineMenu.find(([key]) => key === "technology")?.[2] ?? []).map(([key, href]) => [en.nav[key], `/en${href}`]);
  expected.push(["DÜRR DENTAL", "/en/technology/durr-dental"]);
  expect(renderedLinks(desktopMenu!)).toEqual(expected);

  await user.click(screen.getByRole("button", { name: en.mobileNav.openMenu }));
  const [, mobileNav] = within(container).getAllByRole("navigation");
  const tMobile = createTranslator({ locale: "en", messages: en, namespace: "mobileNav" });
  await user.click(within(mobileNav).getByRole("button", {
    name: tMobile("toggleSubmenu", { label: en.nav.technology }),
  }));
  expect(renderedLinks(mobileNav).filter(([, href]) => href?.startsWith("/en/technology/"))).toEqual(expected);
});

describe.each([
  { locale: "en", messages: en },
  { locale: "kh", messages: km },
  { locale: "cn", messages: zh },
])("site navigation in $locale", ({ locale, messages }) => {
  const expectedLink = ([key, href]: MenuLink) => [
    messages.nav[key],
    `/${locale}${href === "/" ? "" : href}`,
  ];

  it("renders the desktop menu in the original order", () => {
    const { container } = render(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Phnom_Penh">
        <SiteHeader />
      </NextIntlClientProvider>,
    );
    // Both navigation landmarks can have the same translated name.
    const [desktopNav] = within(container).getAllByRole("navigation");

    expect(desktopNav).toHaveAccessibleName(messages.header.primaryNavAriaLabel);
    expect(renderedLinks(desktopNav)).toEqual(baselineMenu.flatMap(([key, href, children = []]) => [
      expectedLink([key, href]),
      ...children.map(expectedLink),
    ]));
  });

  it("renders the mobile menu in the original order as each submenu opens", async () => {
    const user = userEvent.setup();
    const tMobile = createTranslator({ locale, messages, namespace: "mobileNav" });
    render(
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Phnom_Penh">
        <MobileNav />
      </NextIntlClientProvider>,
    );

    await user.click(screen.getByRole("button", { name: tMobile("openMenu") }));
    const mobileNav = screen.getByRole("navigation", { name: tMobile("primaryNavLabel") });
    expect(renderedLinks(mobileNav)).toEqual(baselineMenu.map(([key, href]) => expectedLink([key, href])));

    for (const [submenuKey, , children] of baselineMenu) {
      if (!children) continue;
      await user.click(within(mobileNav).getByRole("button", {
        name: tMobile("toggleSubmenu", { label: messages.nav[submenuKey] }),
      }));
      expect(renderedLinks(mobileNav)).toEqual(baselineMenu.flatMap(([key, href]) => [
        expectedLink([key, href]),
        ...(key === submenuKey ? children.map(expectedLink) : []),
      ]));
    }
  });
});
