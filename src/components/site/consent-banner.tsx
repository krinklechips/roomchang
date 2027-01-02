"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AnnouncementDialog } from "./announcement-dialog";
import type { SiteAnnouncement } from "@/lib/announcement";

type Choice = { analytics: boolean; ads: boolean };
const NECESSARY: Choice = { analytics: false, ads: false };
const ALL: Choice = { analytics: true, ads: true };
const COOKIE = "rc_consent";
const ONE_YEAR = 60 * 60 * 24 * 365;
const GOOGLE_ADS_ID = "AW-829072157";
const SettingsContext = createContext<(() => void) | null>(null);

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function getConsentSnapshot() {
  if (new URLSearchParams(window.location.search).has("cmsPreview")) return "preview";
  const cookie = document.cookie.match(/(?:^|;\s*)rc_consent=([^;]*)/)?.[1];
  if (cookie === "denied") return "v2-00";
  return cookie && /^v2-[01][01]$/.test(cookie) ? cookie : "unset";
}

function readChoice(snapshot: string): Choice {
  return { analytics: snapshot[3] === "1", ads: snapshot[4] === "1" };
}

function subscribeToChoice(listener: () => void) {
  window.addEventListener("rc-consent-change", listener);
  return () => window.removeEventListener("rc-consent-change", listener);
}

function isPublicSite() {
  return window.location.hostname === "www.roomchang.com" || window.location.hostname === "roomchang.com";
}

function clearAdsCookies() {
  for (const cookie of document.cookie.split(/;\s*/)) {
    const name = cookie.split("=")[0];
    if (!/^_gcl_[\w-]+$/.test(name)) continue;
    const expired = `${name}=; Max-Age=0; Path=/`;
    document.cookie = expired;
    if (isPublicSite()) document.cookie = `${expired}; Domain=roomchang.com`;
  }
}

function stripLocationDetails(url: string) {
  const location = new URL(url, window.location.origin);
  return location.origin + location.pathname;
}

