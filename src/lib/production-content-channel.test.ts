import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ locale: "en", preview: false }));
vi.mock("next-intl/server", () => ({ getLocale: async () => state.locale }));
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: state.preview }) }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

import { getPayloadDoctorDepartments, getPayloadDoctors, getPayloadServices, getPayloadTechnologyMenu, getPublishedPayloadDoctorNames, getPayloadPublications } from "./payload-source";
import { getPublishedPayloadPaths } from "./payload-discovery";

beforeEach(() => {
  state.locale = "en";
  state.preview = false;
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  vi.stubEnv("PAYLOAD_API_URL", "https://roomchang.serviettelab.com");
  vi.stubEnv("PAYLOAD_PREVIEW_API_KEY", "private-preview-key");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ docs: [], hasNextPage: false })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("production release read boundary", () => {
  it.each(["en", "kh", "cn"])("reads released %s records with a bounded public cache", async (locale) => {
    state.locale = locale;
    await getPayloadServices();
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/production-content/services");
    expect(url.searchParams.get("locale")).toBe(locale);
    expect(url.searchParams.get("draft")).toBe("false");
    expect(options).toMatchObject({ cache: "force-cache", next: { revalidate: 60, tags: ["roomchang:released:services"] } });
    expect(options?.headers).toBeUndefined();
  });

  it("never forwards a draft cookie or preview credential into production reads", async () => {
    state.preview = true;
    await getPayloadServices();
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    expect(new URL(String(input)).pathname).toBe("/api/production-content/services");
    expect(new URL(String(input)).searchParams.get("draft")).toBe("false");
    expect(options?.headers).toBeUndefined();
  });

  it("keeps the existing authenticated preview API separate", async () => {
    vi.stubEnv("CMS_CONTENT_CHANNEL", "preview");
    state.preview = true;
    await getPayloadServices();
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    expect(new URL(String(input)).pathname).toBe("/api/services");
    expect(new URL(String(input)).searchParams.get("draft")).toBe("true");
    expect(options).toMatchObject({ cache: "no-store", headers: { Authorization: "users API-Key private-preview-key" } });
  });

  it("validates appointments against the fresh released doctor directory", async () => {
    await getPublishedPayloadDoctorNames();
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    expect(new URL(String(input)).pathname).toBe("/api/production-content/doctors");
    expect(new URL(String(input)).searchParams.get("locale")).toBe("all");
    expect(options?.cache).toBe("no-store");
    expect(options?.headers).toBeUndefined();
  });

  it("loads ordered localized departments using their own production cache tag", async () => {
    state.locale = "cn";
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ docs: [{ id: 9, name: "牙髓治疗", order: 2 }] }));
    expect(await getPayloadDoctorDepartments()).toEqual([{ id: "9", name: "牙髓治疗", order: 2 }]);
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/production-content/doctor-departments");
    expect(url.searchParams.get("locale")).toBe("cn");
    expect(url.searchParams.get("sort")).toBe("order,id");
    expect(options?.next?.tags).toEqual(["roomchang:released:doctor-departments"]);
  });

  it("only adds valid opted-in Technology links from the requested production locale", async () => {
    state.preview = true;
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ docs: [
      { id: 1, name: " New Scanner ", slug: "new-scanner", showInTechnologyMenu: true },
      { id: 2, name: "Consent only", slug: "consent-only" },
      { id: 3, name: "Invalid path", slug: "../services", showInTechnologyMenu: true },
      { id: 4, name: null, slug: "untranslated", showInTechnologyMenu: true },
    ] }));

    expect(await getPayloadTechnologyMenu("kh")).toEqual([
      { href: "/technology/new-scanner", label: "New Scanner" },
    ]);

    const [input, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/production-content/technology");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      locale: "kh", draft: "false", view: "technology-menu", "fallback-locale": "none",
      "where[showInTechnologyMenu][equals]": "true", sort: "order,id", depth: "0",
    });
    expect(options).toMatchObject({ cache: "force-cache", next: { tags: ["roomchang:released:technology"] } });
    expect(options?.headers).toBeUndefined();
  });

  it("reads only published sandbox menu fields and retains the built-in menu if the CMS is unavailable", async () => {
    vi.stubEnv("CMS_CONTENT_CHANNEL", "preview");
    state.preview = true;
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 400 }));
    await expect(getPayloadTechnologyMenu("en")).resolves.toEqual([]);

    const [input, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/technology");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      draft: "false", "fallback-locale": "none", "select[name]": "true", "select[slug]": "true",
      "select[showInTechnologyMenu]": "true", "where[showInTechnologyMenu][equals]": "true",
    });
    expect(options?.headers).toBeUndefined();
  });

  it("keeps legacy doctor department codes while mapping both relationship shapes", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ docs: [
      { id: 3, name: "First", department: "GENERAL", doctorDepartment: 9 },
      { id: 4, name: "Second", department: "DIRECTOR", doctorDepartment: { id: 8, name: "Draft name" } },
      { id: 5, name: "Third", department: "GENERAL" },
    ] }));
    expect((await getPayloadDoctors()).map(({ department, doctorDepartmentId }) => [department, doctorDepartmentId]))
      .toEqual([["GENERAL", "9"], ["DIRECTOR", "8"], ["GENERAL", undefined]]);
  });

  it("supports older CMS deployments without hiding real department read failures", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json({ errors: [{ message: "An unknown error occurred." }] }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ errors: [{ message: "Invalid sort." }] }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({}, { status: 503 }));
    await expect(getPayloadDoctorDepartments()).resolves.toEqual([]);
    await expect(getPayloadDoctorDepartments()).rejects.toThrow("CMS content unavailable for doctor-departments (400).");
    await expect(getPayloadDoctorDepartments()).rejects.toThrow("CMS content unavailable for doctor-departments (503).");

    vi.stubEnv("CMS_CONTENT_CHANNEL", "preview");
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ message: 'Route not found "/api/doctor-departments"' }, { status: 404 }));
    await expect(getPayloadDoctorDepartments()).resolves.toEqual([]);
  });

  it("does not nest a fetch cache inside the existing Publications cache", async () => {
    await getPayloadPublications({ cachePublished: true });
    expect(vi.mocked(fetch).mock.calls[0][1]?.cache).toBe("no-store");
    expect(new URL(String(vi.mocked(fetch).mock.calls[0][0])).pathname).toBe("/api/production-content/publications");
  });

  it("discovers sitemap routes from released records, never preview records", async () => {
    await getPublishedPayloadPaths();
    expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(0);
    for (const [input, options] of vi.mocked(fetch).mock.calls) {
      expect(new URL(String(input)).pathname).toMatch(/^\/api\/production-content\//);
      expect(options?.headers).toBeUndefined();
    }
  });
});
