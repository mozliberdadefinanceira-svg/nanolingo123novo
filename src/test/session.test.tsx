import { cleanup, fireEvent, render as renderView, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Session, lessonSteps, step } from "@/components/Session";
import { gradeName, type Word } from "@/lib/content";
import { DEFAULT_PERSONAL_ITEMS } from "@/lib/personal";
import * as speech from "@/lib/speech";
import { DEFAULT, update } from "@/lib/progress";
import { accountKey } from "@/lib/local-account";

const word: Word = { id: "test-hello", en: "Hello", pt: "Olá" };

function render(ui: Parameters<typeof renderView>[0]) {
  const result = renderView(ui);
  // Unsupported browsers now offer offline recording first: explicitly choose keyboard practice.
  const keyboard = screen.queryByRole("button", { name: "Usar teclado" });
  if (keyboard) fireEvent.click(keyboard);
  return result;
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("guided spoken lesson", () => {
  it.each([
    ["personal-bed", "sayEn", "a bad"], ["personal-bed", "sayPt", "a calma"],
    ["personal-key", "inverted", "the ki"], ["personal-key", "listen", "uma xave"],
  ] as const)("accepts short personal answers in %s / %s", (id, type, heard) => {
    const item = DEFAULT_PERSONAL_ITEMS.find((value) => value.id === id);
    if (!item) throw new Error(`Missing item ${id}`);
    render(<Session handsFree={false} initial={[step(type, item)]} onFinish={() => {}} />);
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: heard } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(JSON.parse(localStorage.getItem(accountKey("nanolingo:v1")) ?? "{}").words[id].correct).toBeGreaterThan(0);
  });
  it("starts every expression with active English and Portuguese speaking, without a passive intro", () => {
    const steps = lessonSteps([word]);

    expect(steps[0]?.type).toBe("sayEn");
    expect(steps[1]?.type).toBe("sayPt");
    expect(steps).toHaveLength(4);
    expect(steps.some((item) => (item.type as string) === "intro")).toBe(false);
  });

  it("confirms what was said in English before asking for the spoken Portuguese meaning", () => {
    render(<Session handsFree={false} initial={[step("sayEn", word), step("sayPt", word)]} onFinish={() => {}} />);

    expect(screen.getAllByText("Hello").length).toBeGreaterThan(0);
    expect(screen.getByText("Olá")).toBeInTheDocument();
    expect(screen.queryByText("Percebi, continuar")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(screen.getByText("Muito bem!")).toBeInTheDocument();
    expect(screen.getByText("Você disse:")).toBeInTheDocument();
    expect(screen.getByText("“Hello”")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Agora o significado" }));

    expect(screen.getByText("Agora diz o significado:")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Olá" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(screen.getByText("Muito bem!")).toBeInTheDocument();
    expect(screen.getByText("“Olá”")).toBeInTheDocument();
  });

  it("shows a bright language cue beside the response control", () => {
    render(<Session handsFree={false} initial={[step("sayEn", word)]} onFinish={() => {}} />);

    expect(screen.getByRole("status")).toHaveTextContent("Fale em Inglês");
    expect(screen.getByRole("status")).toHaveTextContent("🇺🇸");
    expect(screen.getByText("Guia aproximado", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("Não consigo falar agora — saltar")).not.toBeInTheDocument();
  });

  it("keeps a teaching mistake on the same word without recording a failure", () => {
    render(<Session handsFree={false} initial={[step("sayEn", word), step("sayPt", word)]} onFinish={() => {}} />);

    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Goodbye" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(screen.getByText("Quase lá!")).toBeInTheDocument();
    expect(screen.getByText(/Quase lá! Errar é treinar|Foi por pouco|Tudo bem errar/)).toBeInTheDocument();
    expect(localStorage.getItem(accountKey("nanolingo:v1"))).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.getAllByText("Hello").length).toBeGreaterThan(0);
    expect(screen.queryByText("Agora diz o significado:")).not.toBeInTheDocument();
  });

  it("records a test mistake and advances only when the learner continues", () => {
    render(<Session handsFree={false} initial={[step("listen", word), step("inverted", word)]} onFinish={() => {}} />);

    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Boa noite" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    // First miss: shows what was heard, hides the answer, allows a second try.
    expect(screen.getByText(/Quase lá! Errar é treinar|Foi por pouco|Tudo bem errar/)).toBeInTheDocument();
    expect(screen.queryByText("Resposta correta")).not.toBeInTheDocument();
    expect(localStorage.getItem(accountKey("nanolingo:v1"))).toBeNull();

    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Boa noite" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.getByText("Resposta correta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeInTheDocument();
    expect(localStorage.getItem(accountKey("nanolingo:v1"))).toContain('"status":"red"');

    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByText("Como se diz em inglês?")).toBeInTheDocument();
  });

  it("counts a nearly identical attempt as correct without a confirmation round", () => {
    render(<Session handsFree={false} initial={[step("inverted", word)]} onFinish={() => {}} />);
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Hellong" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByText("Você tentava dizer qual destas?")).not.toBeInTheDocument();
    expect(screen.getByText("Muito bem!")).toBeInTheDocument();
  });

  it("treats an unrelated answer as a miss without offering options", () => {
    render(<Session handsFree={false} initial={[step("inverted", word)]} onFinish={() => {}} />);
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Good morning" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByText("Você tentava dizer qual destas?")).not.toBeInTheDocument();
    expect(screen.getByText(/Quase lá! Errar é treinar|Foi por pouco|Tudo bem errar/)).toBeInTheDocument();
  });

  it("marks a word for confirmation even when the second try is correct", () => {
    const onFinish = vi.fn();
    render(<Session handsFree={false} initial={[step("inverted", word)]} onFinish={onFinish} />);
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Good morning" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, struggledIds: [word.id] }));
  });
});

describe("regional grade names", () => {
  it("uses Classe in Mozambique and Série in Brazil", () => {
    expect(gradeName(1, "mz")).toBe("1ª Classe");
    expect(gradeName(10, "br")).toBe("10ª Série");
  });
});

describe("Portuguese meaning audio", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    update(() => ({ ...DEFAULT }));
  });

  it("keeps spoken lesson guidance on later visits after presentations are seen", () => {
    vi.useFakeTimers();
    update(() => ({ ...DEFAULT, guidesSeen: ["page:/licao/class", "page:/missao"] }));
    const sequence = vi.spyOn(speech, "speakSequence").mockReturnValue(() => {});
    const first = render(<Session handsFree={false} initial={[step("sayEn", word)]} onFinish={() => {}} />);
    vi.advanceTimersByTime(250);
    first.unmount();
    render(<Session handsFree={false} initial={[step("sayEn", word)]} onFinish={() => {}} />);
    vi.advanceTimersByTime(250);
    expect(sequence).toHaveBeenCalledTimes(2);
    expect(sequence).toHaveBeenLastCalledWith(expect.arrayContaining([{ text: "Hello", lang: "en-US" }]));
  });

  it.each([
    ["mz", "pt-PT", "Telemóvel"],
    ["br", "pt-BR", "Celular"],
  ] as const)("teaches and replays the Portuguese meaning for %s", (locale, lang, translation) => {
    vi.useFakeTimers();
    update(() => ({ ...DEFAULT, locale }));
    const speak = vi.spyOn(speech, "speak").mockImplementation(() => {});
    const sequence = vi.spyOn(speech, "speakSequence").mockReturnValue(() => {});
    const phone: Word = { id: "test-phone", en: "Cell phone", pt: "Telemóvel", br: "Celular" };
    render(<Session handsFree={false} initial={[step("sayEn", phone), step("sayPt", phone)]} onFinish={() => {}} />);
    vi.advanceTimersByTime(250);
    expect(sequence).toHaveBeenLastCalledWith(expect.arrayContaining([{ text: "Cell phone", lang: "en-US" }]));

    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Cell phone" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    speak.mockClear(); sequence.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Agora o significado" }));
    vi.advanceTimersByTime(250);
    const meaning = sequence.mock.lastCall?.[0] ?? [];
    expect(meaning.map((part) => part.text)).toContain(translation);
    expect(meaning.every((part) => part.lang === lang)).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /^Ouvir$/ }));
    expect(speak).toHaveBeenLastCalledWith(translation, { lang });
    fireEvent.click(screen.getByRole("button", { name: /^Lento$/ }));
    expect(speak).toHaveBeenLastCalledWith(translation, { lang, slow: true });
    expect(speak.mock.calls.some(([text]) => text.includes("Cell phone"))).toBe(false);
  });

  it("cancels pending English audio when moving quickly to sayPt", () => {
    vi.useFakeTimers();
    const speak = vi.spyOn(speech, "speak").mockImplementation(() => {});
    const sequence = vi.spyOn(speech, "speakSequence").mockReturnValue(() => {});
    render(<Session handsFree={false} initial={[step("sayEn", word), step("sayPt", word)]} onFinish={() => {}} />);
    fireEvent.change(screen.getByLabelText("Resposta escrita"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.click(screen.getByRole("button", { name: "Agora o significado" }));
    vi.advanceTimersByTime(250);
    const meaning = sequence.mock.lastCall?.[0] ?? [];
    expect(meaning.map((part) => part.text)).toContain("Olá");
    expect(meaning.every((part) => part.lang === "pt-PT")).toBe(true);
    expect(speak).not.toHaveBeenCalled();
  });
});