function startGoogleAds() {
  // Keep sandbox traffic out of the public Google Ads account.
  if (!isPublicSite() || document.getElementById("roomchang-google-ads")) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    // Preserve the Arguments object format used by the Google tag.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  const consent = {
    ad_storage: "denied",
    analytics_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
  window.gtag("consent", "default", consent);
  window.gtag("consent", "update", { ...consent, ad_storage: "granted" });
  window.gtag("js", new Date());
  window.gtag("config", GOOGLE_ADS_ID, {
    allow_ad_personalization_signals: false,
    restricted_data_processing: true,
    page_location: window.location.origin + "/" + window.location.pathname.split("/")[1],
    page_referrer: "",
  });

  const tag = document.createElement("script");
  tag.id = "roomchang-google-ads";
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`;
  document.head.append(tag);
}

export function CookieSettingsButton({ className }: { className?: string }) {
  const open = useContext(SettingsContext);
  const t = useTranslations("consent");
  if (!open) return null;
  return <button type="button" lang="en" onClick={open} className={className}>{t("settings")}</button>;
}

export function CookieConsentProvider({ children, announcement }: { children: ReactNode; announcement?: SiteAnnouncement }) {
  const t = useTranslations("consent");
  const snapshot = useSyncExternalStore(subscribeToChoice, getConsentSnapshot, () => "loading");
  const { analytics, ads } = readChoice(snapshot);
  const dialog = useRef<HTMLDialogElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preferences, setPreferences] = useState<Choice>(NECESSARY);
  const available = snapshot !== "preview";
  const announcementId = announcement && JSON.stringify([announcement.imageUrl, announcement.imageAlt]);

  useEffect(() => {
    if (ads) startGoogleAds();
  }, [ads]);

  function openSettings() {
    setPreferences(readChoice(getConsentSnapshot()));
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      setSettingsOpen(true);
    }
  }

  function save(choice: Choice) {
    const previous = readChoice(getConsentSnapshot());
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE}=v2-${Number(choice.analytics)}${Number(choice.ads)}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`;
    const adsWithdrawn = previous.ads && !choice.ads;
    if (!choice.ads) clearAdsCookies();
    if (dialog.current?.open) dialog.current.close();
    window.dispatchEvent(new Event("rc-consent-change"));
    // A loaded vendor script survives unmounting. Reload after withdrawal.
    if ((previous.analytics && !choice.analytics) || (adsWithdrawn && isPublicSite())) {
      window.location.reload();
    }
  }

  return (
    <SettingsContext.Provider value={available ? openSettings : null}>
      {children}
      {analytics && (
        <>
          <Analytics beforeSend={(event) => {
            if (!readChoice(getConsentSnapshot()).analytics || event.type !== "pageview") return null;
            return { ...event, url: stripLocationDetails(event.url) };
          }} />
          <SpeedInsights beforeSend={(event) => {
            if (!readChoice(getConsentSnapshot()).analytics) return null;
            return { ...event, url: stripLocationDetails(event.url) };
          }} />
        </>
      )}

      {snapshot === "unset" && (
        <section lang="en" aria-label={t("title")} className="fixed inset-x-0 bottom-0 z-[70] px-3 pb-3 font-sans leading-normal sm:px-4 sm:pb-4">
          <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-[color:var(--border-strong)] bg-white p-4 shadow-lg sm:p-5">
            <p className="font-display text-lg leading-tight text-[color:var(--text-main)]">{t("title")}</p>
            <p className="text-sm leading-6 text-[color:var(--text-soft)]">
              {t("optionsMessage")}{" "}
              <Link href="/cookie-policy" className="font-semibold text-[color:var(--brand-deep)] underline underline-offset-2">
                {t("learnMore")}
              </Link>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => save(NECESSARY)} className="btn-secondary btn-primary-sm">{t("decline")}</button>
              <button type="button" onClick={() => save(ALL)} className="btn-secondary btn-primary-sm">{t("accept")}</button>
              <CookieSettingsButton className="px-2 py-2 text-sm font-semibold text-[color:var(--brand-deep)] underline underline-offset-2" />
            </div>
          </div>
        </section>
      )}

      {announcement && announcementId && snapshot !== "loading" && snapshot !== "unset" && (
        <AnnouncementDialog key={announcementId} announcementId={announcementId} canOpen={!settingsOpen} {...announcement} />
      )}

      {available && (
        <dialog
          ref={dialog}
          onClose={() => setSettingsOpen(false)}
          lang="en"
          aria-labelledby="cookie-settings-title"
          className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-auto rounded-2xl border border-[color:var(--border-strong)] bg-white p-5 font-sans leading-normal text-[color:var(--text-main)] shadow-xl backdrop:bg-black/40 sm:p-6"
        >
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(preferences); }}>
            <h2 id="cookie-settings-title" className="font-display text-xl">{t("settings")}</h2>
            <p className="text-sm leading-6 text-[color:var(--text-soft)]">{t("optionsMessage")}</p>
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1" checked={preferences.analytics} onChange={(event) => setPreferences({ ...preferences, analytics: event.target.checked })} />
              <span className="text-sm"><strong className="block">{t("analytics")}</strong>{t("analyticsDetails")}</span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1" checked={preferences.ads} onChange={(event) => setPreferences({ ...preferences, ads: event.target.checked })} />
              <span className="text-sm"><strong className="block">{t("ads")}</strong>{t("adsDetails")}</span>
            </label>
            {(analytics || ads) && <p className="text-sm text-[color:var(--text-soft)]">{t("withdrawalNotice")}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary btn-primary-sm">{t("save")}</button>
              <button type="button" onClick={() => dialog.current?.close()} className="btn-secondary btn-primary-sm">{t("cancel")}</button>
            </div>
          </form>
        </dialog>
      )}
    </SettingsContext.Provider>
  );
}
