export const PUBLICATIONS_CACHE_TAG = "roomchang:publications";
export const PUBLICATIONS_REQUEST_HEADER = "x-roomchang-publications";
export const PUBLICATIONS_CACHE_OPTIONS = { revalidate: 60, tags: [PUBLICATIONS_CACHE_TAG] };
