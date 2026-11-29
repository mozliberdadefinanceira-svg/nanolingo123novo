export type PronunciationToken = { text: string; guide: string };

/**
 * Friendly Portuguese approximations, not IPA. Rule: English aspirated H is always
 * written "h", never "r"; "r" appears only where English has a real R sound. They are a reading aid; the
 * American English audio remains the model learners should copy.
 */
const GUIDES: Record<string, string> = {
  a: "â", about: "â-báut", after: "áf-târ", afternoon: "af-târ-nún", again: "â-guén",
  all: "ól", already: "ól-ré-di", am: "ém", ambulance: "ém-biâ-lâns", an: "én", and: "énd",
  are: "ar", airport: "ér-pôrt", arrived: "â-ráivd", at: "ét", away: "â-uêi",
  back: "bék", bathroom: "béf-rum", be: "bi", because: "bi-kóz", bed: "béd", been: "bin",
  before: "bi-fór", better: "bé-râr", bill: "bil", bus: "bâs", but: "bât", by: "bái",
  call: "kól", can: "kén", card: "kárd", check: "tchék", children: "tchíl-drân", cold: "kóuld",
  come: "kâm", could: "kud", day: "dêi", delicious: "di-lí-châs", did: "did", do: "du",
  doctor: "dók-târ", does: "dâz", "don't": "dóunt", door: "dor", down: "dáun",
  early: "âr-li", eat: "ít", eight: "êit", english: "ín-glich", evening: "ív-ning", ever: "é-vâr",
  excuse: "eks-kiúz", expensive: "eks-pén-siv", family: "fé-mâ-li", far: "far", feel: "fíl",
  finish: "fí-nich", first: "fârst", five: "fáiv", flight: "fláit", for: "fôr", four: "fôr",
  friday: "frái-dêi", friend: "frénd", from: "frâm", fun: "fân",
  go: "gôu", going: "gôu-in", good: "gúd", goodbye: "gud-bái", goodnight: "gud-náit", guess: "gués",
  had: "héd", have: "hév", he: "hi", headache: "hé-dêik", hello: "Hélou", help: "hélp", her: "hâr",
  here: "hír", hi: "Hái", home: "hóum", hospital: "hós-pi-tâl", hot: "hót", house: "háus", how: "háu",
  hungry: "hân-gri", hurts: "hârts", i: "ai", in: "in", interview: "ín-târ-viu", is: "iz", it: "it",
  "it's": "its", just: "djâst", key: "ki", kitchen: "kí-tchên",
  late: "lêit", later: "lêi-târ", learning: "lâr-ning", leave: "lív", left: "léft", like: "láik",
  live: "liv", long: "lóng", looking: "lú-king", lost: "lóst", lot: "lót",
  make: "mêik", many: "mé-ni", market: "már-ket", married: "mé-rid", maybe: "mêi-bi", me: "mi",
  meeting: "mí-ting", meet: "mít", menu: "mé-niu", monday: "mân-dêi", morning: "mór-ning", much: "mâtch",
  my: "mái", name: "nêim", near: "nír", need: "níd", never: "né-vâr", next: "nékst",
  nice: "Náis", night: "náit", nine: "náin", no: "nôu", not: "nót", now: "náu",
  "o'clock": "â-klók", of: "âv", off: "óf", office: "ó-fis", on: "ón", once: "uâns", one: "uân",
  only: "óun-li", or: "ôr", our: "áur", out: "áut", outside: "aut-sáid",
  parents: "pé-rânts", party: "pár-ti", pay: "pêi", people: "pí-pâl", phone: "fóun", photos: "fóu-tôus",
  planning: "plé-ning", please: "plíz", problem: "pró-blâm", proud: "práud",
  raining: "rêi-ning", receipt: "ri-sít", recipe: "ré-sâ-pi", reservation: "re-zâr-vêi-chân", rice: "ráis",
  right: "ráit", room: "rum",
  saw: "só", see: "si", seven: "sé-vân", she: "chi", shower: "cháur", sick: "sik", single: "sin-gâl",
  sister: "sís-târ", six: "siks", sleep: "slip", some: "sâm", sorry: "só-ri", speak: "spík",
  stop: "stóp", straight: "strêit", street: "strít", student: "stiú-dânt", sugar: "chú-gâr", sunny: "sâ-ni",
  surprised: "sâr-práizd",
  take: "têik", tastes: "têists", taxi: "ték-si", ten: "ten", thank: "ténk", thanks: "ténks", that: "dét",
  the: "dâ", their: "dér", them: "dém", then: "dén", there: "dér", this: "dis", three: "trí",
  ticket: "tí-ket", time: "táim", tired: "táird", to: "tu", today: "tu-dêi", tomorrow: "tu-mó-rôu",
  tonight: "tu-náit", too: "tu", train: "trêin", travel: "tré-vâl", tried: "tráid", turn: "târn", two: "tu",
  understand: "ân-dâr-sténd", up: "âp", us: "âs", very: "vé-ri", visited: "ví-zi-tid",
  wake: "uêik", was: "uâz", water: "uó-târ", way: "uêi", we: "ui", weather: "ué-dâr", week: "uik",
  welcome: "uél-kâm", well: "uél", went: "uént", what: "uót", when: "uén", where: "uér",
  will: "uil", with: "uith", without: "ui-dáut", work: "uârk", worried: "uâ-rid", would: "uud",
  yes: "iés", yesterday: "iés-târ-dêi", yet: "iét", you: "iu", "you're": "iur", your: "iór",
};

const normalizeWord = (word: string) => word.toLowerCase().replace(/[“”‘’]/g, "'").replace(/^[^a-z']+|[^a-z']+$/g, "");

function approximate(word: string) {
  let s = normalizeWord(word).replace(/'/g, "");
  if (!s) return "…";
  s = s
    .replace(/th/g, "t").replace(/sh/g, "ch").replace(/ph/g, "f").replace(/ck/g, "k")
    .replace(/qu/g, "ku").replace(/tion/g, "chân").replace(/ough/g, "ó").replace(/igh/g, "ái")
    .replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/y/g, "i").replace(/w/g, "u")
    .replace(/(.)\1+/g, "$1").replace(/e$/g, "");
  const syllables = s.match(/[^aeiouáéíóúâêîôû]*[aeiouáéíóúâêîôû]+(?:[^aeiouáéíóúâêîôû]+(?![aeiouáéíóúâêîôû]))?/g);
  const result = syllables?.join("-") || s;
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export function pronunciationTokens(text: string): PronunciationToken[] {
  return text.trim().split(/\s+/).filter(Boolean).map((text) => {
    const key = normalizeWord(text);
    return { text, guide: GUIDES[key] ?? approximate(key) };
  });
}

export const pronunciationGuide = (text: string) => pronunciationTokens(text).map((token) => token.guide).join(" · ");
