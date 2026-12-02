import { notFound } from "next/navigation";
import { publicationsHtmlCacheEnabled } from "@/lib/publications-cache";
import PublicationsPage from "../publications/page";

export { generateMetadata } from "../publications/page";

// Only middleware can reach this published render. Drafts stay on the original page.
export const dynamic = "force-static";
export const revalidate = 60;

export default function RenderedPublicationsPage(props: Parameters<typeof PublicationsPage>[0]) {
  if (!publicationsHtmlCacheEnabled()) notFound();
  return <PublicationsPage {...props} />;
}
