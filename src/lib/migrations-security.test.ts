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

  it.each(["gifts_insert_own", "gifts_update_own"])(
    "%s prueft den Besitz von person_id und occasion_id",
    (policy) => {
      const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
      const latest = files
        .map((f) => readFileSync(join(dir, f), "utf8"))
        .filter((content) => content.includes(`create policy "${policy}" on public.gifts`))
        .pop() as string;
      const body = latest.slice(latest.lastIndexOf(`create policy "${policy}" on public.gifts`));
      const policySql = body.split(/create policy/i)[1] ?? "";
      expect(policySql).toMatch(/from public\.people p[\s\S]*p\.user_id = auth\.uid\(\)/i);
      expect(policySql).toMatch(/from public\.occasions o[\s\S]*o\.user_id = auth\.uid\(\)/i);
      expect(policySql).toMatch(/p\.id\s*=\s*person_id/i);
      expect(policySql).toMatch(/o\.id\s*=\s*occasion_id/i);
      expect(policySql).toMatch(/occasion_id is null\s+or/i);
      if (policy === "gifts_update_own") {
        expect(policySql).toMatch(/with check/i);
      }
    },
  );
});
