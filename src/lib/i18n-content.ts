import { getLocale } from "next-intl/server";
import { LOCALE_TO_LANG } from "@/i18n/routing";
import { supabase } from "./supabase";
import publishedCopy from "./published-kh-cn-copy.json";

/**
 * Locale-aware content overlay.
 *
 * Page/section text lives in the DB in English. Translations are stored in the
 * `content_translations` table keyed by (entity_type, entity_id, locale, field),
 * with `value` (jsonb) mirroring the source field's shape (string, array, or
 * object). These helpers fetch the active-locale overrides so callers can merge
 * them over the English base, falling back to English for any missing field.
 *
 * On the default locale (en) — or if no request locale is available — they
 * return empty, so the English source is used unchanged.
 */

type FieldMap = Record<string, unknown>;
const releaseCopy: Record<string, Record<string, Record<string, FieldMap>>> = publishedCopy;

// Published CMS labels have longer slugs than the existing public branch URLs.
const branchCopyIds: Record<string, string> = {
  "sisowath-high-school": "main-hospital-sisowath-high-school",
  "rose-condo": "rose-condo-bassac-garden-city",
  "aeon-mall": "aeon-mall-sen-sok",
  "fun-mall": "fun-mall-tk",
};

async function activeLocale(): Promise<string | null> {
  try {
    return await getLocale();
  } catch {
    return null; // called outside a request (e.g. build-time static gen of /en)
  }
}

/** Translated fields for a single entity. Empty on `en` / no translations. */
export async function getTranslatedFields(
  entityType: string,
  entityId: string | number,
): Promise<FieldMap> {
  return (await getTranslatedFieldsBatch(entityType, [entityId])).get(String(entityId)) ?? {};
}

function getPublishedFields(locale: string, entityType: string, id: string): FieldMap | undefined {
  const copy = releaseCopy[locale]?.[entityType];
  if (!copy) return undefined;
  const copyId = entityType === "branch" ? branchCopyIds[id] ?? id : id;
  if (!Object.hasOwn(copy, copyId)) return undefined;
  const fields = copy[copyId];
  if (entityType === "career_position" && typeof fields.description === "string") {
    return { ...fields, shortDescription: fields.description };
  }
  return fields;
}

/** Translated fields for many entities at once → Map<entityId, fields>. */
export async function getTranslatedFieldsBatch(
  entityType: string,
  entityIds: (string | number)[],
): Promise<Map<string, FieldMap>> {
  const map = new Map<string, FieldMap>();
  const locale = await activeLocale();
  if (!locale || locale === "en" || entityIds.length === 0) return map;
  const ids = entityIds.map(String);

  const { data, error } = await supabase
    .from("content_translations")
    .select('entity_id, field, value')
    .eq("entity_type", entityType)
    .eq("locale", LOCALE_TO_LANG[locale] ?? locale)
    .in("entity_id", ids);

  for (const row of (error ? [] : data ?? []) as { entity_id: string; field: string; value: unknown }[]) {
    if (row.value === null || row.value === undefined) continue;
    if (!map.has(row.entity_id)) map.set(row.entity_id, {});
    map.get(row.entity_id)![row.field] = row.value;
  }
  // Published release text overrides legacy translations only on existing records.
  for (const id of ids) {
    const fields = getPublishedFields(locale, entityType, id);
    if (fields) map.set(id, { ...map.get(id), ...fields });
  }
  return map;
}

/** Overlay translated fields onto an English base object. */
export function mergeTranslation<T extends object>(base: T, fields: FieldMap): T {
  if (!fields || Object.keys(fields).length === 0) return base;
  return { ...base, ...fields } as T;
}
