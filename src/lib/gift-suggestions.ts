// Regelbasierte Ideenvorschlaege (#85): keine KI, sondern ein fester
// Katalog je Interessen-Stichwort. Vorgeschlagen wird nur, was die Person
// noch nicht als Idee oder frueheres Geschenk hat.

export type GiftSuggestion = {
  title: string;
  reason: string;
};

export const MAX_GIFT_SUGGESTIONS = 6;

// Stichwort (klein, ohne Umlaut-Sonderfall) -> Ideen. Ein Interesse passt,
// wenn es das Stichwort enthaelt ("Kochen & Backen" trifft "kochen").
const CATALOG: { keywords: string[]; ideas: string[] }[] = [
  { keywords: ["lesen", "buch", "buecher", "bücher"], ideas: ["Buchgutschein", "E-Book-Reader", "Lesezeichen mit Gravur"] },
  { keywords: ["koch", "back", "küche", "kueche"], ideas: ["Gewürzset", "Kochkurs", "Hochwertiges Kochmesser"] },
  { keywords: ["kaffee", "espresso"], ideas: ["Kaffeebohnen-Probierset", "Handmühle für Kaffee", "Isolierter Kaffeebecher"] },
  { keywords: ["tee"], ideas: ["Teesortiment", "Teekanne mit Sieb"] },
  { keywords: ["wein", "drink", "cocktail", "bar"], ideas: ["Weinprobe", "Cocktail-Set", "Dekanter"] },
  { keywords: ["sport", "fitness", "lauf", "joggen", "yoga"], ideas: ["Trinkflasche aus Edelstahl", "Yogamatte", "Sporthandtuch"] },
  { keywords: ["wander", "outdoor", "camping"], ideas: ["Thermosflasche", "Stirnlampe", "Wanderkarte der Region"] },
  { keywords: ["rad", "fahrrad"], ideas: ["Fahrradlicht-Set", "Trinkflaschenhalter", "Fahrradtasche"] },
  { keywords: ["musik", "gitarre", "klavier", "singen"], ideas: ["Konzertkarten", "Kopfhörer", "Schallplatte der Lieblingsband"] },
  { keywords: ["garten", "pflanze", "blume"], ideas: ["Pflanzset für Kräuter", "Gartenhandschuhe", "Gutschein fürs Gartencenter"] },
  { keywords: ["reise", "urlaub", "verreisen"], ideas: ["Reiseführer", "Packwürfel-Set", "Gutschein für ein Wochenende"] },
  { keywords: ["film", "kino", "serie"], ideas: ["Kinogutschein", "Streaming-Gutschein", "Popcorn-Set"] },
  { keywords: ["spiel", "gaming", "brettspiel", "zocken"], ideas: ["Brettspiel", "Spiele-Gutschein", "Gaming-Mauspad"] },
  { keywords: ["foto"], ideas: ["Fotobuch", "Bilderrahmen", "Fotokurs"] },
  { keywords: ["mal", "zeichn", "basteln", "kreativ", "handarbeit", "strick"], ideas: ["Malset", "Skizzenbuch", "Bastelbox"] },
  { keywords: ["katze", "hund", "tier"], ideas: ["Spielzeug fürs Haustier", "Leckerli-Box", "Personalisierter Napf"] },
  { keywords: ["technik", "gadget", "computer", "programmier"], ideas: ["Powerbank", "Kabelorganizer", "Bluetooth-Lautsprecher"] },
  { keywords: ["schokolade", "süß", "suess", "naschen"], ideas: ["Pralinenauswahl", "Schokoladen-Probierbox"] },
];

// Wenn kein Interesse passt oder noch keins eingetragen ist.
const GENERAL_IDEAS = [
  "Gutschein für einen gemeinsamen Restaurantbesuch",
  "Duftkerze",
  "Gemeinsames Erlebnis (z. B. Ausflug)",
  "Personalisierte Tasse",
  "Pflegeset (Hand- und Körpercreme)",
  "Handgeschriebener Brief mit kleinem Präsent",
];

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

export function suggestGifts({
  interests,
  existingTitles,
}: {
  interests: string[];
  // Titel aller Ideen und frueheren Geschenke der Person.
  existingTitles: string[];
}): GiftSuggestion[] {
  const taken = new Set(existingTitles.map(normalize));
  const seen = new Set<string>();
  const result: GiftSuggestion[] = [];

  function add(title: string, reason: string) {
    const key = normalize(title);
    if (taken.has(key) || seen.has(key)) return;
    seen.add(key);
    result.push({ title, reason });
  }

  // Runde fuer Runde ueber alle passenden Interessen, damit eine einzelne
  // Vorliebe nicht alle Plaetze belegt.
  const matches = interests
    .map((interest) => {
      const text = normalize(interest);
      const entry = CATALOG.find((e) => e.keywords.some((k) => text.includes(k)));
      return entry ? { interest: interest.trim(), ideas: entry.ideas } : null;
    })
    .filter((match): match is { interest: string; ideas: string[] } => match !== null);

  const rounds = Math.max(0, ...matches.map((m) => m.ideas.length));
  for (let round = 0; round < rounds; round++) {
    for (const match of matches) {
      const idea = match.ideas[round];
      if (idea) add(idea, `Passt zu „${match.interest}“`);
    }
  }

  if (result.length < MAX_GIFT_SUGGESTIONS) {
    const reason =
      matches.length === 0 && interests.length === 0
        ? "Allgemeine Idee – trage Interessen ein für passendere Vorschläge"
        : "Allgemeine Idee";
    for (const idea of GENERAL_IDEAS) add(idea, reason);
  }

  return result.slice(0, MAX_GIFT_SUGGESTIONS);
}
