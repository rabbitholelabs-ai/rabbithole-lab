// The lab access list (/sign-in): anyone may add an email, nobody on the website can read the list, and the answer
// never says whether an address was already on it.
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";

const SQL = readFileSync(new URL("../../supabase/migrations/20261222000000_access_requests.sql", import.meta.url), "utf8");
const open: PGlite[] = [];
after(async () => { for (const pg of open) await pg.close(); });

async function freshList() {
  const pg = new PGlite();
  open.push(pg);
  await pg.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;");
  // Supabase gives the website's roles every right on a new public table, so the migration has to take them away.
  await pg.exec("alter default privileges in schema public grant all on tables to anon, authenticated, service_role;");
  await pg.exec("alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;");
  await pg.exec(SQL);
  const as = async <T,>(role: string, q: string, params: unknown[] = []) => {
    await pg.exec(`set role ${role}`);
    try { return (await pg.query<T>(q, params)).rows; } finally { await pg.exec("reset role"); }
  };
  const ask = (email: string | null, role = "anon") => as<{ r: unknown }>(role, "select public.request_lab_access(p_email => $1) as r", [email]);
  const list = async () => (await as<{ email: string }>("service_role", "select email from public.access_requests order by email")).map((r) => r.email);
  return { pg, as, ask, list };
}

test("a visitor's email is saved, with or without a guest account", async () => {
  const db = await freshList();
  await db.ask("ada@example.org");
  await db.ask("grace@example.org", "authenticated");
  assert.deepEqual(await db.list(), ["ada@example.org", "grace@example.org"]);
});

test("an email is trimmed and lower-cased before it is saved", async () => {
  const db = await freshList();
  await db.ask("  Ada@Example.ORG ");
  assert.deepEqual(await db.list(), ["ada@example.org"]);
});

test("asking twice keeps one entry and gives the same answer as the first time", async () => {
  const db = await freshList();
  const first = await db.ask("ada@example.org");
  const [before] = await db.as<{ requested_at: Date }>("service_role", "select requested_at from public.access_requests");
  assert.deepEqual(await db.ask("ADA@example.org"), first);
  const rows = await db.as<{ requested_at: Date }>("service_role", "select requested_at from public.access_requests");
  assert.deepEqual(rows, [before], "one entry, still dated from the first time");
});

test("what is not an email address is refused with its own error code", async () => {
  const db = await freshList();
  for (const bad of [null, "", "ada", "ada@example", "ada@@example.org", "ada lovelace@example.org", `${"a".repeat(250)}@example.org`]) {
    await assert.rejects(db.ask(bad), (e: { code?: string }) => e.code === "22023", `accepted ${bad}`);
  }
  assert.deepEqual(await db.list(), []);
});

test("the website's roles cannot read, change or write the list directly", async () => {
  const db = await freshList();
  await db.ask("ada@example.org");
  for (const role of ["anon", "authenticated"]) {
    for (const q of ["select * from public.access_requests", "insert into public.access_requests (email) values ('x@example.org')",
      "update public.access_requests set email = 'x@example.org'", "delete from public.access_requests", "truncate public.access_requests"]) {
      await assert.rejects(db.as(role, q), /permission denied/, `${role}: ${q}`);
    }
  }
});

test("a flood stops at 1,000 new entries a day, and the list opens again the next day", async () => {
  const db = await freshList();
  await db.pg.exec("insert into public.access_requests (email) select 'p' || n || '@example.org' from generate_series(1, 1000) n");
  await assert.rejects(db.ask("ada@example.org"), /ACCESS_LIST_BUSY/);
  await assert.rejects(db.ask("p1@example.org"), /ACCESS_LIST_BUSY/, "the limit must not tell a listed address from a new one");
  await db.pg.exec("update public.access_requests set requested_at = now() - interval '25 hours'");
  await db.ask("ada@example.org");
  assert.ok((await db.list()).includes("ada@example.org"));
});
