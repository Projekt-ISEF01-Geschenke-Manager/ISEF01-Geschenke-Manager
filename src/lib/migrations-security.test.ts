import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Schutz vor Rückfall: Die Rate-Limit-Funktionen sind SECURITY DEFINER und
// dürfen nur der Service-Role-Client aufrufen (nicht anon/authenticated).
const dir = join(process.cwd(), "supabase", "migrations");
const sql = readdirSync(dir)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(join(dir, file), "utf8"))
  .join("\n");

describe("Rechte auf SECURITY-DEFINER-Funktionen", () => {
  it.each([
    "check_and_record_rate_limit",
    "release_rate_limit_attempt",
    "handle_new_user",
  ])("%s ist für anon und authenticated gesperrt", (fn) => {
    const pattern = new RegExp(
      `revoke\\s+execute\\s+on\\s+function\\s+public\\.${fn}\\([^)]*\\)\\s+from\\s+[^;]*anon[^;]*authenticated|revoke\\s+execute\\s+on\\s+function\\s+public\\.${fn}\\([^)]*\\)\\s+from\\s+[^;]*public`,
      "i",
    );
    expect(sql).toMatch(pattern);
  });

  it("set_updated_at hat einen festen search_path", () => {
    expect(sql).toMatch(/alter\s+function\s+public\.set_updated_at\(\)\s+set\s+search_path/i);
  });
});
