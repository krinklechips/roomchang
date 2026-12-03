import descriptor from "./site-settings-fields.json";

const DEFAULT_CDN = "https://pub-2b835c19d8644293b271deaeb97352b1.r2.dev";
const cdn = process.env.NEXT_PUBLIC_CDN_URL || DEFAULT_CDN;

export const SITE_SETTINGS_DEFAULTS: Record<string, string> = Object.fromEntries(
  descriptor.fields.map(({ key, english }) => [
    key.slice("siteSettings.".length),
    english.startsWith(`${DEFAULT_CDN}/`) ? `${cdn}${english.slice(DEFAULT_CDN.length)}` : english,
  ]),
);

function record(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return;
  const prototype = Object.getPrototypeOf(value);
  if (prototype === Object.prototype || prototype === null) return value as Record<string, unknown>;
}

/** Read the known shared settings from the request's validated messages. */
export function siteSettingsFromMessages(messages: unknown): Record<string, string> {
  const catalog = record(messages);
  const settings = catalog && Object.hasOwn(catalog, "siteSettings") ? record(catalog.siteSettings) : undefined;
  if (!settings) return SITE_SETTINGS_DEFAULTS;

  return Object.fromEntries(Object.entries(SITE_SETTINGS_DEFAULTS).map(([key, fallback]) => {
    const value = Object.hasOwn(settings, key) ? settings[key] : undefined;
    return [key, typeof value === "string" ? value : fallback];
  }));
}
