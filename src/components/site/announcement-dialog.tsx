"use client";

import { X } from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { SiteAnnouncement } from "@/lib/announcement";

const dismissedInMemory = new Set<string>();

function wasDismissed(key: string) {
  if (dismissedInMemory.has(key)) return true;
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

type Props = SiteAnnouncement & { canOpen: boolean; announcementId: string };

export function AnnouncementDialog({ canOpen, announcementId, imageUrl, imageAlt, label, closeLabel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const storageKey = `roomchang-announcement:${announcementId}`;
  const [state, setState] = useState<"loading" | "ready" | "hidden">(() =>
    wasDismissed(storageKey) ? "hidden" : "loading",
  );

  useEffect(() => {
    const element = dialog.current;
    if (canOpen && state === "ready" && element && !element.open) element.showModal();
  }, [canOpen, state]);

  function dismiss() {
    dismissedInMemory.add(storageKey);
    try {
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Dismissal still applies in this tab when storage is unavailable.
    }
    setState("hidden");
  }

  if (state === "hidden") return null;

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={dismiss}
      className="m-auto max-h-[90dvh] w-fit max-w-[min(42rem,calc(100%-1.5rem))] overflow-auto overscroll-contain rounded-2xl border border-[color:var(--border-strong)] bg-white p-2 shadow-xl backdrop:bg-black/40"
    >
      <div className="flex justify-end">
        <button
          type="button"
          aria-label={closeLabel}
          data-cms-preview-dismiss-announcement
          onClick={() => dialog.current?.close()}
          className="grid size-11 place-items-center rounded-full text-[color:var(--text-main)] hover:bg-[color:var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--brand-deep)]"
        >
          <X aria-hidden="true" size={20} />
        </button>
      </div>
      <Image
        loading="eager"
        src={imageUrl}
        alt={imageAlt}
        width={640}
        height={640}
        sizes="(max-width: 672px) calc(100vw - 2rem), 640px"
        className="mx-auto h-auto max-h-[min(72dvh,40rem)] w-auto max-w-full rounded-xl object-contain"
        onLoad={() => setState("ready")}
        onError={() => setState("hidden")}
      />
    </dialog>
  );
}
