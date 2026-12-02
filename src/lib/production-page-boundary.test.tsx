import { afterEach, expect, it, vi } from "vitest";

const cms = vi.hoisted(() => ({ legacy: vi.fn(), released: vi.fn(async () => null) }));
vi.mock("next-intl/server", () => ({ setRequestLocale: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); }, permanentRedirect: vi.fn() }));
vi.mock("@/lib/cms", () => ({ getCmsPage: cms.legacy }));
vi.mock("@/lib/payload-source", () => ({ isPayloadSource: () => true, getPayloadCmsPage: cms.released }));
vi.mock("@/lib/legacy-redirects", () => ({ resolveLegacyPath: async () => null }));
vi.mock("@/components/pages/PayloadPageContent", () => ({ PayloadPageContent: () => null }));
vi.mock("@/components/pages/CmsPageContent", () => ({ CmsPageContent: () => null }));
import CmsPage, { generateMetadata } from "../app/[locale]/[slug]/page";

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
it("does not reveal a legacy CMS page when its production release is absent", async () => {
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  cms.legacy.mockResolvedValue({ title: "Preview-only content", slug: "draft-page" });
  const params = Promise.resolve({ locale: "en", slug: "draft-page" });
  await expect(CmsPage({ params })).rejects.toThrow("NOT_FOUND");
  expect(await generateMetadata({ params })).toEqual({ title: "Page not found" });
  expect(cms.legacy).not.toHaveBeenCalled();
});
