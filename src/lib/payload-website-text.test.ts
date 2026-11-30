import { afterEach, describe, expect, it, vi } from "vitest";
import * as payload from "./payload-source";

const state = vi.hoisted(() => ({
  getLocale: vi.fn(async () => "kh"),
  draft: false,
}));
vi.mock("next-intl/server", () => ({ getLocale: state.getLocale }));
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: state.draft }) }));
afterEach(() => { vi.unstubAllEnvs(); state.draft = false; state.getLocale.mockClear(); });
const response = (value: unknown) => ({ ok: true, json: async () => value });

describe("Website Text Payload reader", () => {
  it("uses the existing paginated reader and never resolves locale implicitly", async () => {
    vi.stubEnv("PAYLOAD_API_URL", "https://cms.example.test");
    const fetcher = vi.fn(async (input: string) => {
      const url = new URL(input);
      expect(url.searchParams.get("locale")).toBe("cn");
      expect(url.searchParams.get("fallback-locale")).toBe("none");
      return response(url.searchParams.get("page") === "2"
        ? { docs: [{ id: 2, page: "footer", copy: null }], hasNextPage: false }
        : { docs: [{ id: 1, page: "navigation", copy: null }], hasNextPage: true, nextPage: 2 });
    });
    vi.stubGlobal("fetch", fetcher);
    expect(await payload.getPayloadWebsiteText("cn")).toEqual([
      { id: 1, page: "navigation", copy: null }, { id: 2, page: "footer", copy: null },
    ]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(state.getLocale).not.toHaveBeenCalled();
  });

  it("does not hide reader errors; only the request's optional overlay may fall back", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(payload.getPayloadWebsiteText("en")).rejects.toThrow(/CMS|content|unavailable/i);
    await expect(payload.getPayloadDoctors()).rejects.toThrow(/CMS|content|unavailable/i);
  });
});
