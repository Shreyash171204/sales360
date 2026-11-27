
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";
import { SCHEMA } from "./schema";
import { seedIfEmpty } from "./seed";

type SqlValue = string | number | null | bigint;

const globalForDb = globalThis as unknown as { sales360?: DatabaseSync; sales360LeadColumns?: boolean };

function openDatabase() {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "sales360.db"));
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA journal_mode = WAL");
  db.exec(SCHEMA);
  return db;
}

function ensureLeadColumns(db: DatabaseSync) {
  const campaignColumns = new Set(
    (db.prepare("pragma table_info(campaign_members)").all() as { name: string }[]).map(
      (column) => column.name,
    ),
  );

  if (!campaignColumns.has("stage")) {
    db.exec("alter table campaign_members add column stage text not null default 'New'");
  }
  const contractColumns = new Set(
    (db.prepare("pragma table_info(contracts)").all() as { name: string }[]).map(
      (column) => column.name,
    ),
  );

  if (!contractColumns.has("renewal_status")) {
    db.exec("alter table contracts add column renewal_status text not null default 'Not Started'");
  }
  if (!contractColumns.has("poc")) {
  db.exec("alter table contracts add column poc text");
  }
  const columns = new Set(
    (db.prepare("pragma table_info(leads)").all() as { name: string }[]).map((column) => column.name),
  );
  for (const name of ["first_name", "last_name", "linkedin_url", "city", "state", "country"]) {
    if (!columns.has(name)) db.exec(`alter table leads add column ${name} text`);
  }
  const rows = db.prepare("select id, name, first_name, last_name from leads").all() as {
    id: string;
    name: string | null;
    first_name: string | null;
    last_name: string | null;
  }[];
  const fill = db.prepare("update leads set first_name = ?, last_name = ? where id = ?");
  for (const row of rows) {
    if (row.first_name || row.last_name || !row.name) continue;
    const parts = row.name.trim().split(/\s+/);
    fill.run(parts[0] ?? "", parts.slice(1).join(" "), row.id);
  }
}

export function getDb() {
  if (!globalForDb.sales360) {
    globalForDb.sales360 = openDatabase();
    seedIfEmpty(globalForDb.sales360);
  }
  if (!globalForDb.sales360LeadColumns) {
    ensureLeadColumns(globalForDb.sales360);
    globalForDb.sales360LeadColumns = true;
  }
  return globalForDb.sales360;
}

export function mapRow<T>(row: Record<string, unknown> | undefined | null): T | undefined {
  if (!row) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    const camel = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    out[camel] = typeof value === "bigint" ? Number(value) : value;
  }
  return out as T;
}

export function all<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): T[] {
  const rows = getDb().prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map((row) => mapRow<T>(row)!);
}

export function one<T>(sql: string, ...params: SqlValue[]): T | undefined {
  const row = getDb().prepare(sql).get(...params) as Record<string, unknown> | undefined;
  return mapRow<T>(row);
}

export function run(sql: string, ...params: SqlValue[]) {
  return getDb().prepare(sql).run(...params);
}

export function transaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
    db.exec(`
    create table if not exists renewal_reminders (
      id text primary key,
      tenant_id text not null,
      contract_id text not null,
      reminder_date text not null,
      sent_at text not null,
      unique (contract_id, reminder_date)
    )
  `);
}