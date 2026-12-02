import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "./middleware";

describe("public language SEO headers", () => {
  it.each(["en", "kh", "cn"])("keeps English-only warranty headers consistent on /%s", async (locale) => {
    const response = await middleware(new NextRequest(`https://www.roomchang.com/${locale}/pricing/warranty`));
    const links = response.headers.get("link") ?? "";
    expect(links).toContain('<https://www.roomchang.com/en/pricing/warranty>; rel="canonical"');
    expect(links).toContain('<https://www.roomchang.com/en/pricing/warranty>; rel="alternate"; hreflang="en"');
    expect(links).toContain('<https://www.roomchang.com/en/pricing/warranty>; rel="alternate"; hreflang="x-default"');
    expect(links).not.toMatch(/hreflang="(?:km|zh)"/);
  });

  it("advertises the public Khmer version of translated pages", async () => {
    const response = await middleware(new NextRequest("https://www.roomchang.com/kh/services"));
    expect(response.headers.get("link")).toContain('hreflang="km"');
    expect(response.headers.get("link")).toContain('<https://www.roomchang.com/kh/services>; rel="canonical"');
  });
});
