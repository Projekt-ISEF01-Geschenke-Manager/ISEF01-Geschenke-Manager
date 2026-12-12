// Regelbasierte Ideenvorschlaege (#85): keine KI (siehe #255), sondern ein
// fester Katalog nach Themenfeldern. Drei Signale der Person werden gegen die
// Stichwoerter der Felder gehalten: Interessen, fruehere Geschenke und
// vorhandene Ideen. Vorgeschlagen wird nur, was es noch nicht gibt.

export type SuggestionSource = "interest" | "past" | "idea" | "general";

export type GiftSuggestion = {
  title: string;
  reason: string;
  source: SuggestionSource;
};

export type PastGiftSignal = {
  title: string;
  description: string | null;
};

export const MAX_GIFT_SUGGESTIONS = 5; // Top 5 laut #27

const WEIGHT_INTEREST = 3;
const WEIGHT_PAST_GIFT = 2;
const WEIGHT_IDEA = 1;

type Field = { keywords: string[]; ideas: string[] };

// Stichwoerter stehen normalisiert (klein, ae/oe/ue/ss) und passen am
// Wortanfang ("fahrrad" trifft "Fahrradtasche", "rad" gibt es bewusst nicht).
// Ein fuehrendes "=" verlangt das ganze Wort ("=tee" trifft "Tee", aber nicht
// "Teelichter").
const CATALOG: Field[] = [
  { keywords: ["lesen", "lese", "=buch", "buecher", "buchhandlung", "roman"], ideas: ["Buchgutschein", "E-Book-Reader", "Lesezeichen mit Gravur"] },
  { keywords: ["koch", "backen", "kuchen", "kueche"], ideas: ["Gewürzset", "Kochkurs", "Hochwertiges Kochmesser"] },
  { keywords: ["kaffee", "espresso"], ideas: ["Kaffeebohnen-Probierset", "Handmühle für Kaffee", "Isolierter Kaffeebecher"] },
  { keywords: ["=tee", "teesorte", "teekanne", "teebeutel"], ideas: ["Teesortiment", "Teekanne mit Sieb"] },
  { keywords: ["=wein", "=weine", "weinglas", "weinprobe", "drink", "cocktail"], ideas: ["Weinprobe", "Cocktail-Set", "Dekanter"] },
  { keywords: ["sport", "fitness", "lauf", "jogg", "yoga"], ideas: ["Trinkflasche aus Edelstahl", "Yogamatte", "Sporthandtuch"] },
  { keywords: ["wander", "outdoor", "camping"], ideas: ["Thermosflasche", "Stirnlampe", "Wanderkarte der Region"] },
  { keywords: ["fahrrad", "radfahr", "radtour"], ideas: ["Fahrradlicht-Set", "Trinkflaschenhalter", "Fahrradtasche"] },
  { keywords: ["musik", "gitarre", "klavier", "singen"], ideas: ["Konzertkarten", "Kopfhörer", "Schallplatte der Lieblingsband"] },
  { keywords: ["garten", "pflanze", "blume"], ideas: ["Pflanzset für Kräuter", "Gartenhandschuhe", "Gutschein fürs Gartencenter"] },
  { keywords: ["reise", "urlaub", "verreisen"], ideas: ["Reiseführer", "Packwürfel-Set", "Gutschein für ein Wochenende"] },
  { keywords: ["film", "kino", "serie"], ideas: ["Kinogutschein", "Streaming-Gutschein", "Popcorn-Set"] },
  { keywords: ["spiel", "gaming", "brettspiel", "zocken"], ideas: ["Brettspiel", "Spiele-Gutschein", "Gaming-Mauspad"] },
  { keywords: ["foto"], ideas: ["Fotobuch", "Bilderrahmen", "Fotokurs"] },
  { keywords: ["malen", "malerei", "zeichn", "basteln", "kreativ", "handarbeit", "stricken"], ideas: ["Malset", "Skizzenbuch", "Bastelbox"] },
  { keywords: ["katze", "hund", "tier"], ideas: ["Spielzeug fürs Haustier", "Leckerli-Box", "Personalisierter Napf"] },
  { keywords: ["technik", "gadget", "computer", "programmier"], ideas: ["Powerbank", "Kabelorganizer", "Bluetooth-Lautsprecher"] },
  { keywords: ["schokolade", "suess", "naschen"], ideas: ["Pralinenauswahl", "Schokoladen-Probierbox"] },
];

