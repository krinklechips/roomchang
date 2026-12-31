"use client";

import Image from "next/image";
import { useState, useEffect, useRef, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { useMessages, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { siteSettingsFromMessages } from "@/lib/site-settings";
import { LanguageSwitcher } from "./language-switcher";
import { MobileNav } from "./mobile-nav";
import { useSiteNavigation } from "./site-navigation";

const desktopNavLinkClass =
  "flex min-h-[54px] w-full min-w-0 items-center justify-center gap-0.5 rounded-lg px-0.5 py-2 text-center text-[11px] font-semibold leading-[1.6] text-[color:var(--text-soft)] transition-colors hover:bg-[color:var(--brand-soft)] hover:text-[color:var(--brand-deep)] xl:min-h-16 xl:gap-1 xl:px-1.5 xl:text-[13px] 2xl:text-sm";

export function SiteHeader({ mobileAction }: { mobileAction?: ReactNode }) {
  const { brandLogoImage } = siteSettingsFromMessages(useMessages());
  const t = useTranslations("nav");
  const tHeader = useTranslations("header");
  const navigation = useSiteNavigation();

  const [openKey, setOpenKey] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  function handleSubmenuEscape(event: KeyboardEvent<HTMLAnchorElement>, key: string) {
    if (event.key !== "Escape" || openKey !== key) return;
    event.preventDefault();
    document.getElementById(`desktop-nav-trigger-${key}`)?.focus();
    setOpenKey(null);
  }

  function handleSubmenuBlur(event: FocusEvent<HTMLAnchorElement>, key: string) {
    const trigger = document.getElementById(`desktop-nav-trigger-${key}`);
    const submenu = document.getElementById(`desktop-subnav-${key}`);
    if (event.relatedTarget !== trigger && !submenu?.contains(event.relatedTarget)) {
      setOpenKey((current) => current === key ? null : current);
    }
  }

  // Close the tapped-open menu when tapping/clicking outside the nav.
  useEffect(() => {
    if (!openKey) return;
    function onPointerDown(e: PointerEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenKey(null);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openKey]);

  return (
    <header
      aria-label={tHeader("ariaLabel")}
      className="sticky top-0 z-50 border-b border-black/5 bg-[color:rgba(255,250,251,0.92)] backdrop-blur-xl"
    >
      <div className="flex w-full items-center justify-between gap-4 px-4 py-2 sm:px-6 sm:py-4 lg:gap-2 lg:px-4 lg:py-4 xl:gap-4 xl:px-6 2xl:px-8">
        <Link href="/" className="flex min-w-0 items-center lg:shrink-0" aria-label={tHeader("homeAriaLabel")}>
          <div className="relative h-[52px] w-[105px] sm:h-[74px] sm:w-[145px] lg:h-[62px] lg:w-[122px] xl:h-[74px] xl:w-[145px] 2xl:h-[84px] 2xl:w-[164px]">
            <Image
              src={brandLogoImage}
              alt={tHeader("logoAlt")}
              fill
              priority
              sizes="(max-width: 640px) 105px, (max-width: 1024px) 145px, (max-width: 1280px) 122px, (max-width: 1536px) 145px, 164px"
              className="object-contain object-left"
            />
          </div>
        </Link>

        {/* Desktop nav */}
        <div className="hidden min-w-0 flex-1 items-center gap-3 lg:flex xl:gap-4">
          <nav ref={navRef} aria-label={tHeader("primaryNavAriaLabel")} className="mx-auto grid min-w-0 max-w-5xl flex-1 auto-cols-fr grid-flow-col items-stretch">
            {navigation.map((item) =>
              item.children ? (
                <div
                  key={item.tKey}
                  className="relative flex min-w-0"
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setOpenKey(item.tKey);
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType === "mouse" &&
                        !event.currentTarget.querySelector(":focus-visible")) {
                      setOpenKey((current) => current === item.tKey ? null : current);
                    }
                  }}
                >
                  <Link
                    id={`desktop-nav-trigger-${item.tKey}`}
                    href={item.href}
                    aria-expanded={openKey === item.tKey}
                    aria-controls={`desktop-subnav-${item.tKey}`}
                    onBlur={(event) => handleSubmenuBlur(event, item.tKey)}
                    onFocus={(event) => {
                      if (event.currentTarget.matches(":focus-visible")) setOpenKey(item.tKey);
                    }}
                    onKeyDown={(event) => {
                      handleSubmenuEscape(event, item.tKey);
                      if (event.key !== "ArrowDown") return;
                      event.preventDefault();
                      const submenu = document.getElementById(`desktop-subnav-${item.tKey}`);
                      setOpenKey(item.tKey);
                      requestAnimationFrame(() => submenu?.querySelector("a")?.focus());
                    }}
                    onClick={(e) => {
                      // On touch devices (no hover) the first tap opens the
                      // menu instead of navigating; a second tap follows the link.
                      if (
                        openKey !== item.tKey &&
                        typeof window !== "undefined" &&
                        window.matchMedia("(hover: none)").matches
                      ) {
                        e.preventDefault();
                        setOpenKey(item.tKey);
                      }
                    }}
                    className={desktopNavLinkClass}
                  >
                    <span className="min-w-0 wrap-anywhere">{t(item.tKey)}</span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden="true"
                      className={`mt-px size-2.5 shrink-0 transition-transform duration-200 2xl:size-3 ${openKey === item.tKey ? "rotate-180" : ""}`}
                    >
                      <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>

                  <div
                    id={`desktop-subnav-${item.tKey}`}
                    className={`absolute left-0 top-full z-50 min-w-52 pt-1 transition-all duration-150 ${
                      openKey === item.tKey ? "visible opacity-100" : "invisible opacity-0"
                    }`}
                  >
                    <div className="rounded-2xl border border-[color:var(--border-strong)] bg-white/98 p-1.5 shadow-[0_20px_50px_rgba(61,24,47,0.14)] backdrop-blur">
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          onBlur={(event) => handleSubmenuBlur(event, item.tKey)}
                          onKeyDown={(event) => handleSubmenuEscape(event, item.tKey)}
                          onClick={() => setOpenKey(null)}
                          className="flex items-center rounded-xl px-3 py-2.5 text-sm font-medium text-[color:var(--text-main)] transition-colors hover:bg-[color:var(--brand-soft)] hover:text-[color:var(--brand-deep)]"
                        >
                          {"label" in child ? child.label : t(child.tKey)}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <Link
                  key={item.tKey}
                  href={item.href}
                  className={desktopNavLinkClass}
                >
                  <span className="min-w-0 wrap-anywhere">{t(item.tKey)}</span>
                </Link>
              )
            )}
          </nav>
          <div className="flex shrink-0 items-center gap-3 xl:gap-4">
            <LanguageSwitcher />
            <Link
              href="/contact#enquiry-form"
              className="btn-primary btn-primary-sm min-h-11 w-42 justify-center px-3 text-center leading-[1.6] wrap-anywhere"
            >
              {tHeader("bookAppointment")}
            </Link>
          </div>
        </div>

        {/* Mobile nav */}
        <div className="flex items-center gap-3 lg:hidden">
          {mobileAction}
          <LanguageSwitcher />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
