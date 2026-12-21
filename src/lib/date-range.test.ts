import assert from "node:assert/strict";
import test from "node:test";
import { resolveRange } from "./date-range.ts";

const now = new Date("2026-06-15T12:00:00.000Z");

test("date presets include rolling windows, calendar periods, and all time", () => {
  assert.equal(resolveRange(undefined, now, "UTC").label, "Last 30 days");
  assert.equal(resolveRange("7d", now, "UTC").from, "2026-06-08T12:00:00.000Z");
  assert.equal(resolveRange("today", now, "UTC").from, "2026-06-15T00:00:00.000Z");
  assert.equal(resolveRange("today", now, "UTC").to, "2026-06-16T00:00:00.000Z");
  assert.equal(resolveRange("month", now, "UTC").from, "2026-06-01T00:00:00.000Z");
  assert.equal(resolveRange("quarter", now, "UTC").from, "2026-04-01T00:00:00.000Z");
  assert.equal(resolveRange("quarter", now, "UTC").to, "2026-07-01T00:00:00.000Z");
  assert.equal(resolveRange("year", now, "UTC").from, "2026-01-01T00:00:00.000Z");
  assert.equal(resolveRange("all", now, "UTC").from, undefined);
});

test("custom dates are inclusive and reversed dates fall back to the last 30 days", () => {
  const custom = resolveRange("custom:2026-01-02:2026-01-05", now, "UTC");
  assert.equal(custom.id, "custom");
  assert.equal(custom.from, "2026-01-02T00:00:00.000Z");
  assert.equal(custom.to, "2026-01-06T00:00:00.000Z");
  assert.equal(resolveRange("custom:2026-02-01:2026-01-01", now, "UTC").id, "30d");
  assert.equal(resolveRange("custom:nope:2026-01-01", now, "UTC").id, "30d");
});
