export const PUBLICATIONS_CACHE_TAG = "roomchang:publications";
export const PUBLICATIONS_REQUEST_HEADER = "x-roomchang-publications";
export const PUBLICATIONS_CACHE_OPTIONS = { revalidate: 60, tags: [PUBLICATIONS_CACHE_TAG] };
export const PUBLICATIONS_RENDERED_SLUG = "publications-rendered";
export const publicationsHtmlCacheEnabled = () =>
  process.env.CONTENT_SOURCE === "payload" && process.env.ROOMCHANG_PUBLICATIONS_HTML_CACHE === "1";
