import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { canAccess, canWrite } from "@/lib/permissions";
import type { ActionState, SessionUser } from "@/lib/types";

const SECRET = new Set(["passwordHash", "password_hash", "mfaCode", "mfa_code"]);

export function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET.has(key)) continue;
    out[key] = scrub(item);
  }
  return out;
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(scrub(body), { status });
}

export async function actor(): Promise<SessionUser | NextResponse> {
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in required." }, 401);
  return user;
}

export function isUser(value: SessionUser | NextResponse): value is SessionUser {
  return !(value instanceof NextResponse);
}

export function guard(user: SessionUser, module: string, write = false) {
  const allowed = write ? canWrite(user.role, module) : canAccess(user.role, module);
  if (allowed) return null;
  return json({ error: "You do not have access to that area." }, 403);
}

export function redirectLocation(error: unknown) {
  if (!error || typeof error !== "object" || !("digest" in error)) return null;
  const digest = String((error as { digest: unknown }).digest);
  if (!digest.startsWith("NEXT_REDIRECT")) return null;
  return digest.split(";")[2] || "/";
}

function formValue(key: string, value: unknown) {
  if (typeof value === "boolean") {
    if (key === "remember") return value ? "on" : "";
    if (key === "active") return value ? "1" : "0";
    return value ? "yes" : "";
  }
  return String(value);
}

export function toForm(fields: Record<string, unknown>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    form.set(key, formValue(key, value));
  }
  return form;
}

type AnyAction = (...args: never[]) => Promise<unknown>;

export async function invoke(mode: "state" | "form" | "none", action: AnyAction, fields?: Record<string, unknown> | FormData) {
  const form = fields instanceof FormData ? fields : fields ? toForm(fields) : null;
  if (mode !== "none" && !form) return json({ error: "Request body is required." }, 400);
  try {
    const result =
      mode === "none"
        ? await (action as () => Promise<unknown>)()
        : mode === "form"
          ? await (action as (formData: FormData) => Promise<unknown>)(form!)
          : await (action as (prev: ActionState, formData: FormData) => Promise<unknown>)(null, form!);
    if (result && typeof result === "object" && ("error" in result || "fieldErrors" in result || "warning" in result)) {
      const state = result as Exclude<ActionState, null>;
      const status = state.warning && !state.error && !state.fieldErrors ? 409 : 400;
      return json(state, status);
    }
    return json({ ok: true, result: result ?? null });
  } catch (error) {
    const location = redirectLocation(error);
    if (!location) throw error;
    if (location.startsWith("/login")) return json({ error: "Sign in required." }, 401);
    const created = /created/i.test(location);
    return json({ ok: true, location }, created ? 201 : 200);
  }
}
