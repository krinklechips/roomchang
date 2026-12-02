import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { isProductionContent, releasedContentCacheTag } from "@/lib/cms-channel";
import { PUBLICATIONS_CACHE_TAG } from "@/lib/publications-cache";

const hash = (value: string) => createHash("sha256").update(value).digest();

export async function POST(request: Request) {
  const secret = process.env.ROOMCHANG_PRODUCTION_REVALIDATE_SECRET;
  if (!secret || process.env.CONTENT_SOURCE !== "payload" || !isProductionContent()) {
    return new Response(null, { status: 404 });
  }
  if (!timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) {
    return new Response(null, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (body === null || typeof body !== "object" || !("collection" in body) ||
      Object.keys(body).length !== 1 || typeof body.collection !== "string" ||
      !/^[a-z][a-z0-9-]{0,63}$/.test(body.collection)) {
    return new Response(null, { status: 400 });
  }

  revalidateTag(releasedContentCacheTag(body.collection), "max");
  if (body.collection === "publications" || body.collection === "website-text") {
    revalidateTag(PUBLICATIONS_CACHE_TAG, "max");
  }
  return Response.json({ revalidated: true });
}
