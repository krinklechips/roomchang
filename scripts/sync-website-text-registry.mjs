import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const readJson = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const catalogues = {
  en: readJson("../messages/en.json"),
  kh: readJson("../messages/km.json"),
  cn: readJson("../messages/zh.json"),
};
const registryUrl = new URL("../src/lib/website-text-registry.json", import.meta.url);
const registry = readJson("../src/lib/website-text-registry.json");

const legal = [
  ["privacy-policy", "Privacy Policy", "/privacy-policy", "privacyPolicy",
    "Learn how Roomchang Dental Hospital collects, uses, stores, and protects information submitted through its website forms and appointment enquiries."],
  ["terms-of-service", "Terms of Service", "/terms-of-service", "termsOfService",
    "Read the terms that apply when using the Roomchang Dental Hospital website, including informational content, intellectual property, and liability limits."],
  ["cookie-policy", "Cookie Policy", "/cookie-policy", "cookiePolicy",
    "Review the cookies, anonymous analytics, and browser storage used by the Roomchang Dental Hospital website, including referral and preview cookies."],
  ["disclaimer", "Disclaimer", "/disclaimer", "disclaimer",
    "Understand the medical and informational limits of the Roomchang Dental Hospital website, including dental advice, treatment outcomes, and illustrative cases."],
  ["booking-policy", "Booking & Cancellation Policy", "/booking-cancellation-policy", "bookingPolicy",
    "Learn how appointment requests, confirmations, rescheduling, and cancellations work at Roomchang Dental Hospital in Phnom Penh."],
];

const newPages = [
  { page: "home", label: "Homepage interface", path: "/" },
  { page: "faq", label: "Frequently Asked Questions", path: "/blog/faq" },
  { page: "price-comparison", label: "International Price Comparison", path: "/international/price-comparison" },
  { page: "interface", label: "Shared interface labels", path: "/" },
  ...legal.map(([page, label, path]) => ({ page, label, path, shared: true })),
  { page: "consent", label: "Cookie Consent Banner", path: "/", shared: true },
];

// Deliberate allowlist: catalogue strings for record data and hidden features
// stay with their dedicated editor or existing fallback.
const namespaces = {
  about: ["about"],
  "director-message": ["directorMessage"],
  facilities: ["facilities"],
  partnerships: ["partnerships"],
  testimonials: ["testimonialsPage"],
  "vision-mission": ["visionMission"],
  services: ["services"],
  "implants-comparison": ["implantsComparison"],
  pricing: ["pricing"],
  team: ["team", "doctorGrid"],
  technology: ["technology", "technologyDetail"],
  international: ["international", "checklistForm"],
  "clinical-results": ["clinicalResults", "clinicalResultsGrid", "caseDetail"],
  blog: ["blogIndex"],
  community: ["communityPage", "communityDetail", "communityGallery"],
  "dentist-talks": ["dentistTalks"],
  news: ["newsPage", "newsDetail"],
  publications: ["publications"],
  careers: ["careers", "careersDetail"],
  contact: ["contact", "contactForm"],
  "branch-pages": ["branchDetail"],
  navigation: ["nav", "header", "mobileNav", "languageSwitcher", "floatingContact"],
  footer: ["footer"],
  home: ["homeHero.scrollAriaLabel", "heroSlideshow", "homeHighlights", "homeTestimonials"],
  faq: ["faqPage"],
  "price-comparison": ["pricing.comparison"],
  interface: ["notFound", "errorPage", "datePicker", "zoomableImage", "blocks"],
  ...Object.fromEntries(legal.map(([page, , , namespace]) => [page, [namespace]])),
  consent: ["consent"],
};

const excluded = [
  "about.stat", "facilities.stats", "team.stat.doctors", "team.stat.yearsExp", "team.stat.branches",
  "pricing.comparison", "pricing.ausAvg", "pricing.compareLink",
  "pricing.comparison.rows", "pricing.comparison.fallbackExchangeRate", "pricing.comparison.sourceNote",
  "implantsComparison.prices", "dentistTalks.items", "publications.items", "testimonialsPage.video.items",
  "faqPage.staticFaqs",
];

function valueAt(messages, key) {
  return key.split(".").reduce((value, part) => value?.[part], messages);
}

