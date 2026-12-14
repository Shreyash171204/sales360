import type { Role } from "./types";

export const LEAD_STATUSES = ["New", "Working", "Qualified", "Unqualified", "Converted", "Archived"] as const;

const TENANT_LOOKUP = {
  leads: "select tenant_id from leads where id = ?",
  accounts: "select tenant_id from accounts where id = ?",
  contacts: "select tenant_id from contacts where id = ?",
  opportunities: "select tenant_id from opportunities where id = ?",
  activities: "select tenant_id from activities where id = ?",
  requirements: "select tenant_id from requirements where id = ?",
  candidates: "select tenant_id from candidates where id = ?",
  submissions: "select tenant_id from submissions where id = ?",
  placements: "select tenant_id from placements where id = ?",
  proposals: "select tenant_id from proposals where id = ?",
  contracts: "select tenant_id from contracts where id = ?",
  cases: "select tenant_id from cases where id = ?",
  campaigns: "select tenant_id from campaigns where id = ?",
} as const;

export type ScopedTable = keyof typeof TENANT_LOOKUP;

export function tenantLookupSql(table: string) {
  if (!Object.hasOwn(TENANT_LOOKUP, table)) return undefined;
  return TENANT_LOOKUP[table as ScopedTable];
}

export function normalizeLeadStatus(status?: string): { ok: true; status?: string } | { ok: false } {
  if (!status || status === "all") return { ok: true };
  if ((LEAD_STATUSES as readonly string[]).includes(status)) return { ok: true, status };
  return { ok: false };
}

export function leadOwnerFor(role: Role, requested: string, actorId: string) {
  if (role === "sales_executive") return actorId;
  return requested || actorId;
}

export function demoLoginBlocked(email: string) {
  return process.env.NODE_ENV === "production" && email.toLowerCase().endsWith("@northstar.example");
}
