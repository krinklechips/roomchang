import { beforeEach, describe, expect, it, vi } from "vitest";
import publishedCopy from "./published-kh-cn-copy.json";
import { getTranslatedFields, getTranslatedFieldsBatch } from "./i18n-content";

const state = vi.hoisted(() => ({ locale: "en" }));
vi.mock("next-intl/server", () => ({ getLocale: async () => state.locale }));
vi.mock("./supabase", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({
    in: async () => ({ data: null, error: { message: "Legacy translations unavailable" } }),
  }) }) }) }) },
}));

const branchIds = [
  ["sisowath-high-school", "main-hospital-sisowath-high-school"],
  ["rose-condo", "rose-condo-bassac-garden-city"],
  ["aeon-mall", "aeon-mall-sen-sok"],
  ["ph-euro-park", "ph-euro-park"],
  ["fun-mall", "fun-mall-tk"],
] as const;

beforeEach(() => { state.locale = "en"; });

describe.each(["kh", "cn"] as const)("published %s consumer copy", (locale) => {
  it.each(branchIds)("delivers approved branch copy on the existing %s URL", async (routeId, cmsId) => {
    state.locale = locale;
    const fields = await getTranslatedFields("branch", routeId);
    expect(fields).toMatchObject(publishedCopy[locale].branch[cmsId]);
    expect(fields).not.toHaveProperty("slug");
    expect(fields).not.toHaveProperty("phone");
  });

  it("delivers career descriptions to the field read by cards and detail pages", async () => {
    state.locale = locale;
    const result = await getTranslatedFieldsBatch("career_position", ["clinical-fellowship", "dental-assistants", "dentists", "customer-services"]);
    for (const slug of ["clinical-fellowship", "dental-assistants", "dentists", "customer-services"] as const) {
      expect(result.get(slug)?.shortDescription).toBe(publishedCopy[locale].career_position[slug].description);
    }
  });
});

it("leaves English branch and career fields unchanged", async () => {
  expect(await getTranslatedFields("branch", "sisowath-high-school")).toEqual({});
  expect(await getTranslatedFields("career_position", "dentists")).toEqual({});
});
