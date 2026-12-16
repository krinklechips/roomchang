import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Doctor } from "@/lib/data";
import { ContactForm } from "./contact-form";
import ContactPage from "./page";
import en from "../../../../messages/en.json";
import kh from "../../../../messages/km.json";
import cn from "../../../../messages/zh.json";

const state = vi.hoisted(() => ({ doctors: [] as Doctor[] }));
const searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => searchParams }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, setRequestLocale: () => {} }));
vi.mock("@/components/site/site-shell", () => ({ SiteShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/ui/date-picker", () => ({ DatePicker: () => <input name="date" /> }));
vi.mock("@/lib/data", () => ({ getBranches: async () => [], getDoctors: async () => state.doctors }));
afterEach(() => { cleanup(); searchParams.delete("doctor"); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function doctor(id: string, name: string, showInPreferredDoctorList?: boolean): Doctor {
  return {
    id, name, showInPreferredDoctorList, credentials: "", role: "", department: "GENERAL", specialty: [],
    languages: [], bio: null, note: null, initials: "DR", photoUrl: null, order: Number(id), published: true,
  };
}

describe.each([["en", en], ["kh", kh], ["cn", cn]] as const)("%s stale doctor form", (locale, messages) => {
  it.each([[400, "DOCTOR_UNAVAILABLE"], [503, "DOCTOR_LOOKUP_UNAVAILABLE"]])("preserves entered fields after HTTP %i and lets the visitor correct their preference", async (status, code) => {
    searchParams.set("doctor", "Dr. Thiv Samora");
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status, json: async () => ({ code }) });
    vi.stubGlobal("fetch", fetcher);
    const { container } = render(<NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Phnom_Penh">
      <ContactForm branches={[]} doctors={[doctor("1", "Dr. Thiv Samora")]} />
    </NextIntlClientProvider>);
    const scrollDoctor = vi.fn();
    Object.defineProperty(container.querySelector("#doctor"), "scrollIntoView", { value: scrollDoctor });
    const form = container.querySelector("form")!;
    const input = (name: string) => form.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
    fireEvent.change(input("name"), { target: { value: "Non-patient fixture" } });
    fireEvent.change(input("phone"), { target: { value: "00000000" } });
    fireEvent.change(input("message"), { target: { value: "Keep this text" } });
    fireEvent.submit(form);
    await waitFor(() => expect(alert).toHaveBeenCalledWith(messages.contactForm.error.generic));
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ doctor: "Dr. Thiv Samora" });
    expect(input("name").value).toBe("Non-patient fixture");
    expect(input("message").value).toBe("Keep this text");
    expect(input("doctor").value).toBe("Dr. Thiv Samora");
    if (code === "DOCTOR_UNAVAILABLE") {
      expect(container.querySelector("#doctor")).toHaveFocus();
      expect(scrollDoctor).toHaveBeenCalledWith({ block: "center" });
    }
    fireEvent.change(container.querySelector("#doctor")!, { target: { value: "" } });
    expect(input("doctor").value).toBe("");
    expect(input("message").value).toBe("Keep this text");
    alert.mockRestore();
  });
});

describe.each([
  ["en", en, ["Dr. First", "Dr. Hidden", "Dr. Last"]],
  ["kh", kh, ["វេជ្ជបណ្ឌិត ទីមួយ", "វេជ្ជបណ្ឌិត លាក់", "វេជ្ជបណ្ឌិត ចុងក្រោយ"]],
  ["cn", cn, ["第一位医生", "隐藏医生", "最后一位医生"]],
] as const)("%s preferred doctor options", (locale, messages, [first, hidden, last]) => {
  it("preserves visible names and order without preselecting a hidden doctor from a Team link", async () => {
    state.doctors = [doctor("1", first), doctor("2", hidden, false), doctor("3", last, true)];
    searchParams.set("doctor", hidden);
    const { container } = render(<NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Phnom_Penh">
      {await ContactPage({ params: Promise.resolve({ locale }) })}
    </NextIntlClientProvider>);

    const input = screen.getByLabelText(messages.contactForm.label.doctor);
    expect(input).toHaveValue("");
    fireEvent.focus(input);
    const options = Array.from(container.querySelectorAll("#doctor ~ div button p:first-child"), name => name.textContent);
    expect(options).toEqual([first, last]);
    expect(screen.queryByRole("button", { name: new RegExp(hidden) })).not.toBeInTheDocument();
  });
});
