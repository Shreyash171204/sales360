import {
  completeActivity,
  convertLead,
  moveStage,
  saveAccount,
  saveActivity,
  saveContact,
  saveLead,
  saveOpportunity,
} from "@/lib/actions/crm";
import { askAssistant, recordDraft, saveScoreFeedback } from "@/lib/actions/assistant";
import {
  approveProposal,
  markProposalSent,
  saveCampaign,
  saveCase,
  saveContract,
  saveProposal,
  updateCampaignMemberStage,
  updateRenewalStatus,
} from "@/lib/actions/commercial";
import { inviteUser, revokeInvite } from "@/lib/actions/auth";
import { saveCandidate, saveInterview, savePlacement, saveRequirement, saveSubmission } from "@/lib/actions/staffing";
import { markAllRead, saveRule, setRuleActive, updatePicklist, updateWorkspace } from "@/lib/actions/workspace";
import {
  campaignDetail,
  dashboard,
  getAccount,
  getCandidate,
  getCase,
  getContact,
  getLead,
  getOpportunity,
  getProposal,
  getRequirement,
  getSubmission,
  listAccounts,
  listActivities,
  listAudit,
  listCampaigns,
  listCandidates,
  listCases,
  listContacts,
  listContracts,
  listLeads,
  listNotifications,
  listOpportunities,
  listPlacements,
  listProposals,
  listRequirements,
  listRules,
  listRuns,
  listSubmissions,
  pipelineBoard,
  reports,
  searchAll,
  stagesFor,
  timeline,
  upcomingRenewals,
  usersInTenant,
} from "@/lib/queries";
import { canManageTenant } from "@/lib/permissions";
import type { SessionUser } from "@/lib/types";
import { loginApi, logoutApi, mfaApi, workspaceApi } from "./auth";
import { actor, guard, invoke, isUser, json } from "./http";

type Query = { q?: string; status?: string; sort?: string; page: number; stage?: string; view?: string };
type Getter = (user: SessionUser, id: string) => unknown;

const reads: Record<string, { module: string; list: (user: SessionUser, query: Query) => unknown; get?: Getter; timeline?: string }> = {
  leads: { module: "leads", list: (user, query) => listLeads(user, query), get: getLead, timeline: "lead" },
  accounts: { module: "accounts", list: (user, query) => listAccounts(user, query), get: getAccount, timeline: "account" },
  contacts: { module: "contacts", list: (user, query) => listContacts(user, query), get: getContact, timeline: "contact" },
  opportunities: { module: "opportunities", list: (user, query) => listOpportunities(user, query), get: getOpportunity, timeline: "opportunity" },
  activities: { module: "activities", list: (user, query) => listActivities(user, { view: query.view, q: query.q }) },
  requirements: { module: "requirements", list: (user, query) => listRequirements(user, query), get: getRequirement },
  candidates: { module: "candidates", list: (user, query) => listCandidates(user, query), get: getCandidate },
  submissions: { module: "submissions", list: (user) => listSubmissions(user), get: getSubmission },
  placements: { module: "placements", list: (user) => listPlacements(user) },
  proposals: { module: "proposals", list: (user) => listProposals(user), get: getProposal },
  contracts: { module: "contracts", list: (user) => listContracts(user) },
  renewals: { module: "renewals", list: (user) => upcomingRenewals(user) },
  cases: { module: "cases", list: (user, query) => listCases(user, query), get: getCase, timeline: "case" },
  campaigns: { module: "campaigns", list: (user) => listCampaigns(user), get: (user, id) => campaignDetail(user, id) },
  notifications: { module: "notifications", list: (user) => listNotifications(user) },
};

const saves: Record<string, { module: string; action: (prev: null, form: FormData) => Promise<unknown> }> = {
  leads: { module: "leads", action: saveLead },
  accounts: { module: "accounts", action: saveAccount },
  contacts: { module: "contacts", action: saveContact },
  opportunities: { module: "opportunities", action: saveOpportunity },
  activities: { module: "activities", action: saveActivity },
  requirements: { module: "requirements", action: saveRequirement },
  candidates: { module: "candidates", action: saveCandidate },
  submissions: { module: "submissions", action: saveSubmission },
  placements: { module: "placements", action: savePlacement },
  proposals: { module: "proposals", action: saveProposal },
  contracts: { module: "contracts", action: saveContract },
  cases: { module: "cases", action: saveCase },
  campaigns: { module: "campaigns", action: saveCampaign },
};

