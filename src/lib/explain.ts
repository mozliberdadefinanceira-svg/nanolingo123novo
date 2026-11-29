import { normalize } from "./speech";

/** Local, rule-based "why" notes: grammar patterns found in the English phrase, plus what differs from the learner's answer. */
const RULES: { test: RegExp; why: string }[] = [
  { test: /\b(i'm|you're|he's|she's|it's|we're|they're|that's|what's|i'll|don't|can't|won't|isn't|didn't)\b/i, why: "Contração: “I'm” = “I am”, “don't” = “do not”. Na fala real os americanos quase sempre juntam as duas palavras." },
  { test: /\b(will|'ll)\b/i, why: "“will” marca o futuro ou uma decisão de agora: “I'll call you” = vou-te ligar." },
  { test: /\bgoing to\b/i, why: "“going to” é um plano já decidido: “I'm going to travel” = vou viajar (já está combinado)." },
  { test: /\b(have|has) (been|\w+ed|done|seen|gone|had)\b/i, why: "Present perfect (have + particípio): liga o passado ao agora — “I have been here” = estou aqui (até agora)." },
  { test: /\b\w{3,}ed\b/i, why: "Terminação “-ed” = passado: “worked” = trabalhei/trabalhou. Serve para todas as pessoas." },
  { test: /\b(am|is|are|was|were) \w+ing\b/i, why: "be + “-ing” = ação a acontecer: “I am eating” = estou a comer / estou comendo." },
  { test: /^(do|does|did)\b/i, why: "Perguntas em inglês começam com “do/does/did” quando não há outro verbo auxiliar: “Do you like…?”." },
  { test: /\b(does|he|she|it) \w+s\b/i, why: "Com he/she/it o verbo ganha “-s” no presente: “she works”, “it costs”." },
  { test: /\b(can|could)\b/i, why: "“can” = poder/saber fazer; “could” é a forma mais educada: “Could you help me?”." },
  { test: /\bwould\b/i, why: "“would” suaviza pedidos: “I would like…” é mais educado que “I want…”." },
  { test: /\bthere (is|are|was|were)\b/i, why: "“there is/are” = há/existe: “is” para um, “are” para vários." },
  { test: /\ban\b/i, why: "Usa “an” antes de som de vogal (an apple, an hour) e “a” antes de som de consoante (a car)." },
  { test: /\b(get|go|come|look|pick|give|take|turn|put|find|figure|hang|run|work|make) (up|out|off|on|in|over|back|down|away|around)\b/i, why: "Phrasal verb: verbo + partícula muda o sentido (“give up” = desistir). Aprende-o como um bloco inteiro." },
  { test: /\b(please|thank|sorry|excuse me)\b/i, why: "Fórmula de cortesia fixa — em inglês americano usa-se muito, mesmo em situações simples." },
  { test: /^(how|what|where|when|why|who|which)\b/i, why: "Pergunta com palavra interrogativa: ela vem primeiro e o verbo logo a seguir (“Where is…?”, “How are…?”)." },
  { test: /\b(my|your|his|her|our|their)\b/i, why: "Possessivos (my, your, his…) não levam artigo: “my name”, nunca “the my name”." },
];

export function explanations(en: string, heard = ""): string[] {
  const out: string[] = [];
  const t = normalize(en).split(" "), h = normalize(heard).split(" ").filter(Boolean);
  if (h.length) {
    const missing = t.filter((w) => !h.includes(w));
    if (missing.length && missing.length <= 2 && missing.every((w) => w.length <= 4))
      out.push(`Faltou: “${missing.join(" ")}”. Estas palavras curtas são obrigatórias em inglês, mesmo quando em português as omitimos.`);
    else if (t.length > 1 && h.length < t.length - 1) out.push("A frase ficou incompleta: em inglês diz-se o bloco inteiro, palavra a palavra.");
  }
  for (const r of RULES) if (r.test.test(en) && out.length < 3) out.push(r.why);
  return out;
}
