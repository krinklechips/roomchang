import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { render } from "@/test/render";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "./site-header";

describe("SiteHeader", () => {
  it("opens desktop submenus from the keyboard and restores focus on Escape", async () => {
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const services = within(nav).getByRole("link", { name: "Services" });
    act(() => services.focus());
    expect(services).toHaveFocus();
    fireEvent.keyDown(services, { key: "ArrowDown" });
    const first = within(nav).getByRole("link", { name: "Preventive Dentistry" });
    await waitFor(() => expect(first).toHaveFocus());
    expect(services).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(first, { key: "Escape" });
    expect(services).toHaveFocus();
    expect(services).toHaveAttribute("aria-expanded", "false");
  });

  it("closes a submenu from its parent link without changing the navigation target", async () => {
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const services = within(nav).getByRole("link", { name: "Services" });
    act(() => services.focus());
    fireEvent.keyDown(services, { key: "ArrowDown" });
    await waitFor(() => expect(within(nav).getByRole("link", { name: "Preventive Dentistry" })).toHaveFocus());
    act(() => services.focus());
    expect(services).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(services, { key: "Escape" });
    expect(services).toHaveFocus();
    expect(services).toHaveAttribute("aria-expanded", "false");
    expect(services).toHaveAttribute("href", "/en/services");
  });

  it("closes a submenu when keyboard focus leaves its link group", async () => {
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const services = within(nav).getByRole("link", { name: "Services" });
    act(() => services.focus());
    fireEvent.keyDown(services, { key: "ArrowDown" });
    await waitFor(() => expect(within(nav).getByRole("link", { name: "Preventive Dentistry" })).toHaveFocus());
    const home = within(nav).getByRole("link", { name: "Home" });
    act(() => home.focus());
    expect(home).toHaveFocus();
    expect(services).toHaveAttribute("aria-expanded", "false");
  });

  it("uses the full Roomchang logo image in the top left", () => {
    render(<SiteHeader />);

    const logo = screen.getByRole("img", { name: /roomchang dental hospital logo/i });

    expect(logo).toBeInTheDocument();
    expect(logo.className).toContain("object-contain");
    expect(logo).toHaveAttribute("sizes", "(max-width: 640px) 105px, (max-width: 1024px) 145px, (max-width: 1280px) 122px, (max-width: 1536px) 145px, 164px");
    expect(logo.className).not.toContain("object-[center_62%]");
  });

  it("links to Dentures between Periodontal Dentistry and Dental Implants in the services menu", () => {
    render(<SiteHeader />);

    const serviceLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href")?.startsWith("/en/services/"));
    const labels = serviceLinks.map((link) => link.textContent);
    const periodonticsIndex = labels.indexOf("Periodontal Dentistry");
    const denturesIndex = labels.indexOf("Dentures");
    const implantsIndex = labels.indexOf("Dental Implants");

    expect(serviceLinks[denturesIndex]).toHaveAttribute("href", "/en/services/dentures");
    expect(denturesIndex).toBe(periodonticsIndex + 1);
    expect(implantsIndex).toBe(denturesIndex + 1);
  });
});
