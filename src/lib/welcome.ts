export type WelcomeOption = { id: string; emoji: string; label: string; hint: string; reply: string };
export type WelcomeStep = { key: "reason" | "dailyMinutes" | "level"; ask: string; options: WelcomeOption[] };

export const WELCOME_STEPS: WelcomeStep[] = [
  { key: "reason", ask: "Porque queres aprender inglês?", options: [
    { id: "trabalho", emoji: "💼", label: "Trabalho", hint: "Entrevistas e reuniões", reply: "Boa escolha! O inglês abre portas no trabalho." },
    { id: "viagem", emoji: "✈️", label: "Viajar", hint: "Aeroporto, hotel e rua", reply: "Que aventura! Vamos preparar-te para viajar." },
    { id: "filmes", emoji: "🎬", label: "Filmes e música", hint: "Entender sem legendas", reply: "Adoro! Um dia vais ver filmes sem legendas." },
    { id: "estudos", emoji: "🎓", label: "Estudos", hint: "Escola e bolsas", reply: "Excelente! Vamos reforçar os teus estudos." },
  ] },
  { key: "dailyMinutes", ask: "Quanto tempo queres praticar por dia?", options: [
    { id: "5", emoji: "🌱", label: "5 minutos", hint: "Leve", reply: "Cinco minutos todos os dias já fazem diferença!" },
    { id: "10", emoji: "🔥", label: "10 minutos", hint: "Regular", reply: "Dez minutos por dia, ritmo perfeito!" },
    { id: "15", emoji: "⚡", label: "15 minutos", hint: "Sério", reply: "Uau, quinze minutos! Vais avançar rápido." },
    { id: "20", emoji: "🚀", label: "20 minutos", hint: "Intenso", reply: "Vinte minutos! Que energia, estou contigo." },
  ] },
  { key: "level", ask: "Quanto inglês já sabes?", options: [
    { id: "zero", emoji: "🥚", label: "Nada ainda", hint: "Começo do zero", reply: "Perfeito, começamos juntos da primeira palavra." },
    { id: "pouco", emoji: "🐣", label: "Algumas palavras", hint: "Hello, thank you…", reply: "Ótimo, já tens uma base para crescer." },
    { id: "basico", emoji: "🐥", label: "Frases simples", hint: "Apresento-me", reply: "Muito bem! Vamos ganhar confiança a falar." },
    { id: "conversa", emoji: "🦅", label: "Converso um pouco", hint: "Quero fluência", reply: "Fantástico! Vamos levar-te à fluência." },
  ] },
];
