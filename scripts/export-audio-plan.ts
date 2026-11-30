import { ALL_WORDS, LEVELS, SENTENCES, THINGS, ptOf, type Locale, type Word } from "../src/lib/content";
import { lessonInstruction, pageGuide } from "../src/lib/guidance";
import { praiseLine } from "../src/lib/handsfree";
import { SCENARIOS } from "../src/lib/dialogs";
import { MENTOR_LINES } from "../src/lib/mentor";
import { WELCOME_STEPS } from "../src/lib/welcome";
import { greetingText, type GreetingKind } from "../src/lib/greeting";
import { reactionLine, type MentorEmotion } from "../src/lib/mentor-reactions";
import { audioKey } from "../src/lib/audio-key";
import { pronunciationTokens } from "../src/lib/pronunciation";

type Part = { text: string; lang: string };
type Clip = { key: string; sprite: string; parts: Part[] };
const clips = new Map<string, Clip>();
const add = (parts: Part[], sprite: string) => {
  const clean = parts.filter((part) => part.text.trim());
  if (!clean.length) return;
  const key = audioKey(clean);
  const previous = clips.get(key);
  if (previous && JSON.stringify(previous.parts) !== JSON.stringify(clean)) throw new Error(`Audio key collision: ${key}`);
  clips.set(key, { key, sprite: previous?.sprite ?? sprite, parts: clean });
};
const lang = (locale: Locale) => locale === "br" ? "pt-BR" : "pt-PT";
const single = (text: string, locale: Locale) => [{ text, lang: lang(locale) }];
const english = (text: string) => [{ text, lang: "en-US" }];
const locales: Locale[] = ["mz", "br"];

for (const level of LEVELS) {
  const words = level.topics.flatMap((topic) => topic.words);
  for (const word of words) add(english(word.en), `level-${level.n}-en`);
  for (const locale of locales) {
    const sprite = `level-${level.n}-${locale}`;
    for (const word of words) {
      const pt = ptOf(word, locale);
      add(single(pt, locale), sprite);
      for (const type of ["sayEn", "sayPt", "listen", "inverted"]) add(lessonInstruction(type, word, locale, true), sprite);
    }
  }
}

// Personal objects and review use the same recorded vocabulary whenever the text matches.
for (const word of THINGS.flatMap((thing) => thing.words)) {
  add(english(word.en), "things-en");
  for (const locale of locales) {
    add(single(ptOf(word, locale), locale), `things-${locale}`);
    for (const type of ["sayEn", "sayPt", "listen", "inverted"]) add(lessonInstruction(type, word, locale, true), `things-${locale}`);
  }
}
for (const sentence of SENTENCES) add(english(sentence), "things-en");
const pronunciationTexts = [
  ...ALL_WORDS.map((word) => word.en), ...SENTENCES,
  ...SCENARIOS.flatMap((scenario) => scenario.turns.flatMap((turn) => [turn.partner, ...turn.replies.map((reply) => reply.en)])),
];
for (const text of pronunciationTexts) for (const token of pronunciationTokens(text)) add(english(token.text), "tokens-en");

