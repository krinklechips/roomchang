import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import km from "../../messages/km.json";
import zh from "../../messages/zh.json";
import { announcementFromMessages, ANNOUNCEMENT_DEFAULTS } from "../lib/announcement";
import registry from "../lib/website-text-registry.json";
import requestConfig from "./request";

const state = vi.hoisted(() => ({
  draft: false,
  publications: false,
  getLocale: vi.fn(async () => { throw new Error("Recursive locale resolution"); }),
  draftMode: vi.fn(),
  headers: vi.fn(),
  cacheCall: vi.fn(),
}));
vi.mock("next-intl/server", () => ({
  getRequestConfig: (config: unknown) => config,
  getLocale: state.getLocale,
}));
vi.mock("next/headers", () => ({
  draftMode: state.draftMode,
  headers: state.headers,
}));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (locale: string) => unknown, _keys: string[], options: object) => (locale: string) => {
    state.cacheCall(locale, options);
    return fn(locale);
  },
}));

const catalogues = { en, kh: km, cn: zh };
const configure = (locale: string | undefined) => requestConfig({ requestLocale: Promise.resolve(locale) });
const response = (docs: unknown) => ({ ok: true, json: async () => ({ docs, hasNextPage: false }) });
const doc = (page: string, copy: unknown, id = 1) => ({ id, page, copy });
const valueAt = (messages: unknown, key: string): unknown => key.split(".").reduce<unknown>(
  (value, part) => (value as Record<string, unknown> | undefined)?.[part], messages,
);
const originalNamespaces = (messages: unknown, locale: keyof typeof catalogues) => {
  const original = structuredClone(messages as Record<string, unknown>);
  delete original.siteSettings;
  for (const field of Object.keys(ANNOUNCEMENT_DEFAULTS)) {
    delete (original.announcement as Record<string, unknown>)[field];
  }
  delete original.warrantyPage;
  delete (original.pricing as { stat: Record<string, unknown> }).stat.savingsValue;
  for (const namespace of ["privacyPolicy", "termsOfService", "cookiePolicy", "disclaimer", "bookingPolicy"]) {
    delete (original[namespace] as Record<string, unknown>).meta;
  }
  // The banner already used English directly, even in Khmer and Chinese.
  expect(original.consent).toEqual(en.consent);
  return { ...original, consent: catalogues[locale].consent };
};

beforeEach(() => {
  state.draft = false;
  state.publications = false;
  state.cacheCall.mockClear();
  state.getLocale.mockClear();
  state.draftMode.mockReset().mockImplementation(async () => ({ isEnabled: state.draft }));
  state.headers.mockReset().mockImplementation(async () => new Headers(state.publications ? { "x-roomchang-publications": "1" } : {}));
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
  vi.stubEnv("PAYLOAD_PREVIEW_API_KEY", "preview-test-key");
});
afterEach(() => { vi.unstubAllEnvs(); });