function queryOf(search: URLSearchParams): Query {
  return {
    q: search.get("q") || undefined,
    status: search.get("status") || undefined,
    sort: search.get("sort") || undefined,
    page: Math.max(1, Number(search.get("page") || "1") || 1),
    stage: search.get("stage") || undefined,
    view: search.get("view") || undefined,
  };
}

function listed(result: unknown) {
  if (result && typeof result === "object" && "rows" in result && "error" in result && (result as { error?: unknown }).error) {
    return json({ error: String((result as { error: unknown }).error) }, 400);
  }
  if (result && typeof result === "object" && "rows" in result) {
    const page = result as { rows: unknown; total?: number; page?: number };
    return json({ data: page.rows, total: page.total ?? null, page: page.page ?? null });
  }
  return json({ data: result });
}

async function found(user: SessionUser, record: unknown, type: string | undefined, id: string, search: URLSearchParams) {
  if (!record) return json({ error: "Not found." }, 404);
  if (search.get("include") === "timeline" && type) return json({ data: record, timeline: await timeline(user, type, id) });
  return json({ data: record });
}

function catalog() {
  return json({
    auth: "Send Authorization: Bearer <token> or the signed-in session cookie.",
    login: "POST /api/v1/auth/login { email, password, remember }",
    resources: Object.keys(reads),
    writes: Object.keys(saves),
    also: [
      "GET /api/v1/dashboard",
      "GET /api/v1/pipeline",
      "GET /api/v1/reports",
      "GET /api/v1/search?q=",
      "GET /api/v1/stages",
      "GET /api/v1/audit",
      "GET /api/v1/users",
      "POST /api/v1/users",
      "GET /api/v1/workflows",
      "POST /api/v1/workflows",
      "POST /api/v1/assistant { question }",
      "POST /api/v1/notifications/read",
      "POST /api/v1/leads/:id/convert",
      "POST /api/v1/opportunities/:id/stage",
      "POST /api/v1/activities/:id/complete",
      "POST /api/v1/proposals/:id/approve",
      "POST /api/v1/proposals/:id/sent",
      "POST /api/v1/contracts/:id/renewal",
      "POST /api/v1/campaigns/:id/members",
      "POST /api/v1/interviews",
    ],
  });
}

async function readBody(request: Request): Promise<Record<string, unknown> | FormData> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) return request.formData();
  if (type.includes("application/json")) {
    const body = await request.json().catch(() => null);
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  }
  if (type.includes("application/x-www-form-urlencoded") || type.includes("form")) {
    const form = await request.formData();
    return Object.fromEntries(form.entries()) as Record<string, unknown>;
  }
  return {};
}

function fields(input: Record<string, unknown> | FormData, extra: Record<string, string> = {}) {
  if (input instanceof FormData) {
    for (const [key, value] of Object.entries(extra)) input.set(key, value);
    return input;
  }
  return { ...input, ...extra };
}

