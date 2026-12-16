import { afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ preview: false }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "kh" }));
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: state.preview }) }));
import { getPayloadDoctors, getPublishedPayloadDoctorNames } from "./payload-source";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("published-only appointment directory", () => {
  it.each([false, true])("ignores draft mode %j and never sends preview credentials", async preview => {
    state.preview = preview;
    vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
    vi.stubEnv("PAYLOAD_PREVIEW_API_KEY", "must-not-be-sent");
    const docs = [{ id: 1, name: { en: "Dr. Current", kh: "Fixture KH", cn: "Fixture CN" }, department: "GENERAL", showInPreferredDoctorList: false }];
    const fetcher = vi.fn(async (input: string, init: RequestInit) => {
      const url = new URL(input);
      expect(url.pathname).toBe("/api/doctors");
      expect(url.searchParams.get("locale")).toBe("all");
      expect(url.searchParams.get("draft")).toBe("false");
      expect(init.cache).toBe("no-store");
      expect(init.headers).toBeUndefined();
      return { ok: true, json: async () => ({ docs, hasNextPage: false }) };
    });
    vi.stubGlobal("fetch", fetcher);
    expect(await getPublishedPayloadDoctorNames()).toEqual(docs);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("preserves the visibility field and both doctors in the shared localized directory", async () => {
    vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
    vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
    const docs = [{ id: 1, name: "វេជ្ជបណ្ឌិត ទីមួយ", showInPreferredDoctorList: false }, { id: 2, name: "វេជ្ជបណ្ឌិត ទីពីរ" }];
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      const url = new URL(input);
      expect(url.pathname).toBe("/api/production-content/doctors");
      expect(url.searchParams.get("locale")).toBe("kh");
      expect(url.searchParams.get("sort")).toBe("order,id");
      return { ok: true, json: async () => ({ docs, hasNextPage: false }) };
    }));

    expect((await getPayloadDoctors()).map(({ name, showInPreferredDoctorList }) => [name, showInPreferredDoctorList])).toEqual([
      [docs[0].name, false], [docs[1].name, undefined],
    ]);
  });

  it("does not substitute a partial directory when a later page is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: string) => new URL(input).searchParams.has("page")
      ? { ok: false, status: 503 }
      : { ok: true, json: async () => ({ docs: [{ id: 1 }], hasNextPage: true, nextPage: 2 }) }));
    await expect(getPublishedPayloadDoctorNames()).rejects.toThrow();
  });
});
