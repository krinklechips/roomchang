/** Preview and released production content are distinct CMS read channels. */
export function isProductionContent(): boolean {
  const channel = process.env.CMS_CONTENT_CHANNEL;
  if (channel && channel !== "preview" && channel !== "production") {
    throw new Error("Unsupported CMS content channel");
  }
  return channel === "production";
}

export function cmsReadUrl(collection: string, params: URLSearchParams): string {
  const url = new URL(process.env.PAYLOAD_API_URL || "http://localhost:3100");
  const prefix = isProductionContent() ? "production-content/" : "";
  url.pathname = `/api/${prefix}${encodeURIComponent(collection)}`;
  url.search = params.toString();
  return url.toString();
}

export const releasedContentCacheTag = (collection: string) => `roomchang:released:${collection}`;

// Publish invalidates these tags on demand. The timer bounds staleness if a webhook fails.
export const releasedContentCacheOptions = (collection: string) => ({
  cache: "force-cache" as const,
  next: { revalidate: 15 * 60, tags: [releasedContentCacheTag(collection)] },
})
