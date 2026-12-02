import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { routing } from "@/i18n/routing";
import { PUBLICATIONS_CACHE_TAG, PUBLICATIONS_RENDERED_SLUG, publicationsHtmlCacheEnabled } from "@/lib/publications-cache";

const hash = (value: string) => createHash("sha256").update(value).digest();

export async function POST(request: Request) {
  const secret = process.env.ROOMCHANG_PUBLICATIONS_REVALIDATE_SECRET;
  if (process.env.CONTENT_SOURCE !== "payload" || !secret) {
    return new Response(null, { status: 404 });
  }
  if (!timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) {
    return new Response(null, { status: 401 });
  }
  revalidateTag(PUBLICATIONS_CACHE_TAG, { expire: 0 });
  if (publicationsHtmlCacheEnabled()) {
    for (const locale of routing.locales) revalidatePath(`/${locale}/blog/${PUBLICATIONS_RENDERED_SLUG}`);
  }
  return Response.json({ revalidated: true });
}
