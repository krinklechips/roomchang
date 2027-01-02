import descriptor from "./announcement-fields.json";
import { isWebsiteTextUrl } from "./website-text-urls";

export const ANNOUNCEMENT_DEFAULTS = Object.fromEntries(
  descriptor.fields.map(({ key, english }) => [key.slice("announcement.".length), english]),
);

export type SiteAnnouncement = {
  imageUrl: string;
  imageAlt: string;
  label: string;
  closeLabel: string;
};

export function announcementFromMessages(messages: Record<string, unknown>): SiteAnnouncement | undefined {
  const announcement = messages.announcement;
  if (!announcement || typeof announcement !== "object" || Array.isArray(announcement)) return;
  const { enabled, imageUrl, imageAlt, label, closeLabel } = announcement as Record<string, unknown>;

  if (
    enabled !== "true" ||
    typeof imageUrl !== "string" || !isWebsiteTextUrl(imageUrl, ["https", "relative"], true) ||
    typeof imageAlt !== "string" || !imageAlt.trim() ||
    typeof label !== "string" || typeof closeLabel !== "string"
  ) return;

  return { imageUrl, imageAlt: imageAlt.trim(), label, closeLabel };
}
