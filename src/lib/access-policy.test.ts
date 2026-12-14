import assert from "node:assert/strict";
import test from "node:test";
import { LEAD_STATUSES, demoLoginBlocked, leadOwnerFor, normalizeLeadStatus, tenantLookupSql } from "./access-policy.ts";
import { canAccess, canGrantRole, canManageTenant, canWrite, roleLabel } from "./permissions.ts";

test("lead status allows the statuses used by the screen and rejects anything else", () => {
  assert.deepEqual(normalizeLeadStatus(undefined), { ok: true });
  assert.deepEqual(normalizeLeadStatus("all"), { ok: true });
  for (const status of LEAD_STATUSES) assert.deepEqual(normalizeLeadStatus(status), { ok: true, status });
  assert.deepEqual(normalizeLeadStatus("Dropped"), { ok: false });
  assert.deepEqual(normalizeLeadStatus("New' or 1=1"), { ok: false });
});

test("a sales executive cannot assign a lead to someone else", () => {
  assert.equal(leadOwnerFor("sales_executive", "usr_other", "usr_sales"), "usr_sales");
  assert.equal(leadOwnerFor("manager", "usr_other", "usr_manager"), "usr_other");
  assert.equal(leadOwnerFor("super_admin", "", "usr_owner"), "usr_owner");
  assert.equal(leadOwnerFor("admin", "usr_other", "usr_admin"), "usr_other");
  assert.equal(leadOwnerFor("viewer", "usr_other", "usr_viewer"), "usr_other");
});

test("cross-tenant checks use a fixed query for each table", () => {
  const leads = tenantLookupSql("leads");
  assert.equal(leads, "select tenant_id from leads where id = ?");
  assert.equal(tenantLookupSql("accounts")?.includes("from accounts where id = ?"), true);
  assert.equal(tenantLookupSql("leads; drop table users"), undefined);
  assert.equal(tenantLookupSql("users"), undefined);
});

test("six roles enforce the intended lead and admin access", () => {
  assert.equal(canAccess("super_admin", "admin"), true);
  assert.equal(canAccess("admin", "admin"), true);
  assert.equal(canAccess("manager", "leads"), true);
  assert.equal(canAccess("sales_executive", "leads"), true);
  assert.equal(canAccess("support", "cases"), true);
  assert.equal(canAccess("support", "leads"), false);
  assert.equal(canAccess("viewer", "leads"), true);
  assert.equal(canWrite("viewer", "leads"), false);
  assert.equal(canWrite("sales_executive", "leads"), true);
  assert.equal(canWrite("support", "cases"), true);
  assert.equal(canWrite("manager", "leads"), true);
  assert.equal(canManageTenant("super_admin"), true);
  assert.equal(canManageTenant("admin"), true);
  assert.equal(canManageTenant("manager"), false);
  assert.equal(canGrantRole("admin", "super_admin"), false);
  assert.equal(canGrantRole("super_admin", "admin"), true);
  assert.equal(roleLabel("sales_executive"), "Sales Executive");
});

test("seeded Northstar demo accounts cannot sign in when NODE_ENV is production", () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  assert.equal(demoLoginBlocked("leah.okonkwo@northstar.example"), true);
  assert.equal(demoLoginBlocked("info@sassinnovations.com"), false);
  process.env.NODE_ENV = "development";
  assert.equal(demoLoginBlocked("leah.okonkwo@northstar.example"), false);
  process.env.NODE_ENV = previous;
});
