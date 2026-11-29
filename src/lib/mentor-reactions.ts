export type MentorEmotion = "ready" | "first" | "success" | "combo" | "support";
const lines: Record<MentorEmotion, string[]> = {
  ready: ["Estou aqui, na tua equipa. Vamos juntos!", "Um passo de cada vez. Confio em ti!", "A tua voz merece ser ouvida. Experimenta!"],
  first: ["À primeira! Dá cá mais cinco!", "Olha para ti! Acertaste logo — que orgulho!", "Essa saiu de primeira. A tua confiança está a crescer!"],
  success: ["Conseguiste! Eu sabia que eras capaz.", "Cada tentativa valeu a pena. Boa!", "Mais uma conquista tua. Estou a torcer por ti!"],
  combo: ["Que ritmo! Estamos a voar juntos!", "Uma atrás da outra! Estás imparável!", "Já sentes a diferença? Essa confiança é tua!"],
  support: ["Respira. Não tens de acertar tudo. Estou contigo.", "Foi só uma tentativa, não é o teu limite. Vamos com calma?", "Sem vergonha de tentar outra vez. Eu fico aqui contigo."],
};
export function mentorEmotion(ok: boolean | null, firstTry: boolean, combo: number): MentorEmotion {
  if (ok === false) return "support";
  if (ok === null) return "ready";
  return combo >= 3 ? "combo" : firstTry ? "first" : "success";
}
export function reactionLine(emotion: MentorEmotion, seed = 0) {
  const options = lines[emotion];
  return options[Math.abs(seed) % options.length] ?? options[0] ?? "Estou contigo!";
}