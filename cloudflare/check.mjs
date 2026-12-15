import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const mf = new Miniflare(convertV4MiniflareOptions({
  workers: [{
    name: "orders",
    modules: true,
    script: "export default { fetch() { return new Response(null, { status: 404 }) } }",
    d1Databases: ["DB"],
  }],
}));
try {
  const db = await mf.getD1Database("DB");
  await db.batch(schema.split(";").filter(s => s.trim()).map(s => db.prepare(s)));
  const tables = await db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").raw();
  const names = new Set(tables.flat());
  for (const name of ["User", "Product", "Order", "OrderItem", "OrderEvent", "BankTransaction", "EmailOtp"]) {
    assert.ok(names.has(name), name);
  }
  const insert = db.prepare('INSERT INTO "User"(id,email,name,passwordHash) VALUES (?,?,?,?)');
  const row = id => insert.bind(id, "qa@example.invalid", "Nguyễn", crypto.randomUUID());
  await assert.rejects(db.batch([row("a"), row("b")]), /UNIQUE constraint failed/i);
  assert.equal(await db.prepare('SELECT id FROM "User"').first(), null);
  await row("a").run();
  const user = await db.prepare('SELECT name,role FROM "User"').first();
  assert.equal(user.role, "USER");
  assert.equal(user.name, "Nguyễn");
  assert.equal(await db.prepare("PRAGMA foreign_key_check").first(), null);
  console.log("7 tables, email uniqueness, batch rollback, default role, Unicode, FK check OK");
} finally {
  await mf.dispose();
}
