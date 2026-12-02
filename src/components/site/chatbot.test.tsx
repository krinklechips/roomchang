import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/test/render";
import { Chatbot } from "./chatbot";

const voice = vi.hoisted(() => ({
  state: "off",
  setState: vi.fn(),
  listenOnce: vi.fn(),
  cancel: vi.fn(),
  release: vi.fn(),
}));
vi.mock("@/lib/use-voice-recorder", () => ({ useVoiceRecorder: () => voice }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
  voice.listenOnce.mockResolvedValue(null);
  vi.stubGlobal("MediaRecorder", class {});
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn() },
  });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function openConversation(reply: string) {
  localStorage.setItem("rc-chatbot-session", JSON.stringify({
    ts: Date.now(),
    messages: [
      { id: "user-fixture", role: "user", content: "Tell me about the clinic" },
      { id: "assistant-fixture", role: "assistant", content: reply },
    ],
  }));
  render(<Chatbot />);
  fireEvent.click(screen.getByRole("button", { name: "Chat with Roomy" }));
}

describe("chat Markdown", () => {
  it("keeps links, bold text and ordered list labels intact", () => {
    openConversation("1. **Clinic**\n2. [Visit](https://example.com/clinic)");
    const log = screen.getByRole("log");
    expect(log.querySelector("ol")).toHaveTextContent("1.Clinic2.Visit");
    expect(log.querySelector("strong")).toHaveTextContent("Clinic");
    expect(screen.getByRole("link", { name: "Visit" })).toHaveAttribute("href", "https://example.com/clinic");
  });

  it("keeps incomplete HTTP URLs as plain text", () => {
    openConversation("[Incomplete](https://)");
    expect(screen.queryByRole("link", { name: "Incomplete" })).not.toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent("[Incomplete](https://)");
  });

  it("preserves mixed bold/link ordering and rejects non-HTTP navigation", () => {
    openConversation("**Before** [Visit](https://example.com) **After** [Unsafe](javascript:alert)");
    const log = screen.getByRole("log");
    expect(Array.from(log.querySelectorAll("strong, a"), (node) => node.textContent)).toEqual(["Before", "Visit", "After"]);
    expect(screen.queryByRole("link", { name: "Unsafe" })).not.toBeInTheDocument();
    expect(log).toHaveTextContent("[Unsafe](javascript:alert)");
  });

  it("renders long unmatched link openers without blocking the conversation", () => {
    const reply = "[".repeat(100_000);
    const start = performance.now();
    openConversation(reply);
    expect(screen.getByRole("log")).toHaveTextContent(reply);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("renders numbered lines with trailing carriage returns without backtracking", () => {
    const start = performance.now();
    openConversation("1." + " ".repeat(100_000) + "Clinic\rmore\n2. Clinic");
    expect(screen.getByRole("log").querySelector("ol")).toBeInTheDocument();
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it.each([
    ["unclosed links", "[".repeat(100_000), "[".repeat(100_000)],
    ["blank lines", " \n".repeat(40_000) + "-x", "-x"],
    ["Unicode line separators", "\u2028".repeat(40_000) + "-x", "-x"],
    ["formatted text", "# **Clinic**\n- [Visit](https://example.com)\n- `Hours`", "Clinic Visit Hours"],
    ["a heading with a bullet label", "# - Clinic", "Clinic"],
  ])("prepares %s for speech promptly", async (_name, reply, spoken) => {
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
      if (url !== "/api/tts") throw new Error("Unexpected network request: " + url);
      requests.push(JSON.parse(String(options.body)).text);
      return { ok: false };
    });
    openConversation(reply);
    const start = performance.now();
    fireEvent.click(screen.getByRole("button", { name: "Start voice conversation" }));
    await waitFor(() => expect(requests).toEqual([spoken]));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

it("leaves voice mode when microphone setup rejects", async () => {
  vi.stubGlobal("fetch", async () => ({ ok: false }));
  voice.listenOnce.mockRejectedValue(new Error("Audio device unavailable"));
  openConversation("Clinic information");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Start voice conversation" }));
  });
  await waitFor(() => expect(screen.getByRole("button", { name: "Start voice conversation" })).toBeInTheDocument());
  expect(screen.queryByRole("button", { name: "Stop voice conversation" })).not.toBeInTheDocument();
});