export async function dispatch(method: string, path: string[], request: Request) {
  const search = new URL(request.url).searchParams;
  const [head, id, action] = path;

  if (!head) {
    if (method === "GET") return catalog();
    return json({ error: "Method not allowed." }, 405);
  }

  if (head === "auth") {
    const body = method === "POST" ? await readBody(request) : {};
    const record = body instanceof FormData ? (Object.fromEntries(body.entries()) as Record<string, unknown>) : body;
    if (method === "POST" && id === "login") return loginApi(record);
    if (method === "POST" && id === "workspace") return workspaceApi(record);
    if (method === "POST" && id === "mfa") return mfaApi(record);
    if (method === "POST" && id === "logout") return logoutApi();
    return json({ error: "Not found." }, 404);
  }

  const user = await actor();
  if (!isUser(user)) return user;

  if (method === "GET" && head === "me") return json({ data: user });
  if (method === "GET" && head === "dashboard") {
    const denied = guard(user, "dashboard");
    return denied ?? json({ data: await dashboard(user) });
  }
  if (method === "GET" && head === "pipeline") {
    const denied = guard(user, "pipeline");
    return denied ?? json({ data: await pipelineBoard(user) });
  }
  if (method === "GET" && head === "reports") {
    const denied = guard(user, "reports");
    return denied ?? json({ data: await reports(user) });
  }
  if (method === "GET" && head === "search") {
    const denied = guard(user, "search");
    return denied ?? json({ data: await searchAll(user, search.get("q") ?? "") });
  }
  if (method === "GET" && head === "stages") {
    if (guard(user, "opportunities") && guard(user, "pipeline")) return json({ error: "You do not have access to that area." }, 403);
    return json({ data: await stagesFor(user.tenantId) });
  }
  if (method === "GET" && head === "audit") {
    const denied = guard(user, "audit");
    return denied ?? json({ data: await listAudit(user) });
  }
  if (head === "users") {
    if (!canManageTenant(user.role)) return json({ error: "You do not have access to that area." }, 403);
    if (method === "GET" && !id) return json({ data: await usersInTenant(user.tenantId) });
    if (method === "POST" && id && action === "revoke") return invoke("form", revokeInvite, fields(await readBody(request), { id }));
    if (method === "POST" && !id) return invoke("state", inviteUser, await readBody(request));
    return json({ error: "Method not allowed." }, 405);
  }
  if (head === "workflows") {
    if (!canManageTenant(user.role)) return json({ error: "You do not have access to that area." }, 403);
    if (method === "GET") return json({ data: { rules: await listRules(user.tenantId), runs: await listRuns(user.tenantId) } });
    if (method === "POST") return invoke("state", saveRule, await readBody(request));
    if (method === "PATCH" && id) return invoke("form", setRuleActive, fields(await readBody(request), { id }));
    return json({ error: "Method not allowed." }, 405);
  }
  if (head === "workspace" && method === "POST") {
    if (!canManageTenant(user.role)) return json({ error: "You do not have access to that area." }, 403);
    return invoke("state", updateWorkspace, await readBody(request));
  }
  if (head === "picklists" && method === "POST") {
    if (!canManageTenant(user.role)) return json({ error: "You do not have access to that area." }, 403);
    return invoke("state", updatePicklist, await readBody(request));
  }
  if (head === "assistant" && method === "POST") {
    const denied = guard(user, "assistant");
    if (denied) return denied;
    const body = await readBody(request);
    const question = body instanceof FormData ? String(body.get("question") ?? "") : String(body.question ?? "");
    return json({ data: await askAssistant(question) });
  }
  if (head === "drafts" && method === "POST") return invoke("form", recordDraft, await readBody(request));
  if (head === "score-feedback" && method === "POST") return invoke("form", saveScoreFeedback, await readBody(request));
  if (head === "notifications" && method === "POST" && id === "read") {
    const denied = guard(user, "notifications");
    if (denied) return denied;
    return invoke("none", markAllRead);
  }
  if (head === "interviews" && method === "POST") {
    const denied = guard(user, "submissions", true);
    if (denied) return denied;
    return invoke("state", saveInterview, await readBody(request));
  }

  const read = reads[head];
  const save = saves[head];
  if (!read && !save) return json({ error: "Not found." }, 404);

  if (method === "GET" && read) {
    const denied = guard(user, read.module);
    if (denied) return denied;
    if (!id) return listed(await read.list(user, queryOf(search)));
    if (!read.get) return json({ error: "Not found." }, 404);
    return await found(user, await read.get(user, id), read.timeline, id, search);
  }

  if (save && method === "POST" && !id) {
    const denied = guard(user, save.module, true);
    if (denied) return denied;
    return invoke("state", save.action, await readBody(request));
  }
  if (save && method === "PATCH" && id && !action) {
    const denied = guard(user, save.module, true);
    if (denied) return denied;
    return invoke("state", save.action, fields(await readBody(request), { id }));
  }

  if (method === "POST" && id && action) {
    const body = await readBody(request);
    if (head === "leads" && action === "convert") {
      const denied = guard(user, "leads", true);
      if (denied) return denied;
      return invoke("state", convertLead, fields(body, { id }));
    }
    if (head === "opportunities" && action === "stage") {
      const denied = guard(user, "pipeline", true);
      if (denied) return denied;
      return invoke("state", moveStage, fields(body, { id }));
    }
    if (head === "activities" && action === "complete") {
      const denied = guard(user, "activities", true);
      if (denied) return denied;
      return invoke("form", completeActivity, fields(body, { id }));
    }
    if (head === "proposals" && action === "approve") {
      const denied = guard(user, "proposals", true);
      if (denied) return denied;
      return invoke("form", approveProposal, fields(body, { id }));
    }
    if (head === "proposals" && action === "sent") {
      const denied = guard(user, "proposals", true);
      if (denied) return denied;
      return invoke("form", markProposalSent, fields(body, { id }));
    }
    if (head === "contracts" && action === "renewal") {
      const denied = guard(user, "contracts", true);
      if (denied) return denied;
      return invoke("form", updateRenewalStatus, fields(body, { contractId: id }));
    }
    if (head === "campaigns" && action === "members") {
      const denied = guard(user, "campaigns", true);
      if (denied) return denied;
      return invoke("form", updateCampaignMemberStage, body);
    }
  }

  return json({ error: "Method not allowed." }, 405);
}
