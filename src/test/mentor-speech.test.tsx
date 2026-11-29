import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Mentor } from "@/components/Mentor";
import { Celebrate } from "@/components/Celebrate";
import { DEFAULT, update } from "@/lib/progress";
import { bookWords, mentorLine } from "@/lib/mentor";
import * as speech from "@/lib/speech";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock("@/lib/speech", async (original) => ({
  ...await original<typeof import("@/lib/speech")>(),
  speak: vi.fn(), speakSequence: vi.fn(() => () => {}), speechRevision: () => 0,
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-28T15:00:00Z"));
  vi.clearAllMocks();
  update(() => ({ ...DEFAULT, locale: "mz" }));
  Object.defineProperty(navigator, "userActivation", { configurable: true, value: { hasBeenActive: true } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Portuguese mascot speech", () => {
  it.each([["mz", "pt-PT"], ["br", "pt-BR"]] as const)("speaks automatic welcomes and replay in Portuguese for %s", (locale, lang) => {
    update((p) => ({ ...p, locale }));
    render(<Mentor welcome />);
    act(() => vi.advanceTimersByTime(400));
    expect(speech.speakSequence).toHaveBeenCalledWith([{ text: mentorLine("welcome", Math.floor(Date.now() / 1000)).pt, lang }]);
    fireEvent.click(screen.getByRole("button", { name: "Ouvir boas-vindas em português" }));
    expect(speech.speak).toHaveBeenCalledWith(expect.any(String), { lang });
  });
  it("uses Portuguese on victory instead of the English congratulation", () => {
    render(<QueryClientProvider client={new QueryClient()}><Celebrate title="Vitória" stats={[]} seed={2} /></QueryClientProvider>);
    act(() => vi.advanceTimersByTime(400));
    expect(speech.speakSequence).toHaveBeenCalledWith([{ text: mentorLine("win", 2).pt, lang: "pt-PT" }]);
  });
  it("opens the notebook with Portuguese and keeps vocabulary playback American English", () => {
    render(<Mentor />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir o livro B2 do NanoLingo" }));
    expect(speech.speak).toHaveBeenCalledWith(expect.any(String), { lang: "pt-PT" });
    vi.mocked(speech.speak).mockClear();
    const word = bookWords(DEFAULT)[0];
    if (!word) throw new Error("Missing notebook vocabulary");
    fireEvent.click(screen.getByRole("button", { name: `Ouvir ${word.en}` }));
    expect(speech.speak).toHaveBeenCalledWith(word.en);
  });
  it("honours the existing mute setting for automatic welcomes and wins", () => {
    update((p) => ({ ...p, mentorVoice: false }));
    render(<Mentor welcome />);
    act(() => vi.advanceTimersByTime(1000));
    expect(speech.speakSequence).not.toHaveBeenCalled();
  });
});