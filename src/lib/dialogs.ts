import { isMatch, matchKind, type MatchKind } from "./speech";

export type Reply = { en: string; pt: string };
export type Turn = { partner: string; partnerPt: string; replies: Reply[] };
export type Scenario = { id: string; emoji: string; title: string; place: string; turns: Turn[] };

export const DIALOG_XP_PER_TURN = 10;
export const DIALOG_XP_HELPED = 5;
export const DIALOG_XP_BONUS = 20;

export const SCENARIOS: Scenario[] = [
  { id: "coffee", emoji: "☕", title: "Pedir um café", place: "Coffee shop", turns: [
    { partner: "Hi there! What can I get for you?", partnerPt: "Olá! O que vai ser?", replies: [{ en: "A coffee, please", pt: "Um café, por favor" }, { en: "Can I get a latte?", pt: "Pode ser um latte?" }] },
    { partner: "Sure. What size would you like?", partnerPt: "Claro. Que tamanho quer?", replies: [{ en: "Medium, please", pt: "Médio, por favor" }, { en: "A small one", pt: "Um pequeno" }] },
    { partner: "For here or to go?", partnerPt: "Para tomar aqui ou para levar?", replies: [{ en: "To go, please", pt: "Para levar, por favor" }, { en: "For here", pt: "Para aqui" }] },
    { partner: "That's four fifty. Cash or card?", partnerPt: "São quatro e cinquenta. Dinheiro ou cartão?", replies: [{ en: "Card, please", pt: "Cartão, por favor" }, { en: "Cash", pt: "Dinheiro" }] },
    { partner: "Here you go. Have a nice day!", partnerPt: "Aqui está. Tenha um bom dia!", replies: [{ en: "Thank you, you too", pt: "Obrigado, igualmente" }, { en: "Thanks", pt: "Obrigado" }] },
  ] },
  { id: "hotel", emoji: "🏨", title: "Check-in no hotel", place: "Hotel", turns: [
    { partner: "Good evening! How can I help you?", partnerPt: "Boa noite! Como posso ajudar?", replies: [{ en: "I have a reservation", pt: "Tenho uma reserva" }, { en: "I want to check in", pt: "Quero fazer o check-in" }] },
    { partner: "Great. What's the name on the reservation?", partnerPt: "Ótimo. Em que nome está a reserva?", replies: [{ en: "My name is Ana", pt: "O meu nome é Ana" }, { en: "It's under Silva", pt: "Está em nome de Silva" }] },
    { partner: "Can I see your passport, please?", partnerPt: "Posso ver o seu passaporte, por favor?", replies: [{ en: "Here you go", pt: "Aqui está" }, { en: "Yes, here it is", pt: "Sim, aqui está" }] },
    { partner: "You're in room two oh five. Breakfast is at seven.", partnerPt: "Está no quarto 205. O pequeno-almoço é às sete.", replies: [{ en: "What is the wifi password?", pt: "Qual é a senha do wifi?" }, { en: "Thank you", pt: "Obrigado" }] },
    { partner: "Enjoy your stay!", partnerPt: "Aproveite a estadia!", replies: [{ en: "Thanks a lot", pt: "Muito obrigado" }, { en: "Good night", pt: "Boa noite" }] },
  ] },
  { id: "airport", emoji: "🛂", title: "Imigração no aeroporto", place: "Airport", turns: [
    { partner: "Next, please. Passport, please.", partnerPt: "Próximo, por favor. Passaporte, por favor.", replies: [{ en: "Here you go", pt: "Aqui está" }, { en: "Here it is", pt: "Aqui está" }] },
    { partner: "What is the purpose of your visit?", partnerPt: "Qual é o motivo da sua visita?", replies: [{ en: "Tourism", pt: "Turismo" }, { en: "I am here for work", pt: "Estou aqui a trabalho" }] },
    { partner: "How long are you staying?", partnerPt: "Quanto tempo vai ficar?", replies: [{ en: "One week", pt: "Uma semana" }, { en: "Two weeks", pt: "Duas semanas" }] },
    { partner: "Where are you staying?", partnerPt: "Onde vai ficar?", replies: [{ en: "At a hotel", pt: "Num hotel" }, { en: "With my friend", pt: "Com um amigo" }] },
    { partner: "Okay. Welcome to the United States.", partnerPt: "Certo. Bem-vindo aos Estados Unidos.", replies: [{ en: "Thank you", pt: "Obrigado" }, { en: "Thank you very much", pt: "Muito obrigado" }] },
  ] },
  { id: "directions", emoji: "🗺️", title: "Pedir direções na rua", place: "Street", turns: [
    { partner: "Hey, do you need help?", partnerPt: "Ei, precisa de ajuda?", replies: [{ en: "Yes, please", pt: "Sim, por favor" }, { en: "Excuse me, I am lost", pt: "Com licença, estou perdido" }] },
    { partner: "Where are you trying to go?", partnerPt: "Para onde quer ir?", replies: [{ en: "Where is the subway?", pt: "Onde fica o metro?" }, { en: "I need the bus stop", pt: "Preciso da paragem de autocarro" }] },
    { partner: "Go straight and turn left at the light.", partnerPt: "Siga em frente e vire à esquerda no semáforo.", replies: [{ en: "Is it far?", pt: "É longe?" }, { en: "Turn left?", pt: "Virar à esquerda?" }] },
    { partner: "No, it's about five minutes walking.", partnerPt: "Não, são uns cinco minutos a pé.", replies: [{ en: "Thank you so much", pt: "Muito obrigado" }, { en: "Great, thanks", pt: "Ótimo, obrigado" }] },
  ] },
];

export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id);

/** A turn is understood when the speech matches any suggested reply, with the shared phonetic tolerance. */
export function judgeTurn(heard: string[], turn: Turn): { kind: MatchKind; reply?: Reply } {
  for (const r of turn.replies) if (matchKind(heard, [r.en]) === "exact" || isMatch(heard, [r.en])) return { kind: "exact", reply: r };
  for (const r of turn.replies) if (matchKind(heard, [r.en]) === "close") return { kind: "close", reply: r };
  return { kind: "wrong" };
}

export const dialogXp = (turns: { helped: boolean }[]) =>
  turns.reduce((s, t) => s + (t.helped ? DIALOG_XP_HELPED : DIALOG_XP_PER_TURN), 0) + DIALOG_XP_BONUS;
