// Fehlertexte von Supabase (Auth, Postgres, Storage) sind englisch und
// technisch. Nutzer:innen bekommen stattdessen einen deutschen Text (#278):
// bekannte Meldungen werden übersetzt, alles andere fällt auf einen
// Rückfalltext zurück. Der Rohtext gelangt nie in die Oberfläche.
export const DEFAULT_ERROR_MESSAGE = "Das hat nicht geklappt. Bitte versuche es erneut.";

const KNOWN_MESSAGES: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /rate limit|too many requests|for security purposes/i,
    "Zu viele Anfragen. Bitte warte einige Minuten und versuche es dann erneut.",
  ],
  [
    /already (been )?registered|already exists/i,
    "Mit dieser E-Mail-Adresse gibt es schon ein Konto. Melde dich an oder setze dein Passwort zurück.",
  ],
  [
    /different from the old password|same as the old/i,
    "Das neue Passwort muss sich vom alten unterscheiden.",
  ],
  [
    /password should be at least|weak password|password.*(too short|characters)/i,
    "Das Passwort ist zu kurz oder zu schwach.",
  ],
  [/invalid.*email|unable to validate email/i, "Die E-Mail-Adresse ist ungültig."],
  [
    /session.*(missing|expired)|jwt expired|not authenticated/i,
    "Deine Sitzung ist abgelaufen. Bitte melde dich neu an.",
  ],
  [
    /fetch failed|network|timed? ?out/i,
    "Verbindungsproblem. Bitte versuche es gleich noch einmal.",
  ],
];

export function userErrorMessage(
  message: string | null | undefined,
  fallback: string = DEFAULT_ERROR_MESSAGE,
): string {
  if (!message) return fallback;
  for (const [pattern, german] of KNOWN_MESSAGES) {
    if (pattern.test(message)) return german;
  }
  return fallback;
}
