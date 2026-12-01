import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ locale: "en", preview: false, cached: vi.fn(), invalidate: vi.fn(), invalidatePath: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ draftMode: async () => ({ isEnabled: state.preview }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => state.locale }));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (locale: string) => unknown, _key: string[], options: object) => (locale: string) => {
    state.cached(locale, options);
    return fn(locale);
  },
  revalidateTag: state.invalidate,
  revalidatePath: state.invalidatePath,
}));

import { getPayloadPublications } from "./payload-source";
import { POST } from "@/app/api/revalidate-publications/route";

beforeEach(() => {
  vi.clearAllMocks();
  state.locale = "en";
  state.preview = false;
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ docs: [
    { id: 1, title: "Shared", displayTitle: "Published", _status: "published", published: true },
    { id: 2, title: "Hidden", displayTitle: "Draft", _status: "draft", published: true },
  ] })));
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("ROOMCHANG_PUBLICATIONS_REVALIDATE_SECRET", "publications-fixture-secret");
  vi.stubEnv("ROOMCHANG_PUBLICATIONS_HTML_CACHE", "1");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each(["en", "kh", "cn"])("keys public %s by locale and excludes drafts from the cache return value", async (locale) => {
  state.locale = locale;
  expect(await getPayloadPublications({ cachePublished: true })).toMatchObject([{ displayTitle: "Published" }]);
  expect(state.cached).toHaveBeenCalledWith(locale, {
    revalidate: 60, tags: ["roomchang:publications"],
  });
  const [url, init] = vi.mocked(fetch).mock.calls[0];
  expect(new URL(String(url)).searchParams.get("draft")).toBe("false");
  expect(init?.headers).toBeUndefined();
});

it("lets authenticated preview read drafts outside the public cache", async () => {
  state.preview = true;
  vi.stubEnv("PAYLOAD_PREVIEW_API_KEY", "fixture-key");
  expect(await getPayloadPublications({ cachePublished: true })).toMatchObject([
    { displayTitle: "Published" }, { displayTitle: "Draft" },
  ]);
  expect(state.cached).not.toHaveBeenCalled();
  const [url, init] = vi.mocked(fetch).mock.calls[0];
  expect(new URL(String(url)).searchParams.get("draft")).toBe("true");
  expect(init?.headers).toEqual({ Authorization: "users API-Key fixture-key" });
});

it("authorizes only the sandbox refresh and expires the fixed Publications tag", async () => {
  const call = (authorization?: string) => POST(new Request("https://roomchang-sandbox.vercel.app/api/revalidate-publications", {
    method: "POST", headers: authorization ? { authorization } : {},
  }));
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  expect(state.invalidate).not.toHaveBeenCalled();
  expect(state.invalidatePath).not.toHaveBeenCalled();
  expect((await call("Bearer publications-fixture-secret")).status).toBe(200);
  expect(state.invalidate).toHaveBeenCalledExactlyOnceWith("roomchang:publications", { expire: 0 });
  expect(state.invalidatePath.mock.calls).toEqual(
    ["en", "kh", "cn"].map(locale => [`/${locale}/blog/publications-rendered`]),
  );
  vi.stubEnv("CONTENT_SOURCE", "supabase");
  expect((await call("Bearer publications-fixture-secret")).status).toBe(404);
  expect(state.invalidate).toHaveBeenCalledTimes(1);
});
