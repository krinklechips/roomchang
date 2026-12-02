import { isStructurallySame, parse } from "@formatjs/icu-messageformat-parser";
import registry from "./website-text-registry.json";

const pages = new Map(registry.map(page => [page.page, page.fields]));
const unsafeKeys = new Set(["__proto__", "prototype", "constructor"]);
const owns = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validMessage(value: string, reference: string): boolean {
  if (value === "") return true;
  try {
    return isStructurallySame(parse(reference), parse(value)).success;
  } catch {
    return false;
  }
}

/** CMS copy may replace registered string leaves, never catalogue structure. */
export function overlayWebsiteText(base: Record<string, unknown>, docs: unknown): Record<string, unknown> {
  if (!Array.isArray(docs)) return base;
  const unique = new Map<string, Record<string, unknown> | null>();
  for (const doc of docs) {
    if (!isRecord(doc) || !owns(doc, "page") || typeof doc.page !== "string" || !pages.has(doc.page)) continue;
    // Reject the entire ambiguous page even if one duplicate has malformed copy.
    unique.set(doc.page, unique.has(doc.page) ? null : doc);
  }

  let messages = base;
  for (const [page, doc] of unique) {
    if (!doc || !owns(doc, "copy") || !isRecord(doc.copy)) continue;
    for (const field of pages.get(page)!) {
      if (!owns(doc.copy, field.key)) continue;
      const value = doc.copy[field.key];
      const parts = field.key.split(".");
      if (parts.some(part => unsafeKeys.has(part)) || typeof value !== "string") continue;
      let original: unknown = base;
      for (const part of parts) original = isRecord(original) && owns(original, part) ? original[part] : undefined;
      if (typeof original !== "string" || !validMessage(value, field.english)) continue;

      if (messages === base) messages = structuredClone(base);
      let parent = messages;
      for (const part of parts.slice(0, -1)) parent = parent[part] as Record<string, unknown>;
      parent[parts[parts.length - 1]] = value;
    }
  }
  return messages;
}
