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

describe("Upload-Sperre bei Kontoloeschung", () => {
  const guardSql = readFileSync(join(dir, "20261213130000_account_deletion_storage_guard.sql"), "utf8");

  it("der Marker ist nur fuer den Service-Client schreibbar und loescht per Cascade", () => {
    expect(guardSql).toMatch(/user_id uuid primary key references auth\.users\(id\) on delete cascade/i);
    expect(guardSql).toMatch(/alter table public\.account_deletion_pending enable row level security/i);
    expect(guardSql).toMatch(/revoke all on table public\.account_deletion_pending from public, anon, authenticated/i);
    expect(guardSql).not.toMatch(/create policy[^;]*on public\.account_deletion_pending/i);
  });

  it("prueft den aktuellen Auth-Bestand und den Marker statt JWT-Metadaten", () => {
    expect(guardSql).toMatch(/security definer\s+set search_path = ''/i);
    expect(guardSql).toMatch(/from auth\.users u\s+where u\.id = auth\.uid\(\)/i);
    expect(guardSql).toMatch(/not exists\s*\([\s\S]*from public\.account_deletion_pending d\s+where d\.user_id = u\.id/i);
    expect(guardSql).toMatch(/revoke execute on function public\.gift_image_upload_allowed\(\) from public, anon, authenticated/i);
    expect(guardSql).toMatch(/grant execute on function public\.gift_image_upload_allowed\(\) to authenticated/i);
  });

  it.each(["gift_images_insert_own", "gift_images_update_own"])("sperrt neue Uploads in %s, ohne den Pfadschutz zu verlieren", (policy) => {
    const body = guardSql.split(`alter policy "${policy}"`)[1]?.split(";")[0] ?? "";
    expect(body).toMatch(/bucket_id = 'gift-images'/i);
    expect(body).toMatch(/auth\.uid\(\)::text = \(storage\.foldername\(name\)\)\[1\]/i);
    expect(body).toMatch(/with check[\s\S]*gift_image_upload_allowed\(\)/i);
    if (policy === "gift_images_update_own") {
      expect(body).toMatch(/using[\s\S]*gift_image_upload_allowed\(\)[\s\S]*with check/i);
    }
  });
});
