import { afterEach, expect, it, vi } from "vitest";

const { invalidate } = vi.hoisted(() => ({ invalidate: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: invalidate }));

import { POST } from "@/app/api/revalidate-production/route";

afterEach(() => { vi.unstubAllEnvs(); invalidate.mockClear(); });

it("refreshes just the released collection and rejects invalid or unauthenticated requests", async () => {
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  vi.stubEnv("ROOMCHANG_PRODUCTION_REVALIDATE_SECRET", "production-fixture-secret");
  const send = (body: string, authorization = "Bearer production-fixture-secret") =>
    POST(new Request("https://www.roomchang.com/api/revalidate-production", {
      method: "POST", headers: { authorization, "content-type": "application/json" }, body,
    }));

  const homepage = JSON.stringify({ collection: "homepage" });
  expect((await send(homepage, "")).status).toBe(401);
  expect((await send(homepage, "Bearer wrong")).status).toBe(401);
  for (const invalid of ["not json", "null", "[]", "{}", '{"collection":42}', '{"collection":"../services"}', '{"collection":"homepage","tag":"override"}']) {
    expect((await send(invalid)).status).toBe(400);
  }
  expect(invalidate).not.toHaveBeenCalled();
  expect((await send(homepage)).status).toBe(200);
  expect(invalidate).toHaveBeenCalledExactlyOnceWith("roomchang:released:homepage", "max");

  vi.stubEnv("CMS_CONTENT_CHANNEL", "preview");
  expect((await send(homepage)).status).toBe(404);
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  vi.stubEnv("ROOMCHANG_PRODUCTION_REVALIDATE_SECRET", undefined);
  expect((await send(homepage)).status).toBe(404);
  expect(invalidate).toHaveBeenCalledTimes(1);
});

it.each(["publications", "website-text"])("also refreshes the existing Publications cache for %s", async collection => {
  vi.stubEnv("CONTENT_SOURCE", "payload");
  vi.stubEnv("CMS_CONTENT_CHANNEL", "production");
  vi.stubEnv("ROOMCHANG_PRODUCTION_REVALIDATE_SECRET", "production-fixture-secret");
  const res = await POST(new Request("https://www.roomchang.com/api/revalidate-production", {
    method: "POST", headers: { authorization: "Bearer production-fixture-secret" },
    body: JSON.stringify({ collection }),
  }));
  expect(res.status).toBe(200);
  expect(invalidate.mock.calls).toEqual([
    [`roomchang:released:${collection}`, "max"], ["roomchang:publications", "max"],
  ]);
});
