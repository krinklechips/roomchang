import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { HeroSlideshow, type HeroSlide } from "./hero-slideshow";
import { getHeroSlides } from "@/lib/data";
import { getPayloadHomepageSettings, isPayloadSource } from "@/lib/payload-source";
import { contentLink } from "@/lib/content-link";

type HeroButton = {
  label: string;
  url: string;
};

type HomeHeroProps = {
  heroPill?: string | null;
  heroButtons?: HeroButton[] | null;
  showCaptions?: boolean;
};

export async function HomeHero({ heroPill: heroPillOverride, heroButtons: heroButtonOverrides, showCaptions: captionsOverride }: HomeHeroProps = {}) {
  const payload = isPayloadSource();
  const shouldFetchHomepageSettings =
    isPayloadSource() && heroPillOverride === undefined && heroButtonOverrides === undefined;
  const [t, dbSlides, homepageSettings] = await Promise.all([
    getTranslations("homeHero"),
    getHeroSlides(),
    shouldFetchHomepageSettings ? getPayloadHomepageSettings() : Promise.resolve(null),
  ]);

  // Fallback slides use translation keys; DB slides use their own text
  const fallbackSlides: HeroSlide[] = [
    {
      id: "team",
      eyebrow: t("slide.team.eyebrow"),
      title: t("slide.team.title"),
      description: t("slide.team.description"),
      imageSrc: "/hero/hero-team-photo.jpg",
      imageAlt: t("slide.team.alt"),
      imagePosition: "center center",
      imageSize: "cover",
    },
    {
      id: "care",
      eyebrow: t("slide.care.eyebrow"),
      title: t("slide.care.title"),
      description: t("slide.care.description"),
      imageSrc: "/hero/hero-patient-care.jpeg",
      imageAlt: t("slide.care.alt"),
      imagePosition: "center center",
    },
    {
      id: "all-staff",
      eyebrow: t("slide.allStaff.eyebrow"),
      title: t("slide.allStaff.title"),
      description: t("slide.allStaff.description"),
      imageSrc: "/hero/hero-all-staff.jpg",
      imageAlt: t("slide.allStaff.alt"),
      imagePosition: "center top",
      imageSize: "cover",
    },
    {
      id: "digital",
      eyebrow: t("slide.digital.eyebrow"),
      title: t("slide.digital.title"),
      description: t("slide.digital.description"),
      imageSrc: "/hero/roomchang-digital-lab.jpeg",
      imageAlt: t("slide.digital.alt"),
      imagePosition: "center center",
    },
  ];

  const heroSlides: HeroSlide[] =
    dbSlides.length > 0
      ? dbSlides.map((s) => ({
          id: s.id,
          eyebrow: s.eyebrow ?? "",
          title: s.title ?? "",
          subtitle: s.subtitle ?? "",
          description: s.description ?? "",
          ctaText: s.ctaText ?? "",
          ctaUrl: s.ctaUrl ?? "",
          imageSrc: s.imageSrc,
          imageAlt: s.imageAlt ?? "",
          imagePosition: s.imagePosition ?? "center center",
          imageSize: s.imageSize ?? undefined,
          preserveFullImage: s.preserveFullImage,
        }))
      : payload ? [] : fallbackSlides;

  if (!heroSlides.length) return null;

  const fallbackButtons: HeroButton[] = [
    { label: t("ctaPrimary"), url: "/contact#enquiry-form" },
    { label: t("ctaSecondary"), url: "/services" },
    { label: t("ctaTertiary"), url: "/team" },
  ];
  const cmsButtons = heroButtonOverrides ?? homepageSettings?.heroButtons ?? [];
  const heroButtons = (payload ? cmsButtons : cmsButtons.length > 0 ? cmsButtons : fallbackButtons)
    .flatMap(button => {
      const url = contentLink(button.url);
      return url ? [{ ...button, url: url === "/contact" ? "/contact#enquiry-form" : url }] : [];
    });
  const heroPill = heroPillOverride ?? homepageSettings?.heroPill ?? (payload ? "" : t("trustPill"));
  const showCaptions = payload && (captionsOverride ?? homepageSettings?.showCaptions ?? false);
  const primaryButtonClassName = "btn-primary justify-center whitespace-nowrap !px-4 !py-2.5 !text-[0.7rem] xl:!px-5 xl:!py-3 xl:!text-xs";
  const secondaryButtonClassName = `inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[rgba(33,23,31,0.12)] bg-[rgba(255,255,255,0.72)] px-4 py-2.5 text-[0.7rem] font-semibold text-[color:var(--text-main)] transition hover:-translate-y-px hover:bg-[rgba(255,255,255,0.92)] ${showCaptions ? "" : "xl:border-white/22 xl:bg-[color:rgba(255,255,255,0.12)] xl:px-5 xl:py-3 xl:text-xs xl:text-white xl:hover:bg-[color:rgba(255,255,255,0.22)]"}`;

  return (
    <section className={`relative overflow-hidden ${showCaptions ? "" : "xl:min-h-[calc(100svh-7.25rem)]"}`}>

      {/* Trust pill — always overlaid on the image */}
      {heroPill && <div className="absolute left-3 top-3 z-20 sm:left-7 sm:top-7">
        <p className="inline-flex rounded-full border border-[rgba(33,23,31,0.2)] bg-white/96 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-[color:var(--text-main)] shadow-[0_10px_28px_rgba(29,19,27,0.08)] backdrop-blur-sm sm:px-3.5 sm:py-1.5 sm:text-[0.7rem]">
          {heroPill}
        </p>
      </div>}

      {/* Slideshow — natural 16:9 height on mobile/tablet/small-laptop; fills section only on xl+ */}
      <div className={showCaptions ? "relative" : "relative xl:absolute xl:inset-0"}>
        <HeroSlideshow
          slides={heroSlides}
          showCaption={showCaptions}
          flush
          className={showCaptions ? "" : "xl:h-full"}
          mediaClassName={showCaptions ? "aspect-[16/9] !rounded-none xl:!aspect-[16/9]" : "aspect-[16/9] xl:rounded-none xl:h-full xl:aspect-auto"}
        />

        {/* Bottom pink fade blending into page */}
        {!showCaptions && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[color:var(--brand-soft)] via-[rgba(255,220,235,0.5)] to-transparent xl:h-48" />}

        {/* Scroll chevron — xl+ only (when hero is full-bleed) */}
        {!showCaptions && <a
          href="#brands"
          aria-label={t("scrollAriaLabel")}
          className="absolute bottom-1 left-1/2 z-10 hidden -translate-x-1/2 animate-bounce text-white/60 transition hover:text-white xl:block"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>}
      </div>

      {/* CTA dock — in flow below image until xl, absolute overlay at xl+ */}
      {heroButtons.length > 0 && <div className={`relative z-20 flex justify-center px-4 pb-3 pt-2 ${showCaptions ? "" : "xl:absolute xl:inset-x-0 xl:bottom-10 xl:pb-0 xl:pt-0"}`}>
        <div className="flex w-full max-w-xs flex-col gap-1.5 xl:w-auto xl:max-w-none xl:flex-row xl:gap-2 xl:rounded-full xl:border xl:border-white/18 xl:bg-[color:rgba(20,10,18,0.16)] xl:p-1.5 xl:shadow-[0_10px_30px_rgba(20,10,18,0.14)] xl:backdrop-blur-md">
          {heroButtons.map((button, index) => (
            <Link
              key={`${button.url}-${button.label}`}
              href={button.url}
              className={index === 0 ? primaryButtonClassName : secondaryButtonClassName}
            >
              {button.label}
            </Link>
          ))}
        </div>
      </div>}

    </section>
  );
}