function textLeaves(value, prefix) {
  if (typeof value === "string") return [prefix];
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, child]) => textLeaves(child, prefix + "." + key));
}

function fieldLabel(key, page) {
  const parts = key.split(".");
  const isMultipleNamespaces = namespaces[page].length > 1;
  return (isMultipleNamespaces ? parts : parts.slice(1))
    .map(part => part.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replaceAll("_", " "))
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" / ");
}

function defaultsFor(key, shared) {
  const defaults = Object.fromEntries(Object.entries(catalogues).map(([locale, messages]) => [
    locale, valueAt(shared ? catalogues.en : messages, key) ?? valueAt(catalogues.en, key),
  ]));
  if (Object.values(defaults).some(value => typeof value !== "string")) {
    throw new Error("Expected string catalogue values for " + key);
  }
  return defaults;
}

const pages = new Map(registry.map(page => [page.page, page]));
for (const page of newPages) {
  if (!pages.has(page.page)) pages.set(page.page, { ...page, fields: [] });
}

const seen = new Set();
for (const page of pages.values()) {
  for (const field of page.fields) {
    if (seen.has(field.key)) throw new Error("Duplicate owner for " + field.key);
    seen.add(field.key);
    if (typeof valueAt(catalogues.en, field.key) === "string") {
      field.defaults = defaultsFor(field.key, page.shared);
    }
  }
}

function add(page, field) {
  if (seen.has(field.key)) return;
  const owner = pages.get(page);
  if (!owner) throw new Error("Registry page missing: " + page);
  owner.fields.push(field);
  seen.add(field.key);
}

for (const [page, paths] of Object.entries(namespaces)) {
  for (const path of paths) {
    for (const key of textLeaves(valueAt(catalogues.en, path), path)) {
      if (excluded.some(exclusion => (
        (key === exclusion || key.startsWith(exclusion + ".")) &&
        !(page === "price-comparison" && exclusion === "pricing.comparison")
      ))) continue;
      const defaults = defaultsFor(key, pages.get(page).shared);
      add(page, { key, label: fieldLabel(key, page), english: defaults.en, defaults });
    }
  }
}

const fixedField = (key, label, english) => ({ key, label, english, defaults: { en: english, kh: english, cn: english } });
add("pricing", fixedField("pricing.stat.savingsValue", "Stat / Savings Value", "40–70%"));
for (const [page, title, , namespace, description] of legal) {
  add(page, fixedField(namespace + ".meta.title", "Page title for search and sharing", title + " | Roomchang Dental Hospital"));
  add(page, fixedField(namespace + ".meta.description", "Page description for search and sharing", description));
}

// Keep the descriptor owner authoritative if it changes and the generator runs again.
for (const descriptor of [readJson("../src/lib/site-settings-fields.json"), readJson("../src/lib/warranty-fields.json"), readJson("../src/lib/announcement-fields.json")]) {
  const existing = pages.get(descriptor.page);
  for (const field of existing?.fields ?? []) seen.delete(field.key);
  pages.set(descriptor.page, { ...descriptor, fields: [] });
  for (const field of descriptor.fields) {
    if (seen.has(field.key)) throw new Error("Duplicate owner for " + field.key);
    add(descriptor.page, field);
  }
  for (const field of existing?.fields ?? []) add(descriptor.page, field);
}

const check = process.argv.includes("--check");
const cmsDirIndex = process.argv.indexOf("--cms");
const cmsDir = cmsDirIndex < 0 ? undefined : process.argv[cmsDirIndex + 1];
if (cmsDirIndex >= 0 && !cmsDir) throw new Error("Provide the CMS worktree path after --cms.");

function sync(path, value) {
  if (check) {
    if (readFileSync(path, "utf8") !== value) throw new Error("Website Text generated file needs syncing: " + path);
  } else {
    writeFileSync(path, value);
  }
}

const output = JSON.stringify([...pages.values()], null, 2) + "\n";
sync(registryUrl, output);
if (cmsDir) {
  sync(resolve(cmsDir, "src/lib/website-text-registry.json"), output);
  sync(resolve(cmsDir, "src/lib/website-text-urls.ts"), readFileSync(new URL("../src/lib/website-text-urls.ts", import.meta.url), "utf8"));
}
