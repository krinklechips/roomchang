import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTranslatedFields, getTranslatedFieldsBatch } from "./i18n-content";
import { clinicalCaseCategory } from "./clinical-categories";

const state = vi.hoisted(() => ({
  locale: "en",
  read: vi.fn(),
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => state.locale }));
vi.mock("./supabase", () => ({
  supabase: {
    from: () => ({ select: () => ({
      eq: () => ({ eq: () => ({ in: state.read }) }),
    }) }),
  },
}));
vi.mock("./published-kh-cn-copy.json", () => ({
  default: {
    kh: { faq: { "old-1": { answer: "Khmer release answer" }, "new-2": { answer: "Do not add a record" } } },
    cn: { faq: { "old-1": { answer: "Chinese release answer" } } },
  },
}));

beforeEach(() => {
  state.locale = "en";
  state.read.mockReset();
  state.read.mockResolvedValue({ data: [
    { entity_id: "old-1", field: "question", value: "Legacy question" },
    { entity_id: "old-1", field: "answer", value: "Legacy answer" },
  ], error: null });
});

describe("scoped published copy", () => {
  it("never reads translated copy or changes the English fields", async () => {
    expect(await getTranslatedFields("faq", "old-1")).toEqual({});
    expect(state.read).not.toHaveBeenCalled();
  });

  it.each([["kh", "Khmer"], ["cn", "Chinese"]])("overlays only existing translated fields in %s", async (locale, label) => {
    state.locale = locale;
    const result = await getTranslatedFieldsBatch("faq", ["old-1"]);
    expect([...result]).toEqual([["old-1", { question: "Legacy question", answer: label + " release answer" }]]);
  });

  it("keeps the bundled published copy available without the legacy translation table", async () => {
    state.locale = "kh";
    state.read.mockResolvedValue({ data: null, error: new Error("Offline") });
    expect(await getTranslatedFields("faq", "old-1")).toEqual({ answer: "Khmer release answer" });
  });
});

it("uses the original category identity before translated labels", () => {
  expect(clinicalCaseCategory({ category: "Localized label", categoryKey: "Orthodontics" })).toBe("Orthodontics");
  expect(clinicalCaseCategory({ category: "Implant Bridges" })).toBe("Implant Bridges");
});