const guidePaths = ["/", "/boas-vindas", "/revisao", "/administracao", "/convidar", "/missao", "/coisas", "/dialogos", "/dialogo/coffee", "/jogos", "/voz", "/resumo/1", "/avaliacao/1/1", "/exame/1", "/definicoes", "/outra"];
const emotions: MentorEmotion[] = ["ready", "first", "support", "success", "combo"];
for (const locale of locales) {
  const shared = `shared-${locale}`;
  for (const path of guidePaths) for (const guide of pageGuide(path)) add(single(guide.text, locale), shared);
  for (const lines of Object.values(MENTOR_LINES)) for (const line of lines) add(single(line.pt, locale), shared);
  for (const step of WELCOME_STEPS) {
    add(single(`${step.key === "reason" ? "Olá! Eu sou o NanoLingo. Vou conhecer-te em três passos. " : ""}${step.ask}`, locale), shared);
    for (const option of step.options) add(single(option.reply, locale), shared);
  }
  for (const kind of ["first", "daily", "away"] as GreetingKind[]) add(single(greetingText(kind, { streakDays: 0, spokenMinutes: 0, review: 0 }), locale), shared);
  for (const type of ["sayEn", "sayPt", "listen", "inverted"]) add(single(praiseLine(type), locale), shared);
  for (const emotion of emotions) for (let seed = 0; seed < 24; seed++) add(single(reactionLine(emotion, seed), locale), shared);
  for (const text of [
    "Muito bem!", "Estou a ouvir, com calma. Quando estiveres pronto, fala.", "Tudo bem, sem pressa. Fala um pouco mais alto quando quiseres.",
    "A resposta certa é:", "Vamos continuar.", "Quase! Ouve outra vez com calma:", "Agora repete em inglês:", "Quase! Ouve outra vez:",
    "Houve uma pequena dificuldade aqui… vamos tentar de novo!", "Sem pressa. Vamos ouvir outra vez com calma.", "Quando quiseres, é a tua vez.",
    "Significa", "Repete comigo em inglês:", "E o que significa em português?", "Em português significa:", "Agora repete comigo em inglês:", "Agora o significado. Em português significa:", "E o que significa esta palavra em português?",
    "Como se diz em inglês:", "Responde em inglês.", "Agora diz o significado em português.", "Diz em português:",
    "Muito bem! Em português significa:", "Agora toca no microfone e diz em português.", "Toca no microfone e responde em inglês. Se precisares, toca em Ajuda.",
    "Ouve em inglês:", "Ouve com atenção a expressão em inglês.", "Agora toca no microfone e repete em inglês.", "Agora toca no microfone e diz o significado em português. Se precisares, toca em Ajuda.",
    "Não te ouvi. Responde em inglês, estou a ouvir.", "Ainda não te ouvi. Fala um pouco mais alto.",
    "Este é o teu livro. Procura uma expressão ou toca no altifalante para ouvir inglês. O caracol lê devagar. Toca em Notas para escrever as tuas descobertas.",
    "Escreve a tua descoberta no caderno e toca em Guardar notas.",
    "Estes são os teus tesouros dos jogos. Os títulos são conquistas tuas. Toca no altifalante para ouvir uma expressão em inglês.",
    "Lê as explicações destas expressões. Podes voltar às palavras ou às tuas notas nos botões acima.",
    "Escolhe uma sugestão para ouvir devagar. Depois responde em inglês no microfone ou no teclado.",
    "Ouve a outra pessoa. Agora responde em inglês. Toca em Sugestões se precisares de uma frase para começar.",
    "Que orgulho de ti! O teu tesouro ficou guardado no Livro B dois.",
  ]) add(single(text, locale), shared);
}

for (const scenario of SCENARIOS) {
  for (const turn of scenario.turns) {
    add(english(turn.partner), "dialogues-en");
    for (const reply of turn.replies) add(english(reply.en), "dialogues-en");
    for (const locale of locales) {
      const sprite = `dialogues-${locale}`;
      for (const handsFree of [true, false]) add([
        { text: "Ouve a outra pessoa em inglês.", lang: lang(locale) }, { text: turn.partner, lang: "en-US" },
        { text: handsFree ? "Agora responde em inglês." : "Agora responde em inglês. Toca no microfone ou em Teclado. Se precisares, toca em Sugestões.", lang: lang(locale) },
      ], sprite);
      for (const reply of turn.replies) {
        add([{ text: "Podes dizer assim:", lang: lang(locale) }, { text: reply.en, lang: "en-US" }, { text: "Agora tu.", lang: lang(locale) }], sprite);
        add([{ text: "Boa tentativa. Podias dizer:", lang: lang(locale) }, { text: reply.en, lang: "en-US" }, { text: "Vamos continuar.", lang: lang(locale) }], sprite);
        add([{ text: "Quase. Ouve e repete:", lang: lang(locale) }, { text: reply.en, lang: "en-US" }], sprite);
      }
    }
  }
}

const plan = { version: 1, generatedAt: new Date().toISOString(), clips: [...clips.values()] };
await Bun.write("/tmp/nanolingo-audio/plan.json", JSON.stringify(plan));
console.log(`Exported ${plan.clips.length} clips across ${new Set(plan.clips.map((clip) => clip.sprite)).size} sprites.`);
