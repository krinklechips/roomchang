import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import km from "../../messages/km.json";
import zh from "../../messages/zh.json";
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
  (value, part) => (value as Record<string, unknown>)[part], messages,
);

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
    expect(fetcher).toHaveBeenCalledTimes(1);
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
    expect(state.cacheCall).toHaveBeenCalledExactlyOnceWith(locale, { revalidate: 60, tags: ["roomchang:publications"] });
    expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("draft")).toBe("false");
    expect(fetcher.mock.calls[0][1].headers).toBeUndefined();

    state.draft = true;
    expect(valueAt((await configure(locale)).messages, "footer.tagline")).toBe("Preview only");
    expect(state.cacheCall).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[1][1].headers).toEqual({ Authorization: "users API-Key preview-test-key" });
  });

  it("overlays every registered key without mutating any imported catalogue", async () => {
    const before = structuredClone(catalogues);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(registry.map((page, index) => doc(
      page.page, Object.fromEntries(page.fields.map(field => [field.key, `${field.english} [${locale}]`])), index + 1,
    )))));

    const { messages } = await configure(locale);
    for (const page of registry) {
      for (const field of page.fields) expect(valueAt(messages, field.key)).toBe(`${field.english} [${locale}]`);
    }
    expect(catalogues).toEqual(before);
    expect(valueAt(messages, "homeHero.title")).toEqual(valueAt(catalogues[locale], "homeHero.title"));
  });

  it("retains this locale's bundled copy for absent keys and null localized copy", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("about", null)])));
    expect((await configure(locale)).messages).toEqual(catalogues[locale]);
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
  expect(messages).toEqual({ ...en, about: { ...en.about, hero: { ...en.about.hero, heading: "Allowed" } } });
  expect(Object.prototype).not.toHaveProperty("polluted");
});

it.each([null, false, 2, "copy", [], ["copy"], { en: { "about.hero.heading": "Wrong shape" } }, { "about.hero.heading": 7 }])(
  "ignores malformed localized copy %j", async copy => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([doc("about", copy)])));
    expect((await configure("en")).messages).toEqual(en);
  },
);

it("ignores malformed documents and inherited copy entries", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([
    null, false, "about", [], {}, { page: 7, copy: {} },
    doc("about", Object.create({ "about.hero.heading": "Inherited" })),
  ])));
  expect((await configure("en")).messages).toEqual(en);
});

it.each([false, true])("ignores every ambiguous duplicate page, including malformed duplicate copy=%s", async malformed => {
  const duplicates = [doc("about", { "about.hero.heading": "First" }), doc("about", malformed ? null : { "about.hero.heading": "Second" }, 2)];
  for (const docs of [duplicates, [...duplicates].reverse()]) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response([...docs, doc("footer", { "footer.tagline": "Unambiguous" }, 3)])));
    expect((await configure("en")).messages).toEqual({ ...en, footer: { ...en.footer, tagline: "Unambiguous" } });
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
  expect((await configure("en")).messages).toEqual(en);
});

it.each([
  { ok: false, status: 503 },
  { ok: true, json: async () => ({ error: "Invalid envelope" }) },
  { ok: true, json: async () => { throw new SyntaxError("Invalid JSON"); } },
])("falls back only the optional overlay on an unavailable or invalid response %#", async result => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(result));
  expect((await configure("kh")).messages).toEqual(km);
});

it("falls back the optional overlay on a network outage", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  expect((await configure("cn")).messages).toEqual(zh);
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
  expect((await configure("cn")).messages).toBe(zh);
  expect(fetcher).not.toHaveBeenCalled();
  expect(state.draftMode).not.toHaveBeenCalled();
  expect(state.getLocale).not.toHaveBeenCalled();
});

it.each([undefined, "invalid"])("uses the configured default for invalid URL locale %s", async locale => {
  const fetcher = vi.fn().mockResolvedValue(response([]));
  vi.stubGlobal("fetch", fetcher);
  const config = await configure(locale);
  expect(config.locale).toBe("en");
  expect(config.messages).toEqual(en);
  expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("locale")).toBe("en");
  expect(state.getLocale).not.toHaveBeenCalled();
});