describe.each(["en", "kh", "cn"] as const)("Website Text request in %s", locale => {
  it("refreshes released production copy without request-only APIs during static regeneration", async () => {
    vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
    const bailout = Object.assign(new Error("headers() is unavailable during static regeneration"), { digest: "DYNAMIC_SERVER_USAGE" });
    state.headers.mockRejectedValue(bailout);
    state.draftMode.mockRejectedValue(bailout);
    const fetcher = vi.fn().mockResolvedValue(response([doc("navigation", { "nav.home": `Released ${locale}` })]));
    vi.stubGlobal("fetch", fetcher);

    const config = await configure(locale);
    expect(valueAt(config.messages, "nav.home")).toBe(`Released ${locale}`);
    expect(config.locale).toBe(locale);
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/production-content/website-text");
    expect(url.searchParams.get("locale")).toBe(locale);
    expect(url.searchParams.get("draft")).toBe("false");
    expect(fetcher.mock.calls[0][1].headers).toBeUndefined();
    expect(state.headers).not.toHaveBeenCalled();
    expect(state.draftMode).not.toHaveBeenCalled();
    expect(state.getLocale).not.toHaveBeenCalled();
  });

  it.each([false, true])("uses explicit URL locale and authorized draft=%s without getLocale", async draft => {
    state.draft = draft;
    const fetcher = vi.fn().mockResolvedValue(response([doc("about", { "about.hero.heading": `${locale} heading` })]));
    vi.stubGlobal("fetch", fetcher);

    const config = await configure(locale);
    expect(valueAt(config.messages, "about.hero.heading")).toBe(`${locale} heading`);
    expect(config.locale).toBe(locale);
    expect(state.getLocale).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(locale === "en" ? 1 : 2);
    const [input, init] = fetcher.mock.calls[0] as [string, RequestInit];
    const url = new URL(input);
    expect(url.pathname).toBe("/api/website-text");
    expect(url.searchParams.get("locale")).toBe(locale);
    expect(url.searchParams.get("fallback-locale")).toBe("none");
    expect(url.searchParams.get("sort")).toBe("id");
    expect(url.searchParams.get("depth")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("200");
    expect(url.searchParams.get("draft")).toBe(draft ? "true" : null);
    expect(init.headers).toEqual(draft ? { Authorization: "users API-Key preview-test-key" } : undefined);
    expect(init.cache).toBe("no-store");
    expect(state.cacheCall).not.toHaveBeenCalled();
  });

  it("caches the public Publications copy, preserving separate uncached preview and locale fallback", async () => {
    state.publications = true;
    const fetcher = vi.fn().mockResolvedValue(response([
      { ...doc("navigation", { "nav.aboutRoomchang": `Published ${locale}` }), _status: "published" },
      { ...doc("footer", { "footer.tagline": "Preview only" }, 2), _status: "draft" },
    ]));
    vi.stubGlobal("fetch", fetcher);
    const config = await configure(locale);
    expect(valueAt(config.messages, "nav.aboutRoomchang")).toBe(`Published ${locale}`);
    expect(valueAt(config.messages, "footer.tagline")).toBe(valueAt(catalogues[locale], "footer.tagline"));
    expect(state.cacheCall.mock.calls.map(([language]) => language)).toEqual(locale === "en" ? ["en"] : [locale, "en"]);
    expect(state.cacheCall).toHaveBeenCalledWith(locale, { revalidate: 60, tags: ["roomchang:publications"] });
    expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("draft")).toBe("false");
    expect(fetcher.mock.calls[0][1].headers).toBeUndefined();

    state.draft = true;
    expect(valueAt((await configure(locale)).messages, "footer.tagline")).toBe("Preview only");
    expect(state.cacheCall).toHaveBeenCalledTimes(locale === "en" ? 1 : 2);
    expect(fetcher.mock.calls[locale === "en" ? 1 : 2][1].headers).toEqual({ Authorization: "users API-Key preview-test-key" });
  });

  it("overlays every registered key without mutating any imported catalogue", async () => {
    const before = structuredClone(catalogues);
    const fields = (page: (typeof registry)[number]) => page.fields.filter(
      field => !("kind" in field) || field.kind === "text",
    );
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      const language = new URL(input).searchParams.get("locale");
      return response(registry.map((page, index) => doc(
        page.page, Object.fromEntries(fields(page).map(field => [field.key, `${field.english} [${language}]`])), index + 1,
      )));
    }));

    const { messages } = await configure(locale);
    for (const page of registry) {
      const language = "shared" in page && page.shared ? "en" : locale;
      for (const field of fields(page)) {
        expect(valueAt(messages, field.key), field.key).toBe(`${field.english} [${language}]`);
      }
    }
    expect(catalogues).toEqual(before);
    expect(valueAt(messages, "homeHero.title")).toEqual(valueAt(catalogues[locale], "homeHero.title"));
  });

  it("retains this locale's bundled copy for absent keys and null localized copy", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("about", null)])));
    expect(originalNamespaces((await configure(locale)).messages, locale)).toEqual(catalogues[locale]);
  });
});