// Zum Auffuellen, wenn zu wenig passt.
const GENERAL_IDEAS = [
  "Gutschein für einen gemeinsamen Restaurantbesuch",
  "Duftkerze",
  "Gemeinsames Erlebnis (z. B. Ausflug)",
  "Personalisierte Tasse",
  "Pflegeset (Hand- und Körpercreme)",
  "Handgeschriebener Brief mit kleinem Präsent",
];

function normalize(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

// Wahr, wenn ein Wort des Textes mit einem der Stichwoerter beginnt (oder bei
// "="-Stichwoertern genau damit uebereinstimmt).
function matches(text: string, keywords: string[]): boolean {
  const words = normalize(text).split(/[^a-z0-9]+/).filter(Boolean);
  return words.some((word) =>
    keywords.some((keyword) =>
      keyword.startsWith("=") ? word === keyword.slice(1) : word.startsWith(keyword),
    ),
  );
}

type Hit = { weight: number; reason: string; source: SuggestionSource };

export function suggestGifts({
  interests,
  pastGifts,
  ideas,
}: {
  interests: string[];
  pastGifts: PastGiftSignal[];
  ideas: string[];
}): GiftSuggestion[] {
  const cleanInterests = interests.map((i) => i.trim()).filter(Boolean);
  const taken = new Set(
    [...ideas, ...pastGifts.map((g) => g.title)].map(normalize),
  );

  // Je Themenfeld alle Treffer sammeln.
  const scored = CATALOG.map((field) => {
    const hits: Hit[] = [];
    for (const interest of cleanInterests) {
      if (matches(interest, field.keywords)) {
        hits.push({ weight: WEIGHT_INTEREST, reason: `Passt zu „${interest}“`, source: "interest" });
      }
    }
    for (const gift of pastGifts) {
      if (matches(`${gift.title} ${gift.description ?? ""}`, field.keywords)) {
        hits.push({ weight: WEIGHT_PAST_GIFT, reason: `Du hast „${gift.title.trim()}“ geschenkt`, source: "past" });
      }
    }
    for (const idea of ideas) {
      if (matches(idea, field.keywords)) {
        hits.push({ weight: WEIGHT_IDEA, reason: `Passt zur Idee „${idea.trim()}“`, source: "idea" });
      }
    }
    const score = hits.reduce((sum, hit) => sum + hit.weight, 0);
    // Bei Gleichstand gewinnt der erste Treffer (Reihenfolge der Sammlung).
    const strongest = hits.reduce<Hit | null>(
      (best, hit) => (best === null || hit.weight > best.weight ? hit : best),
      null,
    );
    return {
      field,
      score,
      reason: strongest?.reason ?? "",
      source: strongest?.source ?? "general",
    };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const result: GiftSuggestion[] = [];
  const seen = new Set<string>();
  function add(title: string, reason: string, source: SuggestionSource) {
    const key = normalize(title);
    if (result.length >= MAX_GIFT_SUGGESTIONS || taken.has(key) || seen.has(key)) return;
    seen.add(key);
    result.push({ title, reason, source });
  }

  // Reihum ueber die Felder, damit eines nicht alle Plaetze belegt.
  const rounds = Math.max(0, ...scored.map((entry) => entry.field.ideas.length));
  for (let round = 0; round < rounds; round++) {
    for (const entry of scored) {
      const idea = entry.field.ideas[round];
      if (idea) add(idea, entry.reason, entry.source);
    }
  }

  const noSignals =
    cleanInterests.length === 0 && pastGifts.length === 0 && ideas.length === 0;
  const generalReason = noSignals
    ? "Allgemeine Idee – trage Interessen ein für passendere Vorschläge"
    : "Allgemeine Idee";
  for (const idea of GENERAL_IDEAS) add(idea, generalReason, "general");

  return result;
}
