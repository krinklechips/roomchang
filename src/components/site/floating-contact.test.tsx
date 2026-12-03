import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "@/test/render";
import { describe, expect, it } from "vitest";
import { FloatingContact } from "./floating-contact";

describe("FloatingContact", () => {
  it("preserves the aspect ratio of the Roomchang contact mark image", () => {
    render(<FloatingContact />);

    const mark = screen.getByRole("img", { name: /contact roomchang/i });

    expect(mark).toHaveStyle({ width: "auto", height: "auto" });
  });

  it("makes the header contact links reachable from the keyboard and restores focus on Escape", async () => {
    const user = userEvent.setup();
    render(<FloatingContact placement="header" />);

    const trigger = screen.getByRole("button", { name: "Open contact options" });
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    await user.tab();
    expect(screen.getByRole("link", { name: "Messenger" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Enquiry" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Messenger" })).not.toBeInTheDocument();
  });

  it("dismisses the header contact options when clicking elsewhere", async () => {
    const user = userEvent.setup();
    render(<><FloatingContact placement="header" /><p>Price list</p></>);

    const trigger = screen.getByRole("button", { name: "Open contact options" });
    await user.click(trigger);
    expect(screen.getByRole("link", { name: "Messenger" })).toBeInTheDocument();

    await user.click(screen.getByText("Price list"));
    expect(screen.queryByRole("link", { name: "Messenger" })).not.toBeInTheDocument();
  });
});
