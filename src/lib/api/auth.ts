import { one, run } from "@/db";
import { MFA, PREAUTH, SESSION, clearAttempts, clearAuthCookie, currentSessionToken, readCookie, recordAttempt, setAuthCookie, tooManyAttempts, writeSession } from "@/lib/auth";
import { demoLoginBlocked } from "@/lib/access-policy";
import { verifyPassword } from "@/lib/password";
import { activeUsersByEmail } from "@/lib/queries";
import { audit, nowIso } from "@/lib/records";
import { json } from "./http";

type Match = Awaited<ReturnType<typeof activeUsersByEmail>>[number];

function publicUser(user: Match, role: string) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    tenantId: user.tenantId,
    tenantName: user.tenantName,
  };
}

async function roleFor(id: string) {
  const row = await one<{ role: string }>(`select role from users where id = ?`, id);
  return row?.role ?? "";
}

async function openSession(user: Match, hours: number) {
  const token = await writeSession({ userId: user.id, kind: "session", hours });
  await setAuthCookie(SESSION, token, hours);
  await audit({ tenantId: user.tenantId, actorId: user.id, action: "login", recordType: "user", recordId: user.id, summary: "Signed in." });
  return json({ token, user: publicUser(user, await roleFor(user.id)) });
}

export async function loginApi(body: Record<string, unknown>) {
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) return json({ error: "Enter your email and password." }, 400);
  if (demoLoginBlocked(email)) return json({ error: "Invalid email or password." }, 401);
  if (await tooManyAttempts(email)) return json({ error: "Too many attempts. Try again in a few minutes." }, 429);
  const matches = (await activeUsersByEmail(email)).filter((user) => user.status === "active" && verifyPassword(password, user.passwordHash));
  if (!matches.length) {
    await recordAttempt(email);
    return json({ error: "Invalid email or password." }, 401);
  }
  await clearAttempts(email);
  if (matches.length > 1) {
    const token = await writeSession({ email, kind: "preauth", hours: 0.25 });
    await setAuthCookie(PREAUTH, token, 0.25);
    return json({
      status: "workspace",
      token,
      workspaces: matches.map((user) => ({ userId: user.id, name: user.name, tenantId: user.tenantId, tenantName: user.tenantName })),
    });
  }
  const user = matches[0];
  if (user.mfaEnabled || user.mfaRequired) {
    const token = await writeSession({ userId: user.id, kind: "mfa", hours: 0.25 });
    await setAuthCookie(MFA, token, 0.25);
    return json({ status: "mfa", token });
  }
  const hours = body.remember === true || body.remember === "on" ? 24 * 14 : 12;
  return openSession(user, hours);
}

async function pendingToken(kind: "preauth" | "mfa", body: Record<string, unknown>) {
  const fromBody = String(body.token ?? "");
  const cookie = await readCookie(kind === "preauth" ? PREAUTH : MFA);
  return fromBody || cookie || "";
}

export async function workspaceApi(body: Record<string, unknown>) {
  const token = await pendingToken("preauth", body);
  const userId = String(body.userId ?? "");
  const session = token
    ? await one<{ email: string }>(`select email from sessions where token = ? and kind = 'preauth' and expires_at > ?`, token, nowIso())
    : undefined;
  if (!session?.email || !userId) return json({ error: "Choose a workspace again." }, 401);
  const user = (await activeUsersByEmail(session.email)).find((item) => item.id === userId && item.status === "active");
  if (!user) return json({ error: "That workspace is not available." }, 404);
  await run(`delete from sessions where token = ?`, token);
  await clearAuthCookie(PREAUTH);
  if (user.mfaEnabled || user.mfaRequired) {
    const next = await writeSession({ userId: user.id, kind: "mfa", hours: 0.25 });
    await setAuthCookie(MFA, next, 0.25);
    return json({ status: "mfa", token: next });
  }
  return openSession(user, 12);
}

export async function mfaApi(body: Record<string, unknown>) {
  const token = await pendingToken("mfa", body);
  const pending = token
    ? await one<{ userId: string }>(`select user_id as userId from sessions where token = ? and kind = 'mfa' and expires_at > ?`, token, nowIso())
    : undefined;
  if (!pending?.userId) return json({ error: "Sign in again." }, 401);
  const user = await one<{ id: string; tenantId: string; mfaCode: string | null }>(
    `select id, tenant_id, mfa_code from users where id = ? and status = 'active'`,
    pending.userId,
  );
  if (!user) return json({ error: "Sign in again." }, 401);
  const code = String(body.code ?? "");
  if (!/^\d{6}$/.test(code)) return json({ fieldErrors: { code: "Enter the 6-digit code." } }, 400);
  if (!user.mfaCode) {
    await run(`update users set mfa_enabled = 1, mfa_code = ? where id = ?`, code, user.id);
    await audit({ tenantId: user.tenantId, actorId: user.id, action: "mfa_enroll", recordType: "user", recordId: user.id, summary: "Enrolled a multi-factor code." });
  } else if (user.mfaCode !== code) {
    return json({ error: "That code was not accepted." }, 401);
  }
  await run(`delete from sessions where token = ?`, token);
  await clearAuthCookie(MFA);
  const account = await one<{ email: string }>(`select email from users where id = ?`, user.id);
  const match = (await activeUsersByEmail(account?.email ?? "")).find((item) => item.id === user.id);
  if (!match) return json({ error: "Sign in again." }, 401);
  return openSession(match, 12);
}

export async function logoutApi() {
  const { getSessionUser } = await import("@/lib/auth");
  const user = await getSessionUser();
  if (!user) return json({ error: "Sign in required." }, 401);
  const token = await currentSessionToken();
  if (token) await run(`delete from sessions where token = ?`, token);
  await audit({ tenantId: user.tenantId, actorId: user.id, action: "logout", recordType: "user", recordId: user.id, summary: "Signed out." });
  if ((await readCookie(SESSION)) === token) await clearAuthCookie(SESSION);
  return json({ ok: true });
}
