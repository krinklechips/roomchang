import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { PUBLICATIONS_CACHE_TAG } from "@/lib/publications-cache";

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
  return Response.json({ revalidated: true });
}
