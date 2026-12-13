// Supabase Auth IDs sind UUIDs. Keine beliebigen Storage-Pfadpraefixe erlauben.
export function normalizeAccountId(value: unknown): string | null {
  return typeof value === "string" && value.length === 36 &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase()
    : null;
}
