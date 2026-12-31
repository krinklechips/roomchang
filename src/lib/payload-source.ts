import "server-only";

import { cache } from "react";
import { getLocale } from "next-intl/server";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import type { TechnologyMenuLink } from "@/components/site/navigation-items";
import { clinicalCategoryKey } from "./clinical-categories";
import { CmsContentError } from "./cms-content-error";
import { PUBLICATIONS_CACHE_OPTIONS } from "./publications-cache";
import { cmsReadUrl, isProductionContent, releasedContentCacheTag } from "./cms-channel";
import { validateWarrantyTerms, type WarrantyTerms } from "./warranty-content";
import type {
  Branch,
  CareerPosition,
  ClinicalCase,
  CommunityArticle,
  Doctor,
  DoctorDepartment,
  FaqItem,
  HeroSlideDb,
  InternationalPopularTreatment,
  InternationalStep,
  InternationalWhyItem,
  PricingCategory,
  PricingItem,
  Publication,
  Service,
  TechnologyItem,
  Testimonial,
  TimelineEvent,
  Video,
} from "./data";

/**
 * Serviette CMS source, enabled with CONTENT_SOURCE=payload. Preview reads
 * native published content or authenticated drafts. CMS_CONTENT_CHANNEL=
 * production reads only frozen production releases, anonymously.
 *
 * Localization is native in Payload, and its locale codes match the site's
 * URL segments (en/kh/cn — Enoch's convention), so the request locale passes
 * straight through. No content_translations overlay, no code mapping.
 */

export const isPayloadSource = () => process.env.CONTENT_SOURCE === "payload";

/** Current request's locale segment (en/kh/cn) — Payload uses the same codes. */
async function payloadLocale(): Promise<string> {
  try {
    return await getLocale();
  } catch {
    return "en"; // outside a request (build-time)
  }
}

/**
 * Draft preview: when Next's draft mode is on (entered via /api/preview with
 * the shared secret — the CMS's Live Preview iframe does this), fetch with
 * draft=true as the CMS's preview service user so unpublished edits render.
 * Outside draft mode the API returns published content only (enforced by the
 * CMS's anonymous access layer, not by a filter here).
 */
async function previewMode(): Promise<boolean> {
  if (isProductionContent()) return false;
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false; // outside a request scope (build-time)
  }
}

async function payloadFind<T>(collection: string, params: Record<string, string>, allowDrafts = true, timeoutMs = 15000, cacheReleased = true): Promise<T[]> {
  const locale = params.locale ?? await payloadLocale();
  const preview = allowDrafts && await previewMode();
  const qs = new URLSearchParams({ locale, limit: "200", depth: "0", ...params });
  if (!params.limit) {
    const sort = (params.sort || "id").split(",");
    if (!sort.some(field => field.replace(/^-/, "") === "id")) sort.push("id");
    qs.set("sort", sort.join(","));
  }
  const apiKey = process.env.PAYLOAD_PREVIEW_API_KEY;
  if (preview) qs.set("draft", "true");
  if (isProductionContent()) qs.set("draft", "false");
  try {
    const docs: T[] = [];
    const ids = new Set<string>();
    let page = 1;
    while (true) {
      if (page > 1) qs.set("page", String(page));
      const releasedCache = isProductionContent() && cacheReleased;
      const res = await fetch(cmsReadUrl(collection, qs), {
        cache: releasedCache ? "force-cache" : "no-store",
        ...(releasedCache ? { next: { revalidate: 60, tags: [releasedContentCacheTag(collection)] } } : {}),
        signal: AbortSignal.timeout(timeoutMs),
        headers: preview && apiKey ? { Authorization: `users API-Key ${apiKey}` } : undefined,
      });
      if (!res.ok) {
        // The department collection can roll out after the website. Accept only
        // the missing-route responses of the old CMS, before any page was read.
        if (collection === "doctor-departments" && page === 1 &&
            await isMissingDoctorDepartmentCollection(res)) return [];
        throw new CmsContentError(collection, res.status);
      }
      const json = (await res.json()) as { docs?: T[]; hasNextPage?: boolean; nextPage?: number | null };
      if (!Array.isArray(json.docs)) throw new CmsContentError(collection);
      for (const doc of json.docs) {
        const id = doc && typeof doc === "object" && "id" in doc ? String(doc.id) : null;
        if (id !== null) {
          if (ids.has(id)) throw new CmsContentError(collection);
          ids.add(id);
        }
        docs.push(doc);
      }
      // Explicit single-record queries must not turn into unbounded list reads.
      if (params.limit || !json.hasNextPage) return docs;
      if (!json.docs.length || json.nextPage !== page + 1 || page >= 1000) throw new CmsContentError(collection);
      page++;
    }
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof CmsContentError) throw error;
    throw new CmsContentError(collection);
  }
}

async function isMissingDoctorDepartmentCollection(response: Response): Promise<boolean> {
  const production = isProductionContent();
  if (response.status !== (production ? 400 : 404)) return false;
  const body = await response.json().catch(() => null);
  if (!production) return body?.message === 'Route not found "/api/doctor-departments"';
  // Payload's production error handler masks the unsupported collection error.
  return Array.isArray(body?.errors) && body.errors.length === 1 &&
    ["Unsupported production collection.", "An unknown error occurred."].includes(body.errors[0]?.message);
}

// ── mappers: Payload doc → live-site types ──────────────────────────────────

type PayloadDocBase = {
  id: number | string;
  sourceId?: string | null;
};

type PayloadRelation<T extends PayloadDocBase> = number | string | T | null | undefined;

