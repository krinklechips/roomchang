import { SiteShell } from "@/components/site/site-shell";
import { ClinicalResultsGrid } from "@/components/sections/clinical-results-grid";
import { getClinicalCases } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase-server";
import { getPayloadSiteStats, isPayloadSource } from "@/lib/payload-source";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { hasSiteStatValue, resolveSiteStat } from "@/lib/site-stats";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("clinicalResults.meta");
  return {
    title: t("title"),
    description: t("description"),
  };
}

type DisplayStat = { display_value: string; label: string };

export default async function ClinicalResultsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("clinicalResults");
  const tStat = await getTranslations("clinicalResults.stat");

  const FALLBACK_STATS: Record<string, DisplayStat> = {
    clinical_experience: { display_value: "30 yrs", label: tStat("clinicalExperience") },
    specialist_dentists: { display_value: "37", label: tStat("specialistDentists") },
    patients_treated: { display_value: "100,000+", label: tStat("patientsTreated") },
  };

  const payload = isPayloadSource();
  const { data: statsData, error } = payload
    ? { data: await getPayloadSiteStats(), error: null }
    : await supabaseServer
        .from("site_stats")
        .select("key, display_value, label")
        .order("sort_order");

  if (error) {
    console.error("[ClinicalResultsPage] site_stats fetch failed:", error.message);
  }

  const stat = (key: string) => {
    const row = statsData?.find((s) => s.key === key);
    return payload && !hasSiteStatValue(row)
      ? null
      : resolveSiteStat(row, FALLBACK_STATS[key] ?? { display_value: "—", label: key });
  };
  const stats = [stat("clinical_experience"), stat("specialist_dentists"), stat("patients_treated")]
    .filter((item) => item !== null);
  const cases = await getClinicalCases();

  return (
    <SiteShell>
      {/* Header */}
      <div className="border-b border-[color:var(--border-strong)] bg-[color:var(--surface)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-20 lg:px-8 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--brand)]">
              {t("hero.eyebrow")}
            </p>
            <h1 className="mt-3 font-display text-5xl leading-none text-[color:var(--text-main)] sm:text-6xl">
              {t("hero.heading")}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[color:var(--text-soft)]">
              {t("hero.body")}
            </p>
          </div>
          <div className="hidden lg:flex lg:justify-end">
            <div className="grid grid-cols-3 gap-3">
              {[
                stat("patients_treated"),
                stat("clinical_experience"),
                stat("specialist_dentists"),
              ].filter((item) => item !== null).map((item) => (
                <div key={item.label} className="rounded-2xl border border-[color:var(--border-strong)] bg-white px-5 py-4 shadow-[0_8px_24px_rgba(57,28,45,0.06)]">
                  <p className="font-display text-2xl text-[color:var(--brand-deep)]">{item.display_value}</p>
                  <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--text-soft)]">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Stats band */}
      {stats.length > 0 && <div className="border-b border-[color:var(--border-strong)] bg-[color:var(--brand)]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-3 gap-2 sm:gap-8">
            {stats.map((item) => (
              <div key={item.label} className="min-w-0 text-center">
                <p className="break-words font-display text-xl font-bold text-white min-[380px]:text-2xl sm:text-5xl">{item.display_value}</p>
                <p className="mt-1 break-words text-xs font-semibold uppercase text-white/70 sm:tracking-[0.18em]">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-20 lg:px-8">
        <ClinicalResultsGrid cases={cases} />
      </div>
    </SiteShell>
  );
}