it("clears plain copy and argument-bearing copy with explicit empty strings", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([
    doc("navigation", { "nav.dentures": "" }),
    doc("footer", { "footer.copyright": "", "footer.tagline": "" }, 2),
  ])));
  expect((await configure("en")).messages).toMatchObject({ nav: { dentures: "" }, footer: { copyright: "", tagline: "" } });
});

it("ignores unknown pages, wrong-page keys, native content and prototype keys", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([
    doc("unknown", { "about.hero.heading": "Wrong page" }),
    doc("__proto__", { "nav.home": "Wrong page" }, 2),
    doc("about", JSON.parse('{"about.hero.heading":"Allowed","nav.home":"Wrong owner","homeHero.title":"Native","about.timeline.title":"Native","about.hero.heading.extra":"Unknown","__proto__.polluted":"Bad","constructor.prototype.polluted":"Bad","about.__proto__.polluted":"Bad"}'), 3),
  ])));
  const { messages } = await configure("en");
  expect(originalNamespaces(messages, "en")).toEqual({ ...en, about: { ...en.about, hero: { ...en.about.hero, heading: "Allowed" } } });
  expect(Object.prototype).not.toHaveProperty("polluted");
});

it.each([null, false, 2, "copy", [], ["copy"], { en: { "about.hero.heading": "Wrong shape" } }, { "about.hero.heading": 7 }])(
  "ignores malformed localized copy %j", async copy => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("about", copy)])));
    expect(originalNamespaces((await configure("en")).messages, "en")).toEqual(en);
  },
);

it("ignores malformed documents and inherited copy entries", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([
    null, false, "about", [], {}, { page: 7, copy: {} },
    doc("about", Object.create({ "about.hero.heading": "Inherited" })),
  ])));
  expect(originalNamespaces((await configure("en")).messages, "en")).toEqual(en);
});

it.each([false, true])("ignores every ambiguous duplicate page, including malformed duplicate copy=%s", async malformed => {
  const duplicates = [doc("about", { "about.hero.heading": "First" }), doc("about", malformed ? null : { "about.hero.heading": "Second" }, 2)];
  for (const docs of [duplicates, [...duplicates].reverse()]) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([...docs, doc("footer", { "footer.tagline": "Unambiguous" }, 3)])));
    expect(originalNamespaces((await configure("en")).messages, "en")).toEqual({ ...en, footer: { ...en.footer, tagline: "Unambiguous" } });
  }
});

it.each([
  "Unclosed {year", "Missing argument", "Wrong {name}", "Extra {year} {extra}",
  "'{year}'", "{year, number}", "{year, date}", "{year, time}",
  "{year, plural, one {One} other {Many}}", "{year, select, other {Text}}",
  "<b>{year}</b>", "<b>{year}</i>", "{year, select, other {{nested}}}",
])("rejects incompatible or invalid ICU: %s", async copy => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("footer", { "footer.copyright": copy, "footer.tagline": "Valid sibling" })])));
  expect((await configure("en")).messages).toMatchObject({ footer: { copyright: en.footer.copyright, tagline: "Valid sibling" } });
});

it("preserves valid ICU arguments and interpolation for both registered templates", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([
    doc("footer", { "footer.copyright": "Roomchang {year}" }),
    doc("branch-pages", { "branchDetail.map.title": "Location: {name}" }, 2),
  ])));
  const { messages } = await configure("en");
  const t = createTranslator({ locale: "en", messages: messages as typeof en });
  expect(t("footer.copyright", { year: 2026 })).toBe("Roomchang 2026");
  expect(t("branchDetail.map.title", { name: "Branch" })).toBe("Location: Branch");
});

it.each(["argument {unexpected}", "<strong>Unexpected tag</strong>"])("rejects new ICU requirements on plain copy: %s", async text => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("about", { "about.hero.heading": text })])));
  expect(originalNamespaces((await configure("en")).messages, "en")).toEqual(en);
});