type PayloadService = PayloadDocBase & {
  name: string;
  slug: string;
  description?: string | null;
  eyebrow?: string | null;
  heroDescription?: string | null;
  category?: string | null;
  icon?: string | null;
  isFeatured?: boolean | null;
  features?: { feature?: string | null }[] | null;
  imageUrl?: string | null;
  content?: Service["content"];
  sections?: PayloadSectionBlock[] | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadDoctor = PayloadDocBase & {
  name: string;
  credentials?: string | null;
  role?: string | null;
  department?: string | null;
  doctorDepartment?: PayloadRelation<PayloadDocBase>;
  specialty?: { value?: string | null }[] | null;
  languages?: { value?: string | null }[] | null;
  bio?: string | null;
  note?: string | null;
  initials?: string | null;
  photoUrl?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadDoctorDepartment = PayloadDocBase & {
  name?: string | null;
  order?: number | null;
  legacyCode?: string | null;
};

type PayloadBranch = PayloadDocBase & {
  name: string;
  slug?: string | null;
  shortName?: string | null;
  displayName?: string | null;
  shortDisplayName?: string | null;
  badge?: string | null;
  description?: string | null;
  address?: string | null;
  addressLine2?: string | null;
  image?: PayloadRelation<PayloadMedia>;
  imageUrl?: string | null;
  imageAlt?: string | null;
  photos?: unknown;
  coords?: string | null;
  mapQuery?: string | null;
  mapDirectionsQuery?: string | null;
  mapEmbedSrc?: string | null;
  mapUrl?: string | null;
  phone?: string | null;
  mobile?: string | null;
  email?: string | null;
  hours?: string | null;
  mapPlaceUrl?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadPricingCategory = PayloadDocBase & {
  title: string;
  icon?: string | null;
  order?: number | null;
};

type PayloadPricingItem = PayloadDocBase & {
  name: string;
  price?: string | null;
  note?: string | null;
  ada?: string | null;
  aus?: string | null;
  category?: PayloadRelation<PayloadPricingCategory>;
  sourceCategoryId?: string | null;
  order?: number | null;
};

type PayloadTestimonial = PayloadDocBase & {
  authorName: string;
  authorTitle?: string | null;
  authorPhotoUrl?: string | null;
  quote?: string | null;
  rating?: number | null;
  isFeatured?: boolean | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadTechnology = PayloadDocBase & {
  name: string;
  slug?: string | null;
  category?: string | null;
  description?: string | null;
  highlights?: { value?: string | null }[] | null;
  imageUrl?: string | null;
  content?: TechnologyItem["content"];
  sections?: PayloadSectionBlock[] | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadClinicalCase = PayloadDocBase & {
  slug: string;
  title: string;
  category?: string | null;
  categoryKey?: string | null;
  treatment?: string | null;
  duration?: string | null;
  description?: string | null;
  tag?: string | null;
  fullText?: string | null;
  imageUrl?: string | null;
  images?: ClinicalCase["images"] | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadInternationalStep = PayloadDocBase & {
  stepLabel?: string | null;
  title: string;
  description?: string | null;
  order?: number | null;
};

type PayloadInternationalWhyItem = PayloadDocBase & {
  title: string;
  description?: string | null;
  order?: number | null;
};

type PayloadInternationalTreatment = PayloadDocBase & {
  name: string;
  saving?: string | null;
  order?: number | null;
};

type PayloadHeroSlide = {
  id?: string | null;
  image?: PayloadRelation<PayloadMedia>;
  eyebrow?: string | null;
  title?: string | null;
  subtitle?: string | null;
  description?: string | null;
  ctaText?: string | null;
  ctaUrl?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  imagePosition?: string | null;
  imageSize?: string | null;
  preserveFullImage?: boolean | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadMedia = PayloadDocBase & {
  url?: string | null;
  alt?: string | null;
};

type PayloadHomepage = PayloadDocBase & {
  showCaptions?: boolean | null;
  heroPill?: string | null;
  heroButtons?: { label?: string | null; url?: string | null }[] | null;
  slides?: PayloadHeroSlide[] | null;
};

export type PayloadHomepageSettings = {
  showCaptions: boolean;
  heroPill: string | null;
  heroButtons: { label: string; url: string }[];
};

export type HomeServicesText = Partial<Record<
  'eyebrow' | 'heading' | 'seeAll' | 'implants' | 'crowns' | 'aligners' | 'cosmetic' | 'whitening' | 'surgery',
  string | null
>>;

type PayloadFaqItem = PayloadDocBase & {
  question: string;
  answer?: string | null;
  category?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadVideo = PayloadDocBase & {
  title: string;
  url: string;
  thumbnail?: string | null;
  description?: string | null;
  category?: string | null;
  doctor?: string | null;
  topic?: string | null;
  treatment?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadCareerPosition = PayloadDocBase & {
  title: string;
  slug: string;
  department?: string | null;
  type?: string | null;
  location?: string | null;
  description?: string | null;
  requirements?: { value?: string | null }[] | null;
  benefits?: { value?: string | null }[] | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadCommunityArticle = PayloadDocBase & {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  href?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadTimelineEvent = PayloadDocBase & {
  year: string;
  caption?: string | null;
  heading: string;
  body?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  imagePosition?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadPublication = PayloadDocBase & {
  title: string;
  displayTitle?: string | null;
  _status?: "draft" | "published";
  authors?: string | null;
  journal?: string | null;
  year?: number | null;
  doi?: string | null;
  url?: string | null;
  abstract?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadSiteStat = PayloadDocBase & {
  key: string;
  displayValue?: string | null;
  originalDisplayValue?: string | null;
  numericValue?: number | null;
  suffix?: string | null;
  label?: string | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadFeatureCard = PayloadDocBase & {
  slug: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  href?: string | null;
  cta?: string | null;
  order?: number | null;
};

type PayloadBrandLogo = PayloadDocBase & {
  slug: string;
  name: string;
  logoUrl?: string | null;
  order?: number | null;
};

type PayloadPartnerCategory = PayloadDocBase & {
  name: string | Record<string, string | null | undefined> | null;
  order?: number | null;
};

type PayloadPartner = PayloadDocBase & {
  name: string;
  logoUrl?: string | null;
  website?: string | null;
  category?: PayloadRelation<PayloadPartnerCategory>;
  sourceCategoryId?: string | null;
  order?: number | null;
};

type PayloadPricingComparisonSet = PayloadDocBase & {
  slug: string;
  exchangeRate?: number | null;
  sourceNote?: string | null;
  lastUpdated?: string | null;
};

type PayloadPricingComparisonRow = PayloadDocBase & {
  set?: PayloadRelation<PayloadPricingComparisonSet>;
  sourceSetId?: string | null;
  ada?: string | null;
  treatment: string;
  roomchangPrice?: string | null;
  australiaPrice?: string | null;
  singaporePrice?: string | null;
  order?: number | null;
};

type PayloadNewsArticle = PayloadDocBase & {
  slug: string;
  date?: string | null;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt?: string | null;
  body?: { paragraph?: string | null }[] | null;
  order?: number | null;
  published?: boolean | null;
};

type PayloadCommunityArticleDetail = PayloadNewsArticle & {
  href?: string | null;
  images?: { url?: string | null }[] | null;
};

export type PayloadSiteStatRow = {
  key: string;
  display_value: string | null;
  original_display_value?: string | null;
  numeric_value: number | null;
  suffix: string | null;
  label: string;
  sort_order: number | null;
};

export type PayloadFeatureCardRow = {
  slug: string;
  title: string;
  description: string;
  image_src: string;
  image_alt: string;
  href: string;
  cta: string;
};

export type PayloadBrandLogoRow = {
  slug: string;
  name: string;
  logo_src: string;
};

export type PayloadPartnerLink = {
  name: string;
  logo?: string;
  website?: string;
};

export type PayloadPartnerGroup = {
  id: string;
  title: string;
  titleIsFallback: boolean;
  partners: PayloadPartnerLink[];
  sortOrder: number;
};

export type PayloadPricingComparisonRowShape = {
  ada: string | null;
  treatment: string;
  roomchang_price: string;
  australia_price: string;
  singapore_price: string | null;
  sort_order: number | null;
};

export type PayloadPricingComparisonSetShape = {
  exchange_rate: number | null;
  source_note: string | null;
  last_updated?: string | null;
  pricing_comparison_rows: PayloadPricingComparisonRowShape[];
};

export type PayloadNewsArticleShape = {
  id: string;
  slug: string;
  date: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  body: string[];
};

export type PayloadCommunityArticleShape = PayloadNewsArticleShape & {
  href: string | null;
  images: string[];
};

const sourceId = (p: PayloadDocBase): string => p.sourceId ?? String(p.id);

const sourceNumberId = (p: PayloadDocBase): number => {
  const numeric = Number(sourceId(p));
  return Number.isFinite(numeric) ? numeric : Number(p.id);
};

const strings = (
  arr: { [k: string]: string | null | undefined }[] | null | undefined,
  key: string,
): string[] =>
  (arr ?? []).map((x) => x?.[key]).filter((v): v is string => typeof v === "string" && v.trim() !== "");

const relationSourceId = <T extends PayloadDocBase>(
  relation: PayloadRelation<T>,
  legacySourceId: string | null | undefined,
  targets: readonly T[],
): string | null => {
  // Only pre-relationship fixtures may use the imported source reference.
  if (relation === undefined) return legacySourceId ?? null;
  if (relation === null) return null;
  if (typeof relation === "object") return sourceId(relation);
  const target = targets.find((doc) => String(doc.id) === String(relation));
  return target ? sourceId(target) : null;
};

const populatedMedia = (relation: PayloadRelation<PayloadMedia>): PayloadMedia | null =>
  relation != null && typeof relation === "object" ? relation : null;

const getPayloadHomepageDoc = cache(async (): Promise<PayloadHomepage | null> => {
  const docs = await payloadFind<PayloadHomepage>("homepage", {
    limit: "1",
    depth: "1",
  });
  return docs[0] ?? null;
});


/**
 * BLOCKS → legacy sections shape.
 *
 * The CMS's structured `sections` blocks field replaces the raw `content`
 * JSON (same section taxonomy; block slugs equal the legacy `type` strings).
 * Renderers keep consuming { sections: [...] }, so this maps mechanically:
 *   blockType -> type · drop id/blockName · unwrap { item } / { url } arrays ·
 *   twocol left/right come back as 1-element block arrays -> single section.
 * When the blocks field is empty (not yet converted), callers fall back to
 * the legacy JSON, so a half-migrated collection renders identically.
 */
type PayloadSectionBlock = {
  blockType: string;
  id?: string | null;
  blockName?: string | null;
  [k: string]: unknown;
};

const stripRowIds = (rows: unknown): unknown =>
  Array.isArray(rows)
    ? rows.map((r) => {
        if (r && typeof r === "object") {
          const { id: _id, ...rest } = r as Record<string, unknown>;
          return rest;
        }
        return r;
      })
    : rows;

// A populated Media Library upload ({ url: "https://..." }) wins over the
// legacy pasted-URL text next to it; an unpopulated id (depth 0) is ignored.
const mediaUrl = (m: unknown): string | null =>
  m && typeof m === "object" && typeof (m as { url?: unknown }).url === "string"
    ? (m as { url: string }).url
    : null;

const imageSide = (s: unknown): unknown => {
  if (s && typeof s === "object") {
    const { media, ...side } = s as Record<string, unknown>;
    const mu = mediaUrl(media);
    if (mu) side.src = mu;
    return side;
  }
  return s;
};

function blockToSection(block: PayloadSectionBlock): Record<string, unknown> {
  const { blockType, id: _id, blockName: _bn, media, ...rest } = block;
  const section: Record<string, unknown> = { ...rest, type: blockType };

  if (blockType === "image") {
    const mu = mediaUrl(media);
    if (mu) section.src = mu;
  } else if (blockType === "image_pair") {
    section.left = imageSide(rest.left);
    section.right = imageSide(rest.right);
  } else if (blockType === "list" && Array.isArray(rest.items)) {
    section.items = (rest.items as { item?: unknown }[]).map((r) => r?.item ?? "");
  } else if (blockType === "gallery" && Array.isArray(rest.images)) {
    section.images = (rest.images as { url?: unknown; media?: unknown }[]).map(
      (r) => mediaUrl(r?.media) ?? r?.url ?? "",
    );
  } else if (blockType === "twocol") {
    const first = (side: unknown) =>
      Array.isArray(side) && side[0] ? blockToSection(side[0] as PayloadSectionBlock) : null;
    section.left = first(rest.left);
    section.right = first(rest.right);
  } else if (Array.isArray(rest.items)) {
    section.items = stripRowIds(rest.items);
  }
  if (Array.isArray(rest.rows)) section.rows = stripRowIds(rest.rows);
  if (Array.isArray(rest.stats)) section.stats = stripRowIds(rest.stats);

  return section;
}

const sectionsFromPayload = <T,>(
  blocks: PayloadSectionBlock[] | null | undefined,
  legacy: T,
): T => {
  if (Array.isArray(blocks) && blocks.length > 0) {
    return { sections: blocks.map(blockToSection) } as T;
  }
  return legacy;
};

const mapService = (p: PayloadService): Service => ({
  id: sourceId(p),
  name: p.name,
  slug: p.slug,
  description: p.description ?? null,
  category: p.category ?? null,
  features: strings(p.features, "feature"),
  icon: p.icon ?? null,
  imageSrc: p.imageUrl ?? null,
  isFeatured: p.isFeatured ?? false,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
  eyebrow: p.eyebrow ?? null,
  heroDescription: p.heroDescription ?? null,
  content: sectionsFromPayload(p.sections, p.content ?? null),
});

const mapDoctor = (p: PayloadDoctor): Doctor => {
  const relationship = p.doctorDepartment;
  const departmentId = typeof relationship === "object" ? relationship?.id : relationship;
  return {
    id: sourceId(p),
    name: p.name,
    credentials: p.credentials ?? "",
    role: p.role ?? "",
    department: p.department ?? "",
    ...(departmentId != null ? { doctorDepartmentId: String(departmentId) } : {}),
    specialty: strings(p.specialty, "value"),
    languages: strings(p.languages, "value"),
    bio: p.bio ?? null,
    note: p.note ?? null,
    initials: p.initials ?? "",
    photoUrl: p.photoUrl ?? null,
    order: p.order ?? 0,
    published: true, // visibility is decided by the CMS (drafts model)
  };
};

const mapBranch = (p: PayloadBranch): Branch => ({
  id: sourceId(p),
  name: p.name,
  slug: p.slug ?? undefined,
  shortName: p.shortName ?? undefined,
  displayName: p.displayName ?? undefined,
  shortDisplayName: p.shortDisplayName ?? undefined,
  badge: p.badge ?? undefined,
  description: p.description ?? undefined,
  addressLine2: p.addressLine2 ?? undefined,
  imageSrc: populatedMedia(p.image)?.url || p.imageUrl || undefined,
  imageAlt: p.imageAlt || populatedMedia(p.image)?.alt || undefined,
  photos: p.photos,
  coords: p.coords ?? undefined,
  mapQuery: p.mapQuery ?? undefined,
  mapDirectionsQuery: p.mapDirectionsQuery ?? undefined,
  mapEmbedSrc: p.mapEmbedSrc ?? undefined,
  address: p.address ?? "",
  phone: p.phone ?? "",
  mobile: p.mobile ?? null,
  email: p.email ?? null,
  hours: p.hours ?? "",
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
  map_place_url: p.mapPlaceUrl?.trim() ? p.mapPlaceUrl : p.mapUrl ?? null,
});

const mapPricingCategory = (p: PayloadPricingCategory, items: PricingItem[] = []): PricingCategory => ({
  id: sourceId(p),
  title: p.title,
  icon: p.icon ?? "",
  order: p.order ?? 0,
  items,
});

const mapPricingItem = (p: PayloadPricingItem, categories: readonly PayloadPricingCategory[]): PricingItem => ({
  id: sourceId(p),
  name: p.name,
  price: p.price ?? "",
  note: p.note ?? null,
  ada: p.ada ?? null,
  aus: p.aus ?? null,
  order: p.order ?? 0,
  categoryId: relationSourceId(p.category, p.sourceCategoryId, categories) ?? "",
});

const mapTestimonial = (p: PayloadTestimonial): Testimonial => ({
  id: sourceId(p),
  authorName: p.authorName,
  authorTitle: p.authorTitle ?? null,
  authorPhotoUrl: p.authorPhotoUrl ?? null,
  quote: p.quote ?? "",
  rating: p.rating ?? 5,
  isFeatured: p.isFeatured ?? false,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapTechnology = (p: PayloadTechnology): TechnologyItem => ({
  id: sourceId(p),
  name: p.name,
  slug: p.slug ?? null,
  category: p.category ?? "",
  description: p.description ?? null,
  highlights: strings(p.highlights, "value"),
  imageSrc: p.imageUrl ?? null,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
  content: sectionsFromPayload(p.sections, p.content ?? null),
});

const mapClinicalCase = (p: PayloadClinicalCase): ClinicalCase => ({
  id: sourceId(p),
  slug: p.slug,
  title: p.title,
  category: p.category ?? "",
  categoryKey: p.categoryKey || clinicalCategoryKey(p.category ?? ""),
  treatment: p.treatment ?? "",
  duration: p.duration ?? "",
  description: p.description ?? null,
  tag: p.tag ?? "",
  cardImage: p.imageUrl ?? null,
  fullText: p.fullText ?? null,
  images: Array.isArray(p.images) ? p.images : [],
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapInternationalStep = (p: PayloadInternationalStep): InternationalStep => ({
  id: sourceNumberId(p),
  step_label: p.stepLabel ?? "",
  title: p.title,
  description: p.description ?? "",
  sort_order: p.order ?? 0,
});

const mapInternationalWhyItem = (p: PayloadInternationalWhyItem): InternationalWhyItem => ({
  id: sourceNumberId(p),
  title: p.title,
  description: p.description ?? "",
  sort_order: p.order ?? 0,
});

const mapInternationalTreatment = (p: PayloadInternationalTreatment): InternationalPopularTreatment => ({
  id: sourceNumberId(p),
  name: p.name,
  saving: p.saving ?? "",
  sort_order: p.order ?? 0,
});

const mapHeroSlide = (p: PayloadHeroSlide, index: number): HeroSlideDb => {
  const image = populatedMedia(p.image);
  return {
    id: `slide-${index + 1}`,
    eyebrow: p.eyebrow ?? null,
    title: p.title ?? null,
    subtitle: p.subtitle ?? null,
    description: p.description ?? null,
    ctaText: p.ctaText ?? null,
    ctaUrl: p.ctaUrl ?? null,
    imageSrc: image?.url ?? p.imageUrl ?? "",
    imageAlt: image?.alt ?? p.imageAlt ?? p.title ?? null,
    imagePosition: p.imagePosition ?? null,
    imageSize: p.imageSize ?? null,
    preserveFullImage: p.preserveFullImage ?? false,
    order: index + 1,
    published: true,
  };
};

const mapFaqItem = (p: PayloadFaqItem): FaqItem => ({
  id: sourceId(p),
  question: p.question,
  answer: p.answer ?? "",
  category: p.category ?? null,
  sort_order: p.order ?? 0,
});

const mapVideo = (p: PayloadVideo): Video => ({
  id: sourceId(p),
  title: p.title,
  url: p.url,
  thumbnail: p.thumbnail ?? null,
  description: p.description ?? null,
  category: p.category ?? "",
  doctor: p.doctor ?? null,
  topic: p.topic ?? null,
  treatment: p.treatment ?? null,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapCareerPosition = (p: PayloadCareerPosition): CareerPosition => ({
  id: sourceId(p),
  title: p.title,
  slug: p.slug,
  department: p.department ?? null,
  type: p.type ?? null,
  location: p.location ?? null,
  description: p.description ?? null,
  requirements: strings(p.requirements, "value"),
  benefits: strings(p.benefits, "value"),
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapCommunityArticle = (p: PayloadCommunityArticle): CommunityArticle => ({
  id: sourceId(p),
  title: p.title,
  description: p.description ?? null,
  image: p.imageUrl ?? null,
  imageAlt: p.imageAlt ?? null,
  href: p.href ?? null,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapTimelineEvent = (p: PayloadTimelineEvent): TimelineEvent => ({
  id: sourceId(p),
  year: p.year,
  caption: p.caption ?? "",
  heading: p.heading,
  body: p.body ?? "",
  imageSrc: p.imageUrl ?? "",
  imageAlt: p.imageAlt ?? null,
  imagePosition: p.imagePosition ?? null,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapPublication = (p: PayloadPublication): Publication => ({
  id: sourceId(p),
  title: p.displayTitle?.trim() ? p.displayTitle : p.title,
  displayTitle: p.displayTitle,
  originalTitle: p.title,
  authors: p.authors ?? null,
  journal: p.journal ?? null,
  year: p.year ?? 0,
  doi: p.doi ?? null,
  url: p.url ?? null,
  abstract: p.abstract ?? null,
  order: p.order ?? 0,
  published: true, // visibility is decided by the CMS (drafts model)
});

const mapSiteStat = (p: PayloadSiteStat): PayloadSiteStatRow => ({
  key: p.key,
  display_value: p.displayValue ?? null,
  ...(p.originalDisplayValue !== undefined ? { original_display_value: p.originalDisplayValue } : {}),
  numeric_value: p.numericValue ?? null,
  suffix: p.suffix ?? null,
  label: p.label ?? "",
  sort_order: p.order ?? 0,
});

const mapFeatureCard = (p: PayloadFeatureCard): PayloadFeatureCardRow => ({
  slug: p.slug,
  title: p.title,
  description: p.description ?? "",
  image_src: p.imageUrl ?? "",
  image_alt: p.imageAlt ?? "",
  href: p.href ?? "",
  cta: p.cta ?? "",
});

const mapBrandLogo = (p: PayloadBrandLogo): PayloadBrandLogoRow => ({
  slug: p.slug,
  name: p.name,
  logo_src: p.logoUrl ?? "",
});

const mapPricingComparisonRow = (p: PayloadPricingComparisonRow): PayloadPricingComparisonRowShape => ({
  ada: p.ada ?? null,
  treatment: p.treatment,
  roomchang_price: p.roomchangPrice ?? "",
  australia_price: p.australiaPrice ?? "",
  singapore_price: p.singaporePrice ?? null,
  sort_order: p.order ?? 0,
});

const mapNewsArticle = (p: PayloadNewsArticle): PayloadNewsArticleShape => ({
  id: sourceId(p),
  slug: p.slug,
  date: p.date ?? "",
  title: p.title,
  description: p.description ?? "",
  image: p.imageUrl ?? "",
  imageAlt: p.imageAlt ?? "",
  body: strings(p.body, "paragraph"),
});

const mapCommunityArticleDetail = (p: PayloadCommunityArticleDetail): PayloadCommunityArticleShape => ({
  ...mapNewsArticle(p),
  href: p.href ?? null,
  images: strings(p.images, "url"),
});

// ── public API (mirrors data.ts signatures) ─────────────────────────────────

const cachedPublicationsWebsiteText = unstable_cache(async (locale: string) => {
  const docs = await payloadFind<PayloadDocBase & { _status?: string }>("website-text", {
    locale, "fallback-locale": "none", draft: "false", "where[_status][equals]": "published",
  }, false, 2500, false);
  return docs.filter(doc => doc._status === "published");
}, ["roomchang-publications-website-text-v1"], PUBLICATIONS_CACHE_OPTIONS);

export async function getPayloadWebsiteText(locale: string, { cachePublished = false } = {}): Promise<unknown[]> {
  if (cachePublished && !(await previewMode())) return cachedPublicationsWebsiteText(locale);
  return payloadFind("website-text", { locale, "fallback-locale": "none" });
}

export async function getPayloadWarrantyTerms(): Promise<{ exists: boolean; terms: WarrantyTerms | null }> {
  const docs = await payloadFind<{ page?: unknown; copy?: unknown } | null>("website-text", {
    locale: "en", "fallback-locale": "none", "where[page][equals]": "warranty", limit: "2",
  });
  if (docs.length === 0) return { exists: false, terms: null };
  const [doc] = docs;
  if (docs.length !== 1 || doc?.page !== "warranty" || !doc.copy || typeof doc.copy !== "object" ||
      !Object.hasOwn(doc.copy, "warranty.terms")) {
    throw new CmsContentError("warranty terms");
  }
  const terms = (doc.copy as Record<string, unknown>)["warranty.terms"];
  if (validateWarrantyTerms(terms) !== true) throw new CmsContentError("warranty terms");
  return { exists: true, terms: terms as WarrantyTerms | null };
}

export async function getPayloadServices(): Promise<Service[]> {
  const docs = await payloadFind<PayloadService>("services", {
    sort: "order",
    depth: "1", // populate section media uploads (Media Library picker)
  });
  return docs.map(mapService);
}

export async function getPayloadServiceBySlug(slug: string): Promise<Service | null> {
  const docs = await payloadFind<PayloadService>("services", {
    "where[slug][equals]": slug,
    limit: "1",
    depth: "1",
  });
  return docs[0] ? mapService(docs[0]) : null;
}

export async function getPayloadDoctors(): Promise<Doctor[]> {
  const docs = await payloadFind<PayloadDoctor>("doctors", {
    sort: "order",
  });
  return docs.map(mapDoctor);
}

export async function getPayloadDoctorDepartments(): Promise<DoctorDepartment[]> {
  const docs = await payloadFind<PayloadDoctorDepartment>("doctor-departments", { sort: "order" });
  return docs.flatMap(({ id, name, order, legacyCode }) => {
    const heading = name?.trim();
    const position = typeof order === "number" && Number.isFinite(order) ? order : 0;
    return heading ? [{ id: String(id), name: heading, order: position, legacyCode: legacyCode ?? undefined }] : [];
  });
}

/** Appointment validation must ignore draft-mode cookies and preview credentials. */
export async function getPublishedPayloadDoctorNames(): Promise<{
  name: string | Record<string, string | null>;
  department: string;
}[]> {
  return payloadFind("doctors", { locale: "all", draft: "false" }, false, 15000, false);
}

export async function getPayloadBranches(): Promise<Branch[]> {
  const docs = await payloadFind<PayloadBranch>("branches", {
    sort: "order",
    depth: "1",
  });
  return docs.map(mapBranch);
}

export async function getPayloadPricingCategories(): Promise<PricingCategory[]> {
  const [categories, items] = await Promise.all([
    payloadFind<PayloadPricingCategory>("pricing-categories", { sort: "order" }),
    payloadFind<PayloadPricingItem>("pricing-items", { sort: "order", depth: "1" }),
  ]);
  const itemsByCategory = new Map<string, PricingItem[]>();
  for (const item of items) {
    const mapped = mapPricingItem(item, categories);
    const categoryItems = itemsByCategory.get(mapped.categoryId);
    if (categoryItems) categoryItems.push(mapped);
    else itemsByCategory.set(mapped.categoryId, [mapped]);
  }
  return categories.map((category) => mapPricingCategory(
    category,
    itemsByCategory.get(sourceId(category))?.slice() ?? [],
  ));
}

export async function getPayloadTestimonials(): Promise<Testimonial[]> {
  const docs = await payloadFind<PayloadTestimonial>("testimonials", {
    sort: "order",
  });
  return docs.map(mapTestimonial);
}

export async function getPayloadTechnology(): Promise<TechnologyItem[]> {
  const docs = await payloadFind<PayloadTechnology>("technology", {
    sort: "order",
    depth: "1",
  });
  return docs.map(mapTechnology);
}

const technologyMenuQuery = {
  draft: "false",
  "fallback-locale": "none",
  "where[showInTechnologyMenu][equals]": "true",
  sort: "order,id",
};
type TechnologyMenuRecord = {
  name?: unknown;
  slug?: unknown;
  showInTechnologyMenu?: unknown;
};

const readPreviewTechnologyMenu = unstable_cache((locale: string) => payloadFind<TechnologyMenuRecord>("technology", {
  ...technologyMenuQuery,
  locale,
  "select[name]": "true",
  "select[slug]": "true",
  "select[order]": "true",
  "select[showInTechnologyMenu]": "true",
}, false, 2500), ["roomchang-preview-technology-menu"], { revalidate: 5 });

export async function getPayloadTechnologyMenu(locale: string): Promise<TechnologyMenuLink[]> {
  if (!isPayloadSource()) return [];

  try {
    const docs = isProductionContent()
      ? await payloadFind<TechnologyMenuRecord>("technology", { ...technologyMenuQuery, locale, view: "technology-menu" }, false, 2500)
      : await readPreviewTechnologyMenu(locale);

    return docs.flatMap((doc) => {
      const { name, slug, showInTechnologyMenu } = doc ?? {};
      if (showInTechnologyMenu !== true || typeof name !== "string" || !name.trim() ||
          typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return [];
      return [{ label: name.trim(), href: `/technology/${slug}` }];
    });
  } catch (error) {
    // The shared header still has its built-in links when the CMS cannot supply additions.
    unstable_rethrow(error);
    return [];
  }
}

export async function getPayloadTechnologyBySlug(slug: string): Promise<TechnologyItem | null> {
  const docs = await payloadFind<PayloadTechnology>("technology", {
    "where[slug][equals]": slug,
    limit: "1",
    depth: "1",
  });
  return docs[0] ? mapTechnology(docs[0]) : null;
}

export async function getPayloadClinicalCases(): Promise<ClinicalCase[]> {
  const docs = await payloadFind<PayloadClinicalCase>("clinical-cases", {
    sort: "order",
  });
  return docs.map(mapClinicalCase);
}

export async function getPayloadClinicalCaseBySlug(slug: string): Promise<ClinicalCase | null> {
  const docs = await payloadFind<PayloadClinicalCase>("clinical-cases", {
    "where[slug][equals]": slug,
    limit: "1",
  });
  return docs[0] ? mapClinicalCase(docs[0]) : null;
}

export async function getPayloadInternationalSteps(): Promise<InternationalStep[]> {
  const docs = await payloadFind<PayloadInternationalStep>("international-steps", { sort: "order" });
  return docs.map(mapInternationalStep);
}

export async function getPayloadInternationalWhyItems(): Promise<InternationalWhyItem[]> {
  const docs = await payloadFind<PayloadInternationalWhyItem>("international-why-items", { sort: "order" });
  return docs.map(mapInternationalWhyItem);
}

export async function getPayloadInternationalPopularTreatments(): Promise<InternationalPopularTreatment[]> {
  const docs = await payloadFind<PayloadInternationalTreatment>("international-treatments", { sort: "order" });
  return docs.map(mapInternationalTreatment);
}

export async function getPayloadHeroSlides(): Promise<HeroSlideDb[]> {
  const doc = await getPayloadHomepageDoc();
  return (doc?.slides ?? []).map(mapHeroSlide);
}

export async function getPayloadHomepageSettings(): Promise<PayloadHomepageSettings | null> {
  const doc = await getPayloadHomepageDoc();
  if (!doc) return null;

  return {
    showCaptions: doc.showCaptions === true,
    heroPill: doc.heroPill ?? null,
    heroButtons: (doc.heroButtons ?? []).flatMap((button) =>
      button.label && button.url ? [{ label: button.label, url: button.url }] : [],
    ),
  };
}

export async function getPayloadHomeServices(): Promise<HomeServicesText | null> {
  const docs = await payloadFind<HomeServicesText>('home-services', { limit: '1', sort: 'id', 'fallback-locale': 'none' });
  return docs[0] ?? null;
}

export async function getPayloadFaqItems(): Promise<FaqItem[]> {
  const docs = await payloadFind<PayloadFaqItem>("faq-items", {
    sort: "order",
  });
  return docs.map(mapFaqItem);
}

export async function getPayloadVideos(category?: string): Promise<Video[]> {
  const locale = await payloadLocale();
  const params: Record<string, string> = {
    sort: "order",
    locale,
    "fallback-locale": "none",
  };
  if (category) params["where[category][equals]"] = category;
  const docs = await payloadFind<PayloadVideo>("videos", params);
  if (locale === "en" || docs.every((video) => video.title?.trim())) return docs.map(mapVideo);

  // Keep inherited English distinct so reviewed per-video copy can take precedence.
  let englishTitles = new Map<string, string>();
  try {
    const english = await payloadFind<PayloadVideo>("videos", { ...params, locale: "en" }, false);
    englishTitles = new Map(english.map((video) => [String(video.id), video.title]));
  } catch (error) {
    unstable_rethrow(error);
  }
  return docs.map((video) => ({
    ...mapVideo(video),
    fallbackTitle: englishTitles.get(String(video.id))?.trim(),
  }));
}

export async function getPayloadCareerPositions(): Promise<CareerPosition[]> {
  const docs = await payloadFind<PayloadCareerPosition>("career-positions", {
    sort: "order",
  });
  return docs.map(mapCareerPosition);
}

export async function getPayloadCareerPositionBySlug(slug: string): Promise<CareerPosition | null> {
  const docs = await payloadFind<PayloadCareerPosition>("career-positions", {
    "where[slug][equals]": slug,
    limit: "1",
  });
  return docs[0] ? mapCareerPosition(docs[0]) : null;
}

export async function getPayloadCommunityArticles(): Promise<CommunityArticle[]> {
  const docs = await payloadFind<PayloadCommunityArticle>("community-articles", {
    sort: "order",
  });
  return docs.map(mapCommunityArticle);
}

export async function getPayloadTimelineEvents(): Promise<TimelineEvent[]> {
  const docs = await payloadFind<PayloadTimelineEvent>("timeline-events", {
    sort: "order",
    "fallback-locale": "none",
  });
  return docs.map(mapTimelineEvent);
}

const publicationQuery = { sort: "-year,order", "fallback-locale": "none" };

const cachedPublications = unstable_cache(async (locale: string) => {
  const docs = await payloadFind<PayloadPublication>("publications", {
    ...publicationQuery, locale, draft: "false",
    "where[_status][equals]": "published",
  }, false, 2500, false);
  return docs.filter(doc => doc._status === "published" && doc.published !== false).map(mapPublication);
}, ["roomchang-publications-v1"], PUBLICATIONS_CACHE_OPTIONS);

export async function getPayloadPublications({ cachePublished = false } = {}): Promise<Publication[]> {
  if (cachePublished && !(await previewMode())) return cachedPublications(await payloadLocale());
  const docs = await payloadFind<PayloadPublication>("publications", publicationQuery);
  return docs.map(mapPublication);
}

export async function getPayloadSiteStats(keys?: readonly string[]): Promise<PayloadSiteStatRow[]> {
  const docs = await payloadFind<PayloadSiteStat>("site-stats", {
    sort: "order",
    "fallback-locale": "none",
  });
  const keySet = keys ? new Set<string>(keys) : null;
  return docs.filter((doc) => !keySet || keySet.has(doc.key)).map(mapSiteStat);
}

export async function getPayloadFeatureCards(): Promise<PayloadFeatureCardRow[]> {
  const docs = await payloadFind<PayloadFeatureCard>("feature-cards", { sort: "order" });
  return docs.map(mapFeatureCard);
}

export async function getPayloadBrandLogos(): Promise<PayloadBrandLogoRow[]> {
  const docs = await payloadFind<PayloadBrandLogo>("brand-logos", { sort: "order" });
  return docs.map(mapBrandLogo);
}

export async function getPayloadPartnerGroups(): Promise<PayloadPartnerGroup[]> {
  const locale = await payloadLocale();
  const [categories, partners] = await Promise.all([
    payloadFind<PayloadPartnerCategory>("partner-categories", { sort: "order", locale: "all", "fallback-locale": "none" }),
    payloadFind<PayloadPartner>("partners", { sort: "order", depth: "1" }),
  ]);

  return categories.map((category) => {
    const id = sourceId(category);
    // Raw locale values distinguish explicit English-looking text from an English fallback.
    const names = category.name;
    const selectedTitle = typeof names === "string" ? null : names?.[locale];
    const hasSelectedTitle = Boolean(selectedTitle?.trim());
    return {
      id,
      title: hasSelectedTitle ? selectedTitle! : (typeof names === "string" ? names : names?.en) ?? "",
      titleIsFallback: !hasSelectedTitle,
      sortOrder: category.order ?? 0,
      partners: partners
        .filter((partner) => relationSourceId(partner.category, partner.sourceCategoryId, [category]) === id)
        .map((partner) => ({
          name: partner.name,
          ...(partner.logoUrl ? { logo: partner.logoUrl } : {}),
          ...(partner.website ? { website: partner.website } : {}),
        })),
    };
  });
}

export async function getPayloadPricingComparisonSet(
  slug: string,
): Promise<PayloadPricingComparisonSetShape | null> {
  const sets = await payloadFind<PayloadPricingComparisonSet>("pricing-comparison-sets", {
    "where[slug][equals]": slug,
    limit: "1",
  });
  const set = sets[0];
  if (!set) return null;

  const setId = sourceId(set);
  const rows = await payloadFind<PayloadPricingComparisonRow>("pricing-comparison-rows", {
    sort: "order",
    depth: "1",
  });

  return {
    exchange_rate: set.exchangeRate ?? null,
    source_note: set.sourceNote ?? null,
    last_updated: set.lastUpdated ?? null,
    pricing_comparison_rows: rows
      .filter((row) => relationSourceId(row.set, row.sourceSetId, [set]) === setId)
      .map(mapPricingComparisonRow),
  };
}

export async function getPayloadNewsArticles(): Promise<PayloadNewsArticleShape[]> {
  const docs = await payloadFind<PayloadNewsArticle>("news-articles", {
    sort: "order",
  });
  return docs.map(mapNewsArticle);
}

export async function getPayloadNewsArticleBySlug(slug: string): Promise<PayloadNewsArticleShape | null> {
  const docs = await payloadFind<PayloadNewsArticle>("news-articles", {
    "where[slug][equals]": slug,
    limit: "1",
  });
  return docs[0] ? mapNewsArticle(docs[0]) : null;
}

export async function getPayloadCommunityArticleDetails(): Promise<PayloadCommunityArticleShape[]> {
  const docs = await payloadFind<PayloadCommunityArticleDetail>("community-articles", {
    sort: "order",
  });
  return docs.map(mapCommunityArticleDetail);
}

export async function getPayloadCommunityArticleBySlug(slug: string): Promise<PayloadCommunityArticleShape | null> {
  const docs = await payloadFind<PayloadCommunityArticleDetail>("community-articles", {
    "where[slug][equals]": slug,
    limit: "1",
  });
  return docs[0] ? mapCommunityArticleDetail(docs[0]) : null;
}

// ─── Custom Pages (CMS "pages" collection → /{locale}/{slug} catch-all) ─────

export type PayloadCmsPage = {
  title: string | null;
  slug: string;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImage: string | null;
  sections: { sections: Record<string, unknown>[] } | null;
};

type PayloadPageDoc = PayloadDocBase & {
  title?: string | null;
  slug?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoImage?: string | null;
  sections?: PayloadSectionBlock[] | null;
  published?: boolean | null;
};

/** One CMS-authored page by web address. Null when none exists (→ 404). */
export async function getPayloadCmsPage(slug: string): Promise<PayloadCmsPage | null> {
  const docs = await payloadFind<PayloadPageDoc>("pages", {
    "where[slug][equals]": slug,
    limit: "1",
    depth: "1", // sections may carry Media Library uploads
  });
  const d = docs[0];
  if (!d) return null;
  return {
    title: d.title ?? null,
    slug: d.slug ?? slug,
    seoTitle: d.seoTitle ?? null,
    seoDescription: d.seoDescription ?? null,
    seoImage: d.seoImage ?? null,
    sections: sectionsFromPayload(d.sections, null),
  };
}
