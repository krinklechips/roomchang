import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { warrantyTermsFixture } from "@/test/warranty-fixture";
import { getWarrantyTerms } from "./data";

const state = vi.hoisted(() => ({
  draft: false,
  getLocale: vi.fn(async () => "cn"),
  from: vi.fn(),
  legacy: vi.fn(),
}));
vi.mock("next-intl/server", () => ({ getLocale: state.getLocale }));
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: state.draft }) }));
vi.mock("./supabase", () => ({ supabase: { from: state.from } }));
vi.mock("./supabase-server", () => ({ supabaseServer: {} }));

const cmsDocument = (value: unknown) => ({ id: 1, page: "warranty", copy: { "warranty.terms": value } });
const serveCms = (...docs: unknown[]) => vi.stubGlobal("fetch", vi.fn(async () => Response.json({ docs })));

beforeEach(() => {
  vi.clearAllMocks();
  state.draft = false;
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
  vi.stubEnv("PAYLOAD_PREVIEW_API_KEY", "fixture-preview-key");
  const legacyQuery = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(), maybeSingle: state.legacy,
  };
  state.from.mockReturnValue(legacyQuery);
  state.legacy.mockResolvedValue({
    data: { intro: "Legacy warranty fixture", coverage_rows: warrantyTermsFixture.coverageRows, contact_email: "legacy@example.test" },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("warranty source", () => {
  it("reads only the English frozen release even with a draft cookie", async () => {
    state.draft = true;
    serveCms(cmsDocument(warrantyTermsFixture));
    expect(await getWarrantyTerms()).toEqual(warrantyTermsFixture);
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/production-content/website-text");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      locale: "en", draft: "false", "fallback-locale": "none", "where[page][equals]": "warranty",
    });
    expect(options).toMatchObject({ cache: "force-cache", next: { revalidate: 900, tags: ["roomchang:released:website-text"] } });
    expect(options?.headers).toBeUndefined();
    expect(state.getLocale).not.toHaveBeenCalled();
    expect(state.from).not.toHaveBeenCalled();
  });

  it.each([false, true])("uses the sandbox channel with draft mode %s", async (draft) => {
    vi.stubEnv("CMS_CONTENT_CHANNEL", "preview");
    state.draft = draft;
    serveCms(cmsDocument(warrantyTermsFixture));
    expect(await getWarrantyTerms()).toEqual(warrantyTermsFixture);
    const [input, options] = vi.mocked(fetch).mock.calls[0];
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/website-text");
    expect(url.searchParams.get("draft") ?? "false").toBe(String(draft));
    expect(options?.cache).toBe("no-store");
    expect(options?.headers).toEqual(draft ? { Authorization: "users API-Key fixture-preview-key" } : undefined);
  });

  it("uses the original legacy mapper for an absent CMS release", async () => {
    serveCms();
    expect(await getWarrantyTerms()).toEqual({
      intro: "Legacy warranty fixture", coverageRows: warrantyTermsFixture.coverageRows, covered: [], notCovered: [],
      validityConditions: [], validityNote: null, postWarrantyIntro: null, postWarrantyBenefit: null,
      postWarrantyTerms: [], limitationOfLiability: null, nonTransferability: null, clinicalAssessment: null,
      contactEmail: "legacy@example.test", contactWebsite: null, contactPhone: null, discrepancyNote: null,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(state.from).toHaveBeenCalledWith("warranty_terms");
  });

  it("keeps legacy reads when Payload is disabled", async () => {
    vi.stubEnv("CONTENT_SOURCE", "supabase");
    expect(await getWarrantyTerms()).toMatchObject({ intro: "Legacy warranty fixture" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps intentionally unavailable terms unavailable", async () => {
    serveCms(cmsDocument(null));
    expect(await getWarrantyTerms()).toBeNull();
    expect(state.from).not.toHaveBeenCalled();
  });

  it.each([
    ["missing terms", { id: 1, page: "warranty", copy: {} }],
    ["invalid terms", cmsDocument({ coverageRows: "invalid" })],
    ["wrong page", { ...cmsDocument(null), page: "footer" }],
    ["invalid record", null],
  ])("rejects a CMS response with %s", async (_label, record) => {
    serveCms(record);
    await expect(getWarrantyTerms()).rejects.toThrow(/warranty/i);
    expect(state.from).not.toHaveBeenCalled();
  });

  it("rejects multiple matching CMS records", async () => {
    serveCms(cmsDocument(null), { ...cmsDocument(null), id: 2 });
    await expect(getWarrantyTerms()).rejects.toThrow(/warranty/i);
    expect(state.from).not.toHaveBeenCalled();
  });

  it("propagates a CMS outage without using legacy terms", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    await expect(getWarrantyTerms()).rejects.toThrow(/CMS content unavailable.*503/i);
    expect(state.from).not.toHaveBeenCalled();
  });
});
