import assert from "node:assert/strict";
import test from "node:test";
import { sectionsMatching } from "./section-search.ts";

const items = [
  { group: "Main", href: "/leads", label: "Leads" },
  { group: "Main", href: "/requirements", label: "IT Staffing" },
  { group: "More", href: "/audit", label: "Audit logs" },
];

test("search finds sections by name, including Lead and IT", () => {
  assert.deepEqual(sectionsMatching(items, "Lead").map((item) => item.title), ["Leads"]);
  assert.deepEqual(sectionsMatching(items, "IT").map((item) => item.title), ["IT Staffing"]);
  assert.equal(sectionsMatching(items, "it").some((item) => item.title === "Audit logs"), false);
  assert.equal(sectionsMatching(items.filter((item) => item.href !== "/leads"), "Lead").length, 0);
  assert.equal(sectionsMatching(items, "a").length, 0);
});
