/** Warm, shame-free copy for Portuguese speakers. Pure and deterministic by seed. */
export const CHEERS = [
  "Que orgulho! A tua voz já fala inglês.",
  "Cada palavra dita em voz alta é coragem. Continua!",
  "Estás a construir algo bonito, um passo de cada vez.",
  "O teu sotaque é a tua história — e o mundo entende-te.",
];
export const ALMOST = [
  "Quase lá! Errar é treinar — ninguém nasce a saber.",
  "Foi por pouco! Respira e tenta com calma.",
  "Tudo bem errar aqui. É assim que se aprende.",
];
export const cheer = (seed: number) => CHEERS[Math.abs(seed) % CHEERS.length]!;
export const almost = (seed: number) => ALMOST[Math.abs(seed) % ALMOST.length]!;

/** Speaking combo milestones: 3x and 5x celebrate, then every 5 more. */
export const comboMilestone = (combo: number) => combo === 3 || (combo >= 5 && combo % 5 === 0);
export const formatSpoken = (seconds: number) =>
  seconds < 60 ? `${Math.round(seconds)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
