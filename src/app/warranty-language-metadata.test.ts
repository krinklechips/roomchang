import { describe, expect, it, vi } from "vitest";
import type { Metadata } from "next";

vi.mock("@/lib/data", () => ({ getWarrantyTerms: vi.fn() }));

async function warrantyMetadata(locale: string): Promise<Metadata> {
  const page = await import("./[locale]/pricing/warranty/page");
  if ("generateMetadata" in page && typeof page.generateMetadata === "function") {
    return page.generateMetadata({ params: Promise.resolve({ locale }) });
  }
  return (page as unknown as { metadata: Metadata }).metadata;
}

describe("English-only warranty indexing", () => {
  it.each(["kh", "cn"])("does not index the untranslated %s duplicate", async (locale) => {
    const metadata = await warrantyMetadata(locale);
    expect(metadata.robots).toEqual({ index: false, follow: true });
    expect(metadata.alternates?.canonical).toBe("https://www.roomchang.com/en/pricing/warranty");
  });

  it("preserves English warranty metadata", async () => {
    const metadata = await warrantyMetadata("en");
    expect(metadata.title).toBe("Dental Services Warranty Terms | Roomchang Dental Hospital");
    expect(metadata.robots).toBeUndefined();
    expect(metadata.alternates?.canonical).toBe("https://www.roomchang.com/en/pricing/warranty");
  });
});