it.each([
  { ok: false, status: 503 },
  { ok: true, json: async () => ({ error: "Invalid envelope" }) },
  { ok: true, json: async () => { throw new SyntaxError("Invalid JSON"); } },
])("falls back only the optional overlay on an unavailable or invalid response %#", async result => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(result));
  expect(originalNamespaces((await configure("kh")).messages, "kh")).toEqual(km);
});

it("falls back the optional overlay on a network outage", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  expect(originalNamespaces((await configure("cn")).messages, "cn")).toEqual(zh);
});

it("preserves Next.js rendering control-flow errors", async () => {
  const bailout = Object.assign(new Error("Dynamic rendering required"), { digest: "DYNAMIC_SERVER_USAGE" });
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(bailout));
  await expect(configure("en")).rejects.toBe(bailout);
});

it.each([undefined, "supabase"])("leaves non-Payload mode %s entirely untouched", async source => {
  vi.stubEnv("CONTENT_SOURCE", source);
  const fetcher = vi.fn().mockRejectedValue(new Error("Must not read CMS"));
  vi.stubGlobal("fetch", fetcher);
  expect(originalNamespaces((await configure("cn")).messages, "cn")).toEqual(zh);
  expect(fetcher).not.toHaveBeenCalled();
  expect(state.draftMode).not.toHaveBeenCalled();
  expect(state.getLocale).not.toHaveBeenCalled();
});

it.each([undefined, "invalid"])("uses the configured default for invalid URL locale %s", async locale => {
  const fetcher = vi.fn().mockResolvedValue(response([]));
  vi.stubGlobal("fetch", fetcher);
  const config = await configure(locale);
  expect(config.locale).toBe("en");
  expect(originalNamespaces(config.messages, "en")).toEqual(en);
  expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("locale")).toBe("en");
  expect(state.getLocale).not.toHaveBeenCalled();
});

it.each(["en", "kh", "cn"] as const)("keeps the pricing statistic and English consent defaults in %s", async locale => {
  vi.stubEnv("CONTENT_SOURCE", "supabase");
  const { messages } = await configure(locale);
  expect(valueAt(messages, "pricing.stat.savingsValue")).toBe("40–70%");
  expect(valueAt(messages, "consent")).toEqual(en.consent);
});

it("exposes all 22 current pricing keys and the savings statistic as strings", () => {
  const expected = [
    "meta.title", "meta.description", "stat.vsAusUk", "stat.hiddenFees", "stat.hiddenFeesValue",
    "hero.eyebrow", "hero.heading", "hero.body", "hero.ctaPrimary", "hero.ctaSecondary",
    "hero.consultationNote", "itemCount", "free", "consultationHeading",
    "consultationDisclaimer", "internationalCompareNote", "internationalCompareLink",
    "cta.heading", "cta.body", "cta.button", "warrantyNote", "warrantyLink", "stat.savingsValue",
  ].map(key => "pricing." + key);
  expect(registry.find(page => page.page === "pricing")?.fields.map(field => field.key)).toEqual(expect.arrayContaining(expected));
  expect(expected).toHaveLength(23);
});

it.each(["kh", "cn"] as const)("uses English shared records with %s navigation, including legacy duplicate locale rows", async locale => {
  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    const language = new URL(input).searchParams.get("locale");
    return response([
      doc("navigation", { "nav.home": "First " + language }),
      doc("privacy-policy", { "privacyPolicy.title": "Policy " + language }, 2),
      doc("consent", { "consent.title": "Consent " + language }, 3),
      doc("warranty", { "warranty.terms": { sequence: ["structured"] } }, 4),
      ...(language === "en" ? [] : [doc("consent", { "consent.title": "Duplicate " + language }, 5)]),
    ]);
  }));

  const { messages } = await configure(locale);
  expect(valueAt(messages, "nav.home")).toBe("First " + locale);
  expect(valueAt(messages, "privacyPolicy.title")).toBe("Policy en");
  expect(valueAt(messages, "consent.title")).toBe("Consent en");
  expect(valueAt(messages, "warranty.terms")).toBeUndefined();
});

