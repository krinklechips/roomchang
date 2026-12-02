import { Fragment, type ReactElement, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { SiteShell } from "@/components/site/site-shell";
import { Link } from "@/i18n/navigation";

type LegalPageProps = {
  translate: (key: string) => string;
  backLinkKey?: "backToHome" | "backLink";
  titleKey?: "title" | "pageTitle";
  sections: Readonly<Record<string, readonly (string | ReactElement)[]>>;
};

export function LegalPage({ translate, backLinkKey = "backToHome", titleKey = "title", sections }: LegalPageProps) {
  return (
    <SiteShell>
      <div className="border-b border-[color:var(--border-strong)] bg-[color:var(--surface)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-20 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--brand)] transition hover:text-[color:var(--brand-deep)]"
          >
            <ArrowLeft size={13} strokeWidth={2.5} aria-hidden="true" /> {translate(backLinkKey)}
          </Link>
          <h1 className="mt-4 font-display text-5xl leading-none text-[color:var(--text-main)] sm:text-6xl">
            {translate(titleKey)}
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-20 lg:px-8">
        <div className="space-y-8 text-base leading-8 text-[color:var(--text-soft)]">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[color:var(--brand)]">
            {translate("lastUpdated")}
          </p>

          {Object.entries(sections).map(([headingKey, blocks]) => (
            <section key={headingKey} className="space-y-4">
              <h2 className="font-display text-3xl leading-tight text-[color:var(--text-main)]">
                {translate(headingKey)}
              </h2>
              {blocks.map((block, index) => (
                <Fragment key={index}>{typeof block === "string" ? <p>{block}</p> : block}</Fragment>
              ))}
            </section>
          ))}
        </div>
      </div>
    </SiteShell>
  );
}

export function LegalList({ items }: { items: readonly ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-6">
      {items.map((item, index) => <li key={index}>{item}</li>)}
    </ul>
  );
}
