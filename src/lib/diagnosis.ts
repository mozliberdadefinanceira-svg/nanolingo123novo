import { normalize } from "./speech";

export type Chunk = { text: string; ok: boolean };
export type WordDiagnosis = { word: string; chunks: Chunk[]; ok: boolean };
export type Diagnosis = { words: WordDiagnosis[]; tips: string[] };

/** Rough English/Portuguese syllables: each vowel group with its leading consonants; trailing consonants stay on the last chunk. */
export function syllables(word: string): string[] {
  const parts = word.toLowerCase().match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$|[^aeiouy](?=[^aeiouy]))?/g);
  if (!parts || parts.join("") !== word.toLowerCase()) return [word];
  // Silent final "e" ("name", "home") stays attached to the previous chunk.
  if (parts.length > 1 && /^[^aeiouy]*e$/.test(parts.at(-1)!)) { const last = parts.pop()!; parts[parts.length - 1] += last; }
  return parts;
}

/** Which target characters appear, in order, in the heard word (LCS alignment). */
function matchedChars(target: string, heard: string): boolean[] {
  const m = target.length, n = heard.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
    dp[i]![j] = target[i] === heard[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
  const hit = new Array<boolean>(m).fill(false);
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (target[i] === heard[j]) { hit[i] = true; i++; j++; }
    else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++; else j++;
  }
  return hit;
}

const similar = (a: string, b: string) => { const h = matchedChars(a, b).filter(Boolean).length; return h / Math.max(a.length, b.length); };

export function diagnose(target: string, heard: string, english = true): Diagnosis {
  const tw = normalize(target).split(" ").filter(Boolean);
  const hw = normalize(heard).split(" ").filter(Boolean);
  const words = tw.map((w) => {
    const best = hw.reduce((b, h) => (similar(w, h) > similar(w, b) ? h : b), hw[0] ?? "");
    const hit = matchedChars(w, best);
    let pos = 0;
    const chunks = syllables(w).map((syl) => {
      const got = hit.slice(pos, pos + syl.length).filter(Boolean).length;
      pos += syl.length;
      return { text: syl, ok: got === syl.length };
    });
    const ok = best === w || (chunks.every((c) => c.ok) && best.length <= w.length + 1);
    return { word: w, chunks: ok ? chunks.map((c) => ({ ...c, ok: true })) : chunks, ok };
  });
  return { words, tips: english ? pronunciationTips(target, heard) : [] };
}

/** Short tips aimed at common habits of Portuguese speakers. */
export function pronunciationTips(target: string, heard: string): string[] {
  const t = normalize(target), h = normalize(heard);
  const tw = t.split(" "), hw = h.split(" ");
  const tips: string[] = [];
  if (tw.some((w) => /[bdgkptv]$/.test(w) && hw.some((x) => x.startsWith(w) && /^[iue]$/.test(x.slice(w.length)))) ||
      (/[bdgkptv]$/.test(t) && /[bdgkptv][iue]$/.test(h)))
    tip(tips, "Sem “i” no fim: em “bed” ou “cup” a última consoante fica muda — fecha a boca e pára.");
  if (/th/.test(t)) tip(tips, "Som “th”: põe a ponta da língua entre os dentes e sopra o ar (não é “d” nem “f”).");
  if (tw.some((w) => w.startsWith("h")) && !hw.some((x) => x.startsWith("h")))
    tip(tips, "O “h” inglês é um sopro leve, como embaciar um vidro — não é mudo nem “r”.");
  if (tw.some((w) => /^s[ptkmnl]/.test(w)) && hw.some((x) => /^[ie]s[ptkmnl]/.test(x)))
    tip(tips, "Começa direto no “s”: “school”, não “iscool”.");
  if (/r/.test(t) && !/r/.test(h)) tip(tips, "“R” americano: enrola a língua para trás sem tocar no céu da boca.");
  if (tw.some((w) => /l$/.test(w)) && hw.some((x) => /u$/.test(x))) tip(tips, "“L” final: encosta a língua atrás dos dentes, não o troques por “u”.");
  if (/ee|ea/.test(t)) tip(tips, "“ee” é um “i” longo e sorridente: estica o som.");
  if (!tips.length) tip(tips, "Ouve em modo lento e repete sílaba a sílaba, marcando as partes em vermelho.");
  return tips.slice(0, 2);
}
const tip = (list: string[], s: string) => { if (!list.includes(s)) list.push(s); };
