import { screen, within } from "@testing-library/react";
import { render, router } from "@/test/render";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { describe, expect, it } from "vitest";
import { LanguageSwitcher } from "./language-switcher";

describe("LanguageSwitcher", () => {
  it("uses a visible hoverable trigger style", () => {
    render(<LanguageSwitcher />);

    expect(screen.getByRole("button", { name: /change language/i }).className).toContain(
      "hover:border-[color:var(--brand)]",
    );
  });

  it("opens a native-label dropdown with Khmer available", async () => {
    const user = userEvent.setup();

    render(<LanguageSwitcher />);

    expect(
      screen.getByRole("button", { name: /change language/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /change language/i }));

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem")).toHaveLength(3);
    expect(screen.getByRole("menuitem", { name: "English" })).toHaveAttribute("aria-current", "true");
    const khmer = screen.getByRole("menuitem", { name: /ខ្មែរ/ });
    expect(khmer).toBeEnabled();
    expect(khmer).not.toHaveTextContent("Soon");
    expect(screen.getByRole("menuitem", { name: "中文" })).toBeEnabled();

    const menu = screen.getByRole("menu");

    expect(within(menu).queryAllByText(/^EN$/)).toHaveLength(0);
    expect(within(menu).queryAllByText(/^KH$/)).toHaveLength(0);
    expect(within(menu).queryAllByText(/^CN$/)).toHaveLength(0);
    expect(menu).not.toHaveTextContent(/🇬🇧|🇰🇭|🇨🇳/);
    await user.click(khmer);
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/kh");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

it("renders CMS-overlaid menu labels and preserves the active language chip", async () => {
  const { overlayWebsiteText } = await import("@/lib/website-text");
  const { default: en } = await import("../../../messages/en.json");
  const messages = overlayWebsiteText(en, [{ page: "navigation", copy: {
    "languageSwitcher.english": "English menu label",
    "languageSwitcher.khmer": "Khmer menu label",
    "languageSwitcher.chinese": "Chinese menu label",
  } }]);
  render(<NextIntlClientProvider locale="en" messages={messages as AbstractIntlMessages}>
    <LanguageSwitcher />
  </NextIntlClientProvider>);
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: /change language/i });
  expect(trigger).toHaveTextContent("EN");
  await user.click(trigger);
  expect(screen.getAllByRole("menuitem").map(item => item.textContent)).toEqual([
    "English menu label", "Khmer menu label", "Chinese menu label",
  ]);
});
