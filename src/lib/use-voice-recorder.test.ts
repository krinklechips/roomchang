import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useVoiceRecorder } from "./use-voice-recorder";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("finishes a cancelled recording even if asynchronous audio cleanup rejects", async () => {
  const close = vi.fn(async () => { throw new Error("Audio context already closed"); });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  vi.stubGlobal("MediaRecorder", class {
    static isTypeSupported() { return true; }
    onstop: (() => void) | null = null;
    start() {}
    stop() { this.onstop?.(); }
  });
  vi.stubGlobal("AudioContext", class {
    close = close;
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return { fftSize: 0, frequencyBinCount: 256, disconnect() {} }; }
  });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const { result } = renderHook(() => useVoiceRecorder());
  let recording!: Promise<Blob | null>;
  await act(async () => { recording = result.current.listenOnce(); });
  await act(async () => result.current.cancel());
  await expect(recording).resolves.toBeNull();
  expect(close).toHaveBeenCalledOnce();
  // Flush cleanup: the recording's result must not leave a rejected promise behind.
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
});
