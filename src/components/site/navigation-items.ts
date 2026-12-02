type NavMessages = (typeof import("../../../messages/en.json"))["nav"];
type NavLink = {
  readonly tKey: keyof NavMessages;
  readonly href: `/${string}`;
};
type NavItem = NavLink & { readonly children?: readonly NavLink[] };

export const NAV_ITEMS: readonly NavItem[] = [
  { tKey: "home", href: "/" },
  {
    tKey: "about",
    href: "/about",
    children: [
      { tKey: "aboutRoomchang", href: "/about" },
      { tKey: "ourFacilities", href: "/about/facilities" },
      { tKey: "visionMission", href: "/about/vision-mission-values" },
      { tKey: "directorMessage", href: "/about/director-message" },
      { tKey: "newsEvents", href: "/about/news" },
      { tKey: "communityCharity", href: "/about/community" },
      { tKey: "corporatePartnerships", href: "/about/partnerships" },
      { tKey: "employmentOpportunities", href: "/about/careers" },
    ],
  },
  {
    tKey: "services",
    href: "/services",
    children: [
      { tKey: "preventiveDentistry", href: "/services/preventive-dentistry" },
      { tKey: "cosmeticDentistry", href: "/services/cosmetic-dentistry" },
      { tKey: "endodontics", href: "/services/endodontics" },
      { tKey: "dentalCrowns", href: "/services/dental-crowns" },
      { tKey: "orthodontics", href: "/services/orthodontics" },
      { tKey: "pediatricDentistry", href: "/services/pediatric-dentistry" },
      { tKey: "periodontalDentistry", href: "/services/periodontics" },
      { tKey: "dentures", href: "/services/dentures" },
      { tKey: "dentalImplants", href: "/services/dental-implants" },
      { tKey: "oralSurgery", href: "/services/oral-surgery" },
      { tKey: "fullMouthReconstruction", href: "/services/full-mouth-reconstruction" },
      { tKey: "teethWhitening", href: "/services/teeth-whitening" },
      { tKey: "snoringApnea", href: "/services/sleep-apnea" },
    ],
  },
  {
    tKey: "doctors",
    href: "/team",
  },
  {
    tKey: "technology",
    href: "/technology",
    children: [
      { tKey: "cadCam", href: "/technology/cad-cam" },
      { tKey: "clearAligner", href: "/technology/ca-clear-aligner" },
      { tKey: "invisalign", href: "/technology/invisalign" },
      { tKey: "orthoTain", href: "/technology/ortho-tain" },
      { tKey: "resmedApnealink", href: "/technology/resmed-apnealink" },
      { tKey: "beyondWhitening", href: "/technology/beyond-whitening" },
      { tKey: "iconVestibular", href: "/technology/icon-vestibular" },
      { tKey: "sterilisationTech", href: "/technology/sterilisation" },
    ],
  },
  { tKey: "international", href: "/international" },
  {
    tKey: "pricing",
    href: "/pricing",
    children: [
      { tKey: "dentalTreatmentCosts", href: "/pricing" },
      { tKey: "priceComparison", href: "/international/price-comparison" },
      { tKey: "implantsComparison", href: "/pricing/implants-comparison" },
    ],
  },
  {
    tKey: "clinicalResults",
    href: "/clinical-results",
    children: [
      // No "All Cases" item — tapping the "Clinical Results" parent already goes
      // to /clinical-results (the full gallery), on both desktop and mobile.
      { tKey: "fullMouthReconstructionResults", href: "/clinical-results/category/full-mouth-reconstruction" },
      { tKey: "implantsCrowns", href: "/clinical-results/category/implants-and-crowns" },
      { tKey: "implantBridges", href: "/clinical-results/category/implant-bridges" },
      { tKey: "orthodonticsResults", href: "/clinical-results/category/orthodontics" },
      { tKey: "cosmeticEmax", href: "/clinical-results/category/cosmetic-and-emax" },
      { tKey: "patientTestimonials", href: "/about/testimonials" },
    ],
  },
  {
    tKey: "educationBlog",
    href: "/blog",
    children: [
      { tKey: "faq", href: "/blog/faq" },
      { tKey: "dentistTalks", href: "/blog/dentist-talks" },
      { tKey: "publications", href: "/blog/publications" },
    ],
  },
];
