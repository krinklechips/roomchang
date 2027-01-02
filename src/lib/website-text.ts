import { isStructurallySame, parse } from "@formatjs/icu-messageformat-parser";
import registry from "./website-text-registry.json";
import { isWebsiteTextUrl } from "./website-text-urls";

type WebsiteTextField = {
  key: string;
  english: string;
  kind?: "text" | "image" | "link" | "warranty" | "toggle";
  schemes?: string[];
};
type WebsiteTextPage = { page: string; shared?: boolean; fields: WebsiteTextField[] };

const pages = new Map((registry as WebsiteTextPage[]).map(page => [page.page, page]));
const unsafeKeys = new Set(["__proto__", "prototype", "constructor"]);
const owns = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

export const PRICING_SAVINGS_DEFAULT = "40–70%";

const LEGAL_NAMESPACES = {
  "privacy-policy": "privacyPolicy",
  "terms-of-service": "termsOfService",
  "cookie-policy": "cookiePolicy",
  disclaimer: "disclaimer",
  "booking-policy": "bookingPolicy",
} as const;

const legalMetadata = Object.entries(LEGAL_NAMESPACES).map(([page, namespace]) => {
  const fields = pages.get(page)?.fields ?? [];
  const meta = Object.fromEntries(fields
    .filter(field => field.key.startsWith(namespace + ".meta."))
    .map(field => [field.key.slice(namespace.length + ".meta.".length), field.english]));
  return [namespace, meta] as const;
});

export function withLegalMetadataDefaults(messages: Record<string, unknown>): Record<string, unknown> {
  return {
    ...messages,
    ...Object.fromEntries(legalMetadata.map(([namespace, meta]) => [
      namespace, { ...messages[namespace] as Record<string, unknown>, meta },
    ])),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function docPage(doc: unknown): WebsiteTextPage | undefined {
  if (!isRecord(doc) || !owns(doc, "page") || typeof doc.page !== "string") return;
  return pages.get(doc.page);
}

/** Keep each page's owning locale before duplicate detection in the overlay. */
export function selectWebsiteTextDocuments(localDocs: unknown[], englishDocs: unknown[], locale: string): unknown[] {
  if (locale === "en") return localDocs;
  return [
    ...localDocs.filter(doc => docPage(doc)?.shared !== true),
    ...englishDocs.filter(doc => docPage(doc)?.shared === true),
  ];
}

function validMessage(value: string, reference: string, localizedReference: string): boolean {
  if (value === "") return true;
  try {
    const parsed = parse(value);
    return isStructurallySame(parse(reference), parsed).success ||
      (localizedReference !== reference && isStructurallySame(parse(localizedReference), parsed).success);
  } catch {
    return false;
  }
}

/** CMS copy may replace registered string leaves, never catalogue structure. */
export function overlayWebsiteText(base: Record<string, unknown>, docs: unknown): Record<string, unknown> {
  if (!Array.isArray(docs)) return base;
  const unique = new Map<WebsiteTextPage, Record<string, unknown> | null>();
  for (const doc of docs) {
    const definition = docPage(doc);
    if (!definition) continue;
    // Reject the entire ambiguous page even if one duplicate has malformed copy.
    unique.set(definition, unique.has(definition) ? null : doc);
  }

  let messages = base;
  for (const [definition, doc] of unique) {
    if (!doc || !owns(doc, "copy") || !isRecord(doc.copy)) continue;
    for (const field of definition.fields) {
      if (field.kind === "warranty" || !owns(doc.copy, field.key)) continue;
      const value = doc.copy[field.key];
      const parts = field.key.split(".");
      if (parts.some(part => unsafeKeys.has(part)) || typeof value !== "string" || value.length > 20000) continue;
      let original: unknown = base;
      for (const part of parts) original = isRecord(original) && owns(original, part) ? original[part] : undefined;
      if (typeof original !== "string") continue;
      if (field.kind === "image" || field.kind === "link") {
        if (!isWebsiteTextUrl(value, field.schemes ?? [], field.kind === "image")) continue;
      } else if (field.kind === "toggle") {
        if (value !== "true" && value !== "false") continue;
      } else if (!validMessage(value, field.english, definition.shared ? field.english : original)) {
        continue;
      }

      if (messages === base) messages = structuredClone(base);
      let parent = messages;
      for (const part of parts.slice(0, -1)) parent = parent[part] as Record<string, unknown>;
      parent[parts[parts.length - 1]] = value;
    }
  }
  return messages;
}
