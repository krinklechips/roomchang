import "server-only";
import { getMessages } from "next-intl/server";
import { siteSettingsFromMessages } from "./site-settings";

export async function getSiteSettings(locale?: string) {
  return siteSettingsFromMessages(await getMessages(locale === undefined ? undefined : { locale }));
}
