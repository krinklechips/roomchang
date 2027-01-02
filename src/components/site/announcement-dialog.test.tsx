import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/test/render";
import { CmsPreviewInteractionGuard } from "./cms-preview-interaction-guard";
import { CookieConsentProvider, CookieSettingsButton } from "./consent-banner";

const announcement = (part: string) => ({
  label: "Announcement",
  closeLabel: "Close announcement",
  imageUrl: `/brand/announcement-${part}.jpg`,
  imageAlt: `Happy New Year from Roomchang (${part}).`,
});

beforeEach(() => {
  document.cookie = "rc_consent=; path=/; max-age=0";
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/en");
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) { this.open = true; },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event("close"));
      },
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

async function loadImage(image: Element) {
  await act(async () => { fireEvent.load(image); });
}

describe("Roomchang announcement", () => {
  it("shows the cookie notice first and opens only when the announcement image loads", async () => {
    const { container } = render(<CookieConsentProvider announcement={announcement("notice")}>Page</CookieConsentProvider>);
    expect(screen.getByRole("region", { name: "Cookies & privacy" })).toBeVisible();
    expect(container.querySelector('dialog[aria-label="Announcement"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Only Necessary" }));
    expect(screen.queryByRole("region", { name: "Cookies & privacy" })).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Announcement" })).toBeNull();
    const image = container.querySelector('dialog[aria-label="Announcement"] img')!;
    await loadImage(image);
    const dialog = screen.getByRole("dialog", { name: "Announcement" });
    expect(within(dialog).getByRole("img", { name: announcement("notice").imageAlt })).toBeVisible();
  });

  it("waits until cookie settings close and discards broken images", async () => {
    document.cookie = "rc_consent=v2-00; path=/";
    const { container, rerender } = render(
      <CookieConsentProvider announcement={announcement("settings")}><CookieSettingsButton /></CookieConsentProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cookie Settings" }));
    await loadImage(container.querySelector('dialog[aria-label="Announcement"] img')!);
    expect(screen.queryByRole("dialog", { name: "Announcement" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("dialog", { name: "Announcement" })).toBeVisible();

    rerender(<CookieConsentProvider announcement={announcement("broken")}>Page</CookieConsentProvider>);
    fireEvent.error(container.querySelector('dialog[aria-label="Announcement"] img')!);
    expect(container.querySelector('dialog[aria-label="Announcement"]')).toBeNull();
  });

  it("lets staff dismiss the preview safely and shows a changed announcement", async () => {
    window.history.replaceState(null, "", "/en?cmsPreview=1");
    const ordinaryClick = vi.fn();
    const view = (part: string) => <>
      <CmsPreviewInteractionGuard />
      <CookieConsentProvider announcement={announcement(part)}>
        <button type="button" onClick={ordinaryClick}>Ordinary action</button>
      </CookieConsentProvider>
    </>;
    const { container, rerender } = render(view("preview"));
    fireEvent.click(screen.getByRole("button", { name: "Ordinary action" }));
    expect(ordinaryClick).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Cookies & privacy" })).toBeNull();
    await loadImage(container.querySelector('dialog[aria-label="Announcement"] img')!);
    fireEvent.click(screen.getByRole("button", { name: "Close announcement" }));
    expect(screen.queryByRole("dialog", { name: "Announcement" })).toBeNull();
    expect(sessionStorage.length).toBe(1);

    rerender(view("updated"));
    await loadImage(container.querySelector('dialog[aria-label="Announcement"] img')!);
    expect(screen.getByRole("dialog", { name: "Announcement" })).toBeVisible();

    rerender(view("preview"));
    expect(container.querySelector('dialog[aria-label="Announcement"]')).toBeNull();
  });
});
