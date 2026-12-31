type NavMessages = (typeof import("../../../messages/en.json"))["nav"];
type NavLink = {
  readonly tKey: keyof NavMessages;
  readonly href: `/${string}`;
};
export type TechnologyMenuLink = {
  readonly label: string;
  readonly href: `/technology/${string}`;
};
type NavChild = NavLink | TechnologyMenuLink;
type NavItem = NavLink & { readonly children?: readonly NavChild[] };

function navLink(tKey: NavLink["tKey"], href: NavLink["href"]): NavLink {
  return { tKey, href };
}

function navGroup(
  tKey: NavLink["tKey"],
  href: NavLink["href"],
  children: readonly NavLink[],
): NavItem {
  return { tKey, href, children };
}

export const NAV_ITEMS: readonly NavItem[] = [
  navLink("home", "/"),
  navGroup("about", "/about", [
    navLink("aboutRoomchang", "/about"),
    navLink("ourFacilities", "/about/facilities"),
    navLink("visionMission", "/about/vision-mission-values"),
    navLink("directorMessage", "/about/director-message"),
    navLink("newsEvents", "/about/news"),
    navLink("communityCharity", "/about/community"),
    navLink("corporatePartnerships", "/about/partnerships"),
    navLink("employmentOpportunities", "/about/careers"),
  ]),
  navGroup("services", "/services", [
    navLink("preventiveDentistry", "/services/preventive-dentistry"),
    navLink("cosmeticDentistry", "/services/cosmetic-dentistry"),
    navLink("endodontics", "/services/endodontics"),
    navLink("dentalCrowns", "/services/dental-crowns"),
    navLink("orthodontics", "/services/orthodontics"),
    navLink("pediatricDentistry", "/services/pediatric-dentistry"),
    navLink("periodontalDentistry", "/services/periodontics"),
    navLink("dentures", "/services/dentures"),
    navLink("dentalImplants", "/services/dental-implants"),
    navLink("oralSurgery", "/services/oral-surgery"),
    navLink("fullMouthReconstruction", "/services/full-mouth-reconstruction"),
    navLink("teethWhitening", "/services/teeth-whitening"),
    navLink("snoringApnea", "/services/sleep-apnea"),
  ]),
  navLink("doctors", "/team"),
  navGroup("technology", "/technology", [
    navLink("cadCam", "/technology/cad-cam"),
    navLink("clearAligner", "/technology/ca-clear-aligner"),
    navLink("invisalign", "/technology/invisalign"),
    navLink("orthoTain", "/technology/ortho-tain"),
    navLink("resmedApnealink", "/technology/resmed-apnealink"),
    navLink("beyondWhitening", "/technology/beyond-whitening"),
    navLink("iconVestibular", "/technology/icon-vestibular"),
    navLink("sterilisationTech", "/technology/sterilisation"),
  ]),
  navLink("international", "/international"),
  navGroup("pricing", "/pricing", [
    navLink("dentalTreatmentCosts", "/pricing"),
    navLink("priceComparison", "/international/price-comparison"),
    navLink("implantsComparison", "/pricing/implants-comparison"),
  ]),
  navGroup("clinicalResults", "/clinical-results", [
    // No "All Cases" item — tapping the "Clinical Results" parent already goes
    // to /clinical-results (the full gallery), on both desktop and mobile.
    navLink("fullMouthReconstructionResults", "/clinical-results/category/full-mouth-reconstruction"),
    navLink("implantsCrowns", "/clinical-results/category/implants-and-crowns"),
    navLink("implantBridges", "/clinical-results/category/implant-bridges"),
    navLink("orthodonticsResults", "/clinical-results/category/orthodontics"),
    navLink("cosmeticEmax", "/clinical-results/category/cosmetic-and-emax"),
    navLink("patientTestimonials", "/about/testimonials"),
  ]),
  navGroup("educationBlog", "/blog", [
    navLink("faq", "/blog/faq"),
    navLink("dentistTalks", "/blog/dentist-talks"),
    navLink("publications", "/blog/publications"),
  ]),
];

export function withTechnologyMenuLinks(links: readonly TechnologyMenuLink[]): readonly NavItem[] {
  if (!links.length) return NAV_ITEMS;

  return NAV_ITEMS.map((item) => {
    if (item.tKey !== "technology") return item;
    const children = [...(item.children ?? [])];
    const destinations = new Set(children.map((child) => child.href));

    for (const link of links) {
      if (destinations.has(link.href)) continue;
      children.push(link);
      destinations.add(link.href);
    }

    return { ...item, children };
  });
}
