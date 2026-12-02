import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

beforeEach(() => {
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("ROOMCHANG_PUBLICATIONS_HTML_CACHE", "1");
});
afterEach(() => vi.unstubAllEnvs());

const request = (path: string, headers?: HeadersInit) =>
  middleware(new NextRequest(`https://roomchang-sandbox.vercel.app${path}`, { headers }));

it.each(["en", "kh", "cn"])("serves public Publications HTML from a dedicated %s cache path", async locale => {
  const response = await request(`/${locale}/blog/publications`);
  expect(response.headers.get("x-middleware-rewrite")).toBe(
    `https://roomchang-sandbox.vercel.app/${locale}/blog/publications-rendered`,
  );
});

it.each([
  { cookie: "__prerender_bypass=preview-session" },
  { authorization: "Bearer editor-session" },
])("keeps requests with editor credentials off the public cache", async headers => {
  expect((await request("/kh/blog/publications", new Headers(Object.entries(headers))))
    .headers.get("x-middleware-rewrite") ?? "").not.toContain("publications-rendered");
});

it.each(["/cn/blog/publications?ref=office", "/cn/blog", "/kh/about"])(
  "does not rewrite query-bearing or unrelated routes: %s",
  async path => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    expect((await request(path)).headers.get("x-middleware-rewrite") ?? "").not.toContain("publications-rendered");
  },
);

it("does not expose the internal render address", async () => {
  expect((await request("/en/blog/publications-rendered")).status).toBe(404);
});

it("does not enable the HTML cache outside the configured sandbox", async () => {
  vi.stubEnv("ROOMCHANG_PUBLICATIONS_HTML_CACHE", "");
  expect((await request("/en/blog/publications")).headers.get("x-middleware-rewrite") ?? "")
    .not.toContain("publications-rendered");
});
