import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Session, step } from "@/components/Session";
import { DEFAULT, update } from "@/lib/progress";
import { cancelSpeech, speakSequence, speechRevision } from "@/lib/speech";
import type { ReactNode } from "react";
import { unlockHandsFree } from "@/lib/handsfree";
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));

class Audio {
  text: string;
  lang = ""; rate = 1; voice: unknown;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) { this.text = text; }
}
const audios: Audio[] = [];
const microphones: Recognition[] = [];
class Recognition {
  lang = "";
  continuous = false; interimResults = true; maxAlternatives = 5;
  onstart = () => {}; onend = () => {};
  onerror = (_event: { error: string }) => {};
  onresult = (_event: { results: unknown[] }) => {};
  start() { microphones.push(this); this.onstart(); }
  stop() { this.onend(); }
  reply(text: string) {
    const result = Object.assign([{ transcript: text }], { isFinal: true });
    this.onresult({ results: [result] }); this.onend();
  }
}
const word = { id: "handsfree-key", en: "key", pt: "chave" };
let clock = Date.now();
async function time(ms: number) { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); }
async function finishAudio() {
  // Each onend queues exactly the next spoken part.
  let cursor = 0;
  const revision = speechRevision();
  while (cursor < audios.length) {
    const audio = audios[cursor++];
    if (audio) await act(async () => { audio.onend?.(); await vi.advanceTimersByTimeAsync(0); });
    if (speechRevision() !== revision) break;
  }
  audios.splice(0, cursor);
}
beforeEach(() => {
  unlockHandsFree();
  clock += 3_600_000;
  vi.useFakeTimers({ now: clock }); audios.length = 0; microphones.length = 0;
  update(() => ({ ...DEFAULT, locale: "mz" }));
  vi.stubGlobal("SpeechSynthesisUtterance", Audio);
  vi.stubGlobal("SpeechRecognition", Recognition);
  vi.stubGlobal("speechSynthesis", { speaking: false, cancel: vi.fn(), resume: vi.fn(), getVoices: () => [{ lang: "pt-PT" }, { lang: "en-US" }], speak: (audio: Audio) => { audios.push(audio); audio.onstart?.(); } });
  Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Android Mobile" });
});
afterEach(() => { cleanup(); cancelSpeech(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("hands-free lesson turns", () => {
  it("opens the English microphone only after all native synthesis onend events", async () => {
    render(<Session handsFree initial={[step("sayEn", word)]} onFinish={() => {}} />);
    await time(250);
    expect(microphones).toHaveLength(0);
    await finishAudio(); await time(350);
    expect(microphones).toHaveLength(1);
    expect(microphones[0]?.lang).toBe("en-US");
  });
  it("accepts ki, advances to Portuguese without a tap, and finishes after chave", async () => {
    const finish = vi.fn();
    render(<Session handsFree initial={[step("sayEn", word), step("sayPt", word)]} onFinish={finish} />);
    await time(250); await finishAudio(); await time(350);
    await act(async () => { microphones[0]?.reply("ki"); });
    expect(audios[0]?.text).toBe("Muito bem! Você pronunciou corretamente!");
    await finishAudio(); await time(1300); await time(400);
    expect(microphones).toHaveLength(1);
    expect(audios[0]?.lang).toBe("pt-PT");
    await finishAudio(); await time(350);
    expect(microphones[1]?.lang).toBe("pt-PT");
    await act(async () => { microphones[1]?.reply("chave"); });
    await finishAudio(); await time(1300);
    expect(finish).toHaveBeenCalledExactlyOnceWith({ correct: 2, total: 2, wrongIds: [], struggledIds: [] });
  });
  it("retries an unrelated response on the same word, with no failure XP", async () => {
    const finish = vi.fn();
    render(<Session handsFree initial={[step("sayEn", word)]} onFinish={finish} />);
    await time(250); await finishAudio(); await time(350);
    await act(async () => { microphones[0]?.reply("banana"); });
    expect(finish).not.toHaveBeenCalled();
    expect(microphones).toHaveLength(1);
    await finishAudio(); await time(350);
    expect(microphones[1]?.lang).toBe("en-US");
    await act(async () => { microphones[1]?.reply("kee"); });
    await finishAudio(); await time(1300);
    expect(finish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 1, struggledIds: [word.id] }));
  });
  it("listens again after silence instead of switching to manual", async () => {
    render(<Session handsFree initial={[step("listen", word)]} onFinish={() => {}} />);
    await time(250); await finishAudio(); await time(350);
    await act(async () => { const mic = microphones[0]; mic?.onerror({ error: "no-speech" }); mic?.onend(); });
    await time(6000);
    await finishAudio(); await time(350);
    expect(microphones.length).toBeGreaterThan(1);
    expect(screen.queryByLabelText("Resposta escrita")).toBeNull();
  });
  it("does not loop on denied permission and keeps manual retry available", async () => {
    render(<Session handsFree initial={[step("sayEn", word)]} onFinish={() => {}} />);
    await time(250); await finishAudio(); await time(350);
    await act(async () => { const mic = microphones[0]; mic?.onerror({ error: "not-allowed" }); mic?.onend(); });
    await time(20000);
    expect(microphones).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Falar" })).toBeEnabled();
  });
  it("retries the tutor's speech once by itself, then waits with the audio button and no microphone", async () => {
    render(<Session handsFree initial={[step("sayEn", word)]} onFinish={() => {}} />);
    await time(250);
    await act(async () => { audios[0]?.onerror?.(); });
    await time(1200);
    expect(audios.length).toBeGreaterThan(1);
    expect(screen.queryByRole("button", { name: /Ativar áudio/ })).toBeNull();
    await act(async () => { audios.at(-1)?.onerror?.(); });
    await time(20000);
    expect(microphones).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Ativar áudio/ })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
  it("pausing hands-free cancels a pending automatic microphone opening", async () => {
    render(<Session handsFree initial={[step("sayEn", word)]} onFinish={() => {}} />);
    await time(250);
    fireEvent.click(screen.getByRole("button", { name: "Mãos-livres ligado" }));
    await time(1000);
    expect(microphones).toHaveLength(0);
  });
  it("unmounting or a synthesis error cannot open a microphone", async () => {
    const view = render(<Session handsFree initial={[step("sayEn", word)]} onFinish={() => {}} />);
    await time(250);
    const pending = audios[0]; view.unmount();
    await act(async () => { pending?.onend?.(); }); await time(2000);
    expect(microphones).toHaveLength(0);
    const end = vi.fn(); const error = vi.fn();
    speakSequence([{ text: "key", lang: "en-US" }], { onEnd: end, onError: error });
    await time(250);
    audios.at(-1)?.onerror?.();
    await time(250);
    audios.at(-1)?.onerror?.();
    expect(error).toHaveBeenCalledOnce(); expect(end).not.toHaveBeenCalled();
  });
});