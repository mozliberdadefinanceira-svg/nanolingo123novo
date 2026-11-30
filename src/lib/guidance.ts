import { type Locale, type Word, LEVELS, ptOf } from "./content";
import { speechLang, type SpokenPart } from "./speech";

export type GuideStep = { text: string; selector?: string; label?: string };
export const guidanceVoiceOn = (p: { guidanceVoice?: boolean }) => p.guidanceVoice !== false;
export const guideSeen = (seen: string[] = [], key: string) => [...new Set([...seen, key])];

let classOneIds: Set<string> | undefined;
/** Class 1 uses the brief tutor script: short meaning, then the English word is always the last thing heard before the mic. */
export const isClassOneWord = (word: Word) => (classOneIds ??= new Set(LEVELS[0]?.topics.flatMap((t) => t.words.map((w) => w.id)) ?? [])).has(word.id);

export function lessonInstruction(type: string, word: Word, locale: Locale, handsFree = false): SpokenPart[] {
  const lang = speechLang("pt", locale);
  if (handsFree) {
    // Few utterances and few language switches: long mixed queues stall real speech engines.
    const en = { text: word.en, lang: "en-US" };
    if (isClassOneWord(word)) {
      if (type === "sayEn") return [en, { text: "Significa", lang }, { text: ptOf(word, locale), lang }, { text: "Repete comigo em inglês:", lang }, en];
      if (type === "sayPt") return [en, { text: "E o que significa em português?", lang }];
    }
    if (type === "sayPt") return [{ text: "Agora o significado. Em português significa:", lang }, { text: ptOf(word, locale), lang }, { text: "E o que significa esta palavra em português?", lang }];
    if (type === "inverted") return [{ text: "Como se diz em inglês:", lang }, { text: ptOf(word, locale), lang }, { text: "Responde em inglês.", lang }];
    // Words with a teacher note get real-life context instead of the mechanical "repete comigo" script.
    if (type === "sayEn" && word.note) return [en, { text: `${word.note} Em português, ${ptOf(word, locale)}. Agora diz tu:`, lang }, en];
    if (type === "sayEn") return [en, { text: "Em português significa:", lang }, { text: ptOf(word, locale), lang }, { text: "Agora repete comigo em inglês:", lang }, en];
    return [en, { text: "Agora diz o significado em português.", lang }];
  }
  if (type === "sayPt") return [{ text: "Muito bem! Em português significa:", lang }, { text: ptOf(word, locale), lang }, { text: "Agora toca no microfone e diz em português.", lang }];
  if (type === "inverted") return [{ text: "Como se diz em inglês:", lang }, { text: ptOf(word, locale), lang }, { text: "Toca no microfone e responde em inglês. Se precisares, toca em Ajuda.", lang }];
  return [
    { text: type === "sayEn" ? "Ouve em inglês:" : "Ouve com atenção a expressão em inglês.", lang },
    { text: word.en, lang: "en-US" },
    { text: type === "sayEn" ? "Agora toca no microfone e repete em inglês." : "Agora toca no microfone e diz o significado em português. Se precisares, toca em Ajuda.", lang },
  ];
}

export const GAME_GUIDES: Record<string, string> = {
  clock: "Lê o significado em português. Toca na palavra correspondente em inglês. O relógio só começa quando tocares em Começar partida.",
  sounds: "Ouve a palavra em inglês e toca na palavra que ouviste. Podes tocar no altifalante para ouvir de novo.",
  fr: "Ouve a palavra em inglês. Toca na tradução certa ou diz o significado em português no microfone. Os acertos seguidos aumentam o combo.",
  mm: "Toca numa palavra em inglês à esquerda. Depois toca na tradução em português à direita. Cada par certo dá lugar a um novo par.",
  qc: "Toca no altifalante para ouvir inglês. Olha para as opções e diz a tradução certa em português no microfone, ou escreve-a no teclado.",
  sb: "Toca nas palavras pela ordem certa para montar a frase. Toca em Verificar. Depois ouve e repete a frase em inglês no microfone.",
};

export function pageGuide(path: string): GuideStep[] {
  if (path === "/") return [
    { text: "Vamos aprender juntos. Toca no botão da tua próxima lição para começar. Se esta é a tua primeira vez, toca em Começar minha primeira lição.", selector: 'a[href^="/licao/"]' },
    { text: "A tua Classe está aqui. Para consultar a trilha completa, toca em Ver todas as Classes e temas. Antes da avaliação, podes ouvir as palavras no Resumo.", selector: '[aria-controls="classes-list"]' },
    { text: "Em baixo, escolhe Diálogos para conversar, Jogos para praticar ou Minhas Coisas para aprender os teus objetos.", selector: "nav" },
  ];
  if (path === "/boas-vindas") return [{ text: "Olá, eu sou o NanoLingo! Aqui aprendes inglês com a tua voz. Eu falo, tu repetes em voz alta, e eu ouço e corrijo. Toca uma vez em Começar e depois é só falar. Vamos?" }];
  if (path === "/revisao") return [{ text: "Esta é a revisão. Aqui praticas as palavras em que tiveste dificuldade. Toca em Começar e responde só com a voz; eu avanço sozinho." }];
  if (path === "/administracao") return [{ text: "Esta é a administração. Aqui vês os alunos, o último acesso e o progresso, e podes dar ou retirar o acesso completo." }];
  if (path === "/convidar") return [{ text: "Aqui convidas amigos. Copia o teu link ou toca em Partilhar para enviar pelo WhatsApp. Em baixo vês a lista de quem já entrou com o teu convite." }];
  // Lessons explain themselves on the Começar screen; a page guide here would cancel the lesson's own speech.
  if (path.startsWith("/licao/")) return [];
  if (path === "/missao") return [{ text: "Bem-vindo ao NanoLingo! Vou ensinar-te a pedir um café. Toca em Aceito a missão para ouvir e repetir. Se quiseres ouvir esta orientação, toca no altifalante aqui.", selector: "button", label: "Aceito a missão" }];
  if (path === "/coisas") return [
    { text: "Toca em Praticar meus objetos para aprender os nomes dos objetos que já estão aqui.", selector: "button", label: "Praticar meus objetos" },
    { text: "Para acrescentar um objeto, toca em Novo. Escreve o nome em português; a foto é opcional.", selector: "button", label: "Novo" },
  ];
  if (path === "/dialogos") return [{ text: "Escolhe uma conversa. A outra pessoa fala em inglês; depois será a tua vez. Toca num cenário para começar.", selector: 'a[href^="/dialogo/"]' }];
  if (path.startsWith("/dialogo/")) return [{ text: "Ouve a outra pessoa. Depois responde em inglês. Toca em Sugestões para ver frases com tradução, ou em Teclado para escrever.", selector: "button", label: "Sugestões" }];
  if (path === "/jogos") return [{ text: "Escolhe um jogo. Antes da partida, explico como jogar; o relógio ainda não começa.", selector: "button", label: "Desafio do Relógio" }];
  if (path === "/voz") return [{ text: "Esta é a cápsula da tua voz. Grava uma tentativa e toca em Guardar. Depois, grava a mesma frase outra vez para comparar o antes e o depois. A tua voz fica só neste aparelho.", selector: "button", label: "Gravar" }];
  if (path.startsWith("/resumo/")) return [{ text: "Este é o resumo da classe. Toca no altifalante de uma expressão para ouvir inglês; no caracol para ouvir devagar. A tradução está logo abaixo.", selector: 'button[aria-label^="Ouvir "]' }];
  if (path.startsWith("/avaliacao/")) return [{ text: "Vamos ver o que já aprendeste, sem pressa. Podes rever o resumo. Se tiveres dificuldade, terás outra tentativa e ajuda.", selector: 'a[href^="/resumo/"]' }];
  if (path.startsWith("/exame/")) return [{ text: "Antes do exame, segue a indicação desta tela. Revê o resumo ou pratica as palavras que faltam. Quando estiveres pronto, toca em Começar exame.", selector: "button", label: "Começar" }];
  if (path === "/definicoes") return [
    { text: "Escolhe o português que usas. As explicações e o significado das palavras seguem esse idioma.", selector: "button", label: "Português" },
    { text: "Podes ativar ou desativar a voz do NanoLingo e as orientações faladas. Se o microfone não funcionar, faz o teste de microfone mais abaixo.", selector: '[aria-label="Orientações faladas em português"]' },
  ];
  return [{ text: "Segue a indicação da prática. Ouve primeiro, responde no idioma pedido e continua depois da confirmação." }];
}