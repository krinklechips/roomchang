import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AffiliatesPage from "./page";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        order: async () => ({ data: [{ id: "agent-fixture", name: "Fixture Agent", code: "FIXTURE01", notes: null, active: true, created_at: "2026-01-01" }] }),
        not: async () => ({ data: [] }),
        then: (resolve: (value: { data: unknown[] }) => unknown) => Promise.resolve(resolve({ data: [] })),
      }),
    }),
  }),
}));
beforeEach(() => { vi.spyOn(window, "alert").mockImplementation(() => {}); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("shows copied feedback only after the clipboard confirms success", async () => {
  let complete!: () => void;
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => new Promise<void>((resolve) => { complete = resolve; }) } });
  render(<AffiliatesPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Copy" }));
  expect(screen.queryByRole("button", { name: "Copied ✓" })).not.toBeInTheDocument();
  await act(async () => complete());
  expect(screen.getByRole("button", { name: "Copied ✓" })).toBeInTheDocument();
});

it("keeps manual copy available when clipboard permission is denied", async () => {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Permission denied"); } } });
  render(<AffiliatesPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Copy" }));
  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining("copy")));
  expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
  expect(screen.getByText(/\?ref=FIXTURE01$/)).toBeInTheDocument();
});
