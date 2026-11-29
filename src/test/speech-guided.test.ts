import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { speak, speakGuided, speakSequence, cancelSpeech } from "@/lib/speech";

class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onboundary: ((event: { charIndex: number }) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) { this.text = text; }
}

let spoken: FakeUtterance[];

beforeEach(() => {
  vi.useFakeTimers();
  spoken = [];
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", {
    cancel: vi.fn(), resume: vi.fn(), getVoices: () => [{ lang: "pt-PT" }, { lang: "pt-BR" }, { lang: "en-US" }],
    speak: (utterance: FakeUtterance) => spoken.push(utterance),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("guided audio playback", () => {
  function delayedVoices() {
    const events = new EventTarget();
    let voices: { lang: string }[] = [{ lang: "en-US" }];
    vi.stubGlobal("speechSynthesis", {
      cancel: vi.fn(), resume: vi.fn(), getVoices: () => voices,
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
      speak: (audio: FakeUtterance) => spoken.push(audio),
    });
    return (loaded: { lang: string }[]) => { voices = loaded; events.dispatchEvent(new Event("voiceschanged")); };
  }
  it("speaks Portuguese by language tag when the browser never lists voices", () => {
    const events = new EventTarget();
    vi.stubGlobal("speechSynthesis", {
      cancel: vi.fn(), resume: vi.fn(), getVoices: () => [],
      addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
      speak: (audio: FakeUtterance) => spoken.push(audio),
    });
    const error = vi.fn();
    speakSequence([{ text: "Ouve em inglês:", lang: "pt-BR" }], { onError: error });
    expect(spoken).toHaveLength(0);
    vi.advanceTimersByTime(1500);
    expect(spoken[0]?.lang).toBe("pt-BR");
    expect(error).not.toHaveBeenCalled();
  });
  it("speaks once more when the engine silently drops an utterance, then reports failure", () => {
    const error = vi.fn();
    speakSequence([{ text: "key", lang: "en-US" }], { onError: error });
    expect(spoken).toHaveLength(1);
    vi.advanceTimersByTime(6100);
    expect(spoken).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    vi.advanceTimersByTime(6100);
    expect(error).toHaveBeenCalledOnce();
  });
  it("waits a moment after cancelling speech that was still playing", () => {
    vi.stubGlobal("speechSynthesis", {
      speaking: true, pending: false, cancel: vi.fn(), resume: vi.fn(), getVoices: () => [{ lang: "en-US" }],
      speak: (audio: FakeUtterance) => spoken.push(audio),
    });
    speakSequence([{ text: "key", lang: "en-US" }]);
    expect(spoken).toHaveLength(0);
    vi.advanceTimersByTime(80);
    expect(spoken).toHaveLength(1);
  });
  it.each(["pt-PT", "pt-BR"])("waits for voiceschanged before speaking Portuguese in %s", (lang) => {
    const load = delayedVoices();
    speak("Olá!", { lang });
    expect(spoken).toHaveLength(0);
    load([{ lang: "en-US" }, { lang }]);
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.voice).toEqual({ lang });
    expect(spoken[0]?.lang).toBe(lang);
    load([{ lang }]);
    expect(spoken).toHaveLength(1);
  });
  it("uses another Portuguese region rather than the default English voice", () => {
    const load = delayedVoices();
    speak("Olá!", { lang: "pt-PT" });
    load([{ lang: "en-US" }, { lang: "pt_BR" }]);
    expect(spoken[0]?.voice).toEqual({ lang: "pt_BR" });
    expect(spoken[0]?.lang).toBe("pt-BR");
  });
  it("never speaks Portuguese with English when no Portuguese voice is installed", () => {
    delayedVoices();
    const statuses: unknown[] = [];
    const onStatus = (event: Event) => { if (event instanceof CustomEvent) statuses.push(event.detail); };
    window.addEventListener("nanolingo:portuguese-voice", onStatus);
    speak("Olá!", { lang: "pt-PT" });
    vi.advanceTimersByTime(5000);
    expect(spoken).toHaveLength(0);
    expect(statuses).toEqual([false]);
    window.removeEventListener("nanolingo:portuguese-voice", onStatus);
  });
  it("cancels Portuguese waiting for voices when microphone capture starts", () => {
    const load = delayedVoices();
    speakSequence([{ text: "Ouve.", lang: "pt-PT" }, { text: "Hello", lang: "en-US" }]);
    cancelSpeech();
    load([{ lang: "pt-PT" }, { lang: "en-US" }]);
    vi.advanceTimersByTime(5000);
    expect(spoken).toHaveLength(0);
  });
  it("keeps a delayed Portuguese instruction ahead of the English training example", () => {
    const load = delayedVoices();
    speakSequence([{ text: "Ouve.", lang: "pt-BR" }, { text: "Hello", lang: "en-US" }]);
    load([{ lang: "pt-BR" }, { lang: "en-US" }]);
    expect(spoken.map((audio) => audio.lang)).toEqual(["pt-BR"]);
    spoken[0]?.onend?.();
    expect(spoken.map((audio) => audio.lang)).toEqual(["pt-BR", "en-US"]);
    expect(spoken[1]?.voice).toEqual({ lang: "en-US" });
  });
  it("orders Portuguese instructions and American English without overlapping", () => {
    speakSequence([{ text: "Ouve em inglês.", lang: "pt-PT" }, { text: "Hello", lang: "en-US" }, { text: "Agora fala em inglês.", lang: "pt-PT" }]);
    expect(spoken.map((audio) => audio.lang)).toEqual(["pt-PT"]);
    spoken[0]?.onend?.();
    expect(spoken.map((audio) => audio.lang)).toEqual(["pt-PT", "en-US"]);
    spoken[1]?.onend?.();
    expect(spoken.map((audio) => audio.lang)).toEqual(["pt-PT", "en-US", "pt-PT"]);
  });
  it("does not resume instructions after the microphone cancels playback", () => {
    speakSequence([{ text: "Ouve.", lang: "pt-BR" }, { text: "Hello", lang: "en-US" }]);
    cancelSpeech();
    spoken[0]?.onend?.();
    expect(spoken).toHaveLength(1);
  });
  it.each(["pt-PT", "pt-BR"])("prefers the requested Portuguese voice %s", (lang) => {
    const voices = [{ lang: "pt-BR" }, { lang: "pt-PT" }];
    vi.stubGlobal("speechSynthesis", {
      cancel: vi.fn(), resume: vi.fn(), getVoices: () => voices,
      speak: (utterance: FakeUtterance) => spoken.push(utterance),
    });
    speak("Olá", { lang });
    expect(spoken[0]?.lang).toBe(lang);
    expect(spoken[0]?.voice).toEqual({ lang });
  });
  it("starts paused audio immediately and highlights every word in sequence", () => {
    const highlighted: number[] = [];
    const onEnd = vi.fn();
    speakGuided("Nice to meet you", {
      mode: "paused",
      onWord: (index) => { if (index !== null) highlighted.push(index); },
      onEnd,
    });

    expect(spoken.map((item) => item.text)).toEqual(["Nice"]);
    expect(spoken[0]?.lang).toBe("en-US");
    for (let index = 0; index < 4; index++) {
      spoken[index]?.onend?.();
      vi.advanceTimersByTime(140);
    }

    expect(spoken.map((item) => item.text)).toEqual(["Nice", "to", "meet", "you"]);
    expect(highlighted).toEqual([0, 1, 2, 3]);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("provides timed highlighting in normal mode even without boundary events", () => {
    const highlighted: number[] = [];
    speakGuided("Nice to meet you", {
      mode: "normal",
      onWord: (index) => { if (index !== null && highlighted.at(-1) !== index) highlighted.push(index); },
      onEnd: () => {},
    });

    expect(spoken.map((item) => item.text)).toEqual(["Nice to meet you"]);
    vi.advanceTimersByTime(3000);
    expect(highlighted).toEqual([0, 1, 2, 3]);
  });

  it("ultra-slow mode speaks each word very slowly with a ~700ms silence", () => {
    speakGuided("Nice to", { mode: "ultraSlow", onWord: () => {}, onEnd: () => {} });
    expect(spoken[0]?.rate).toBe(0.4);
    spoken[0]?.onend?.();
    vi.advanceTimersByTime(600);
    expect(spoken).toHaveLength(1);
    vi.advanceTimersByTime(100);
    expect(spoken.map((u) => u.text)).toEqual(["Nice", "to"]);
  });
});