it("keeps working localized copy if the independent English overlay is unavailable", async () => {
  vi.stubGlobal("fetch", vi.fn(async (input: string) => (
    new URL(input).searchParams.get("locale") === "en"
      ? { ok: false, status: 503 }
      : response([doc("navigation", { "nav.home": "Localized navigation" })])
  )));
  const { messages } = await configure("kh");
  expect(valueAt(messages, "nav.home")).toBe("Localized navigation");
  expect(valueAt(messages, "consent.title")).toBe(en.consent.title);
});

it("ignores unsafe setting URLs without dropping valid sibling fields", async () => {
  const settings = registry.find(page => page.page === "site-settings");
  expect(settings).toBeDefined();
  const imageKey = settings!.fields.find(field => "kind" in field && field.kind === "image")!.key;
  const linkKey = settings!.fields.find(field => "kind" in field && field.kind === "link" && "schemes" in field && Array.isArray(field.schemes) && field.schemes.includes("https"))!.key;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("site-settings", {
    [imageKey]: "https://unapproved.example/unsafe.png",
    [linkKey]: "https://example.com/allowed?source=CMS",
  })])));
  const { messages } = await configure("en");
  expect(valueAt(messages, imageKey)).toBe(settings!.fields.find(field => field.key === imageKey)!.english);
  expect(valueAt(messages, linkKey)).toBe("https://example.com/allowed?source=CMS");
});

it.each([
  ["合计 {count} 项疗程", "合计 3 项疗程"],
  ["{count, plural, one {# legacy treatment} other {# legacy treatments}}", "3 legacy treatments"],
  ["合计 {total} 项疗程", "3项治疗"],
  ["合计 {count, number} 项疗程", "3项治疗"],
])("renders compatible Chinese pricing count copy and rejects actual placeholder changes: %s", async (copy, expected) => {
  vi.stubGlobal("fetch", vi.fn(async (input: string) => response(
    new URL(input).searchParams.get("locale") === "cn"
      ? [doc("pricing", { "pricing.itemCount": copy })]
      : [],
  )));
  const { messages } = await configure("cn");
  const t = createTranslator({ locale: "zh", messages: messages as typeof zh });
  expect(t("pricing.itemCount", { count: 3 })).toBe(expected);
});

it("loads the shared announcement from released English copy without a separate CMS lookup", async () => {
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  const fetcher = vi.fn(async (input: string) => {
    const url = new URL(input);
    return response([doc("announcement", {
      "announcement.enabled": url.searchParams.get("locale") === "en" ? "true" : "false",
      "announcement.imageUrl": "/brand/announcement.jpg",
      "announcement.imageAlt": "Happy New Year from Roomchang.",
    })]);
  });
  vi.stubGlobal("fetch", fetcher);

  const { messages } = await configure("kh");
  expect(announcementFromMessages(messages as Record<string, unknown>)).toEqual({
    ...km.announcement,
    imageUrl: "/brand/announcement.jpg",
    imageAlt: "Happy New Year from Roomchang.",
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  for (const [input] of fetcher.mock.calls) {
    const url = new URL(input);
    expect(url.pathname).toBe("/api/production-content/website-text");
    expect(url.searchParams.get("draft")).toBe("false");
  }
});

it.each([
  {},
  { "announcement.enabled": "false" },
  { "announcement.enabled": "on" },
  { "announcement.imageUrl": "https://outside.example/announcement.jpg" },
  { "announcement.imageAlt": " " },
])("keeps the announcement hidden when published copy is absent or incomplete (%o)", async overrides => {
  const copy = {
    "announcement.enabled": "true",
    "announcement.imageUrl": "/brand/announcement.jpg",
    "announcement.imageAlt": "Happy New Year from Roomchang.",
    ...overrides,
  };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(
    Object.keys(overrides).length ? [doc("announcement", copy)] : [],
  )));
  expect(announcementFromMessages((await configure("en")).messages as Record<string, unknown>)).toBeUndefined();
});
