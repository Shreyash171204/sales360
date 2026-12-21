import type { Role, SessionUser } from "./types";

const CRM_READ = [
  "dashboard",
  "tasks",
  "leads",
  "accounts",
  "contacts",
  "opportunities",
  "pipeline",
  "activities",
  "campaigns",
  "requirements",
  "candidates",
  "submissions",
  "placements",
  "proposals",
  "contracts",
  "cases",
  "renewals",
  "reports",
  "assistant",
  "search",
  "notifications",
] as const;

const GRANTS: Record<Role, "*" | string[]> = {
  super_admin: "*",
  admin: [
    ...CRM_READ,
    "admin",
    "audit",
  ],
  manager: [
    "dashboard",
    "tasks",
    "leads",
    "accounts",
    "contacts",
    "opportunities",
    "pipeline",
    "activities",
    "campaigns",
    "proposals",
    "contracts",
    "renewals",
    "cases",
    "reports",
    "assistant",
    "search",
    "notifications",
  ],
  sales_executive: [
    "dashboard",
    "tasks",
    "leads",
    "accounts",
    "contacts",
    "opportunities",
    "pipeline",
    "activities",
    "campaigns",
    "assistant",
    "search",
    "notifications",
  ],
  support: [
    "dashboard",
    "tasks",
    "accounts",
    "contacts",
    "activities",
    "cases",
    "renewals",
    "assistant",
    "search",
    "notifications",
  ],
  viewer: [...CRM_READ],
};

export function canAccess(role: Role, module: string) {
  const grant = GRANTS[role];
  if (grant === "*") return true;
  return grant.includes(module);
}

export function canManageTenant(role: Role) {
  return role === "super_admin" || role === "admin";
}

export function canWrite(role: Role, module: string) {
  if (!canAccess(role, module)) return false;
  if (role === "viewer") return false;
  if (role === "super_admin") return true;
  if (role === "admin") return true;
  if (role === "manager") {
    return [
      "leads",
      "accounts",
      "contacts",
      "opportunities",
      "pipeline",
      "activities",
      "tasks",
      "campaigns",
      "proposals",
      "contracts",
      "renewals",
      "cases",
    ].includes(module);
  }
  if (role === "sales_executive") {
    return ["leads", "accounts", "contacts", "opportunities", "pipeline", "activities", "tasks", "campaigns"].includes(module);
  }
  if (role === "support") {
    return ["cases", "accounts", "contacts", "activities", "tasks", "renewals"].includes(module);
  }
  return false;
}

export function canApprove(role: Role) {
  return role === "super_admin" || role === "admin" || role === "manager";
}

export function canSeeCandidateRates(role: Role) {
  return role === "super_admin" || role === "admin" || role === "manager";
}

export function canSeeMargin(role: Role) {
  return role === "super_admin" || role === "admin" || role === "manager";
}

export function canExport(role: Role) {
  return role !== "viewer" && role !== "support";
}

export function limitsOwnSales(user: SessionUser) {
  return user.role === "sales_executive";
}

const RANK: Record<Role, number> = {
  viewer: 1,
  support: 2,
  sales_executive: 2,
  manager: 3,
  admin: 4,
  super_admin: 5,
};

export function canGrantRole(actor: Role, target: Role) {
  if (target === "super_admin" && actor !== "super_admin") return false;
  return RANK[actor] >= RANK[target];
}

export type NavItem = { group: string; href: string; label: string; module: string };

export const NAV: NavItem[] = [
  { group: "Main", href: "/dashboard", label: "Dashboard", module: "dashboard" },
  { group: "Main", href: "/leads", label: "Leads", module: "leads" },
  { group: "Main", href: "/accounts", label: "Accounts", module: "accounts" },
  { group: "Main", href: "/contacts", label: "Contacts", module: "contacts" },
  { group: "Main", href: "/opportunities", label: "Opportunities", module: "opportunities" },
  { group: "Main", href: "/activities", label: "Activities", module: "activities" },
  { group: "Main", href: "/requirements", label: "IT Staffing", module: "requirements" },
  { group: "Main", href: "/proposals", label: "Proposals", module: "proposals" },
  { group: "Main", href: "/reports", label: "Reports", module: "reports" },
  { group: "Main", href: "/assistant", label: "AI Assistant", module: "assistant" },
  { group: "Main", href: "/admin", label: "Admin", module: "admin" },
  { group: "More", href: "/pipeline", label: "Pipeline board", module: "pipeline" },
  { group: "More", href: "/campaigns", label: "Campaigns", module: "campaigns" },
  { group: "More", href: "/contracts", label: "Contracts", module: "contracts" },
  { group: "More", href: "/renewals", label: "Renewals", module: "renewals" },
  { group: "More", href: "/cases", label: "Support cases", module: "cases" },
  { group: "More", href: "/notifications", label: "Notifications", module: "notifications" },
  { group: "More", href: "/admin/users", label: "Users & roles", module: "admin" },
  { group: "More", href: "/admin/workflows", label: "Workflows", module: "admin" },
  { group: "More", href: "/audit", label: "Audit logs", module: "audit" },
];

export function navFor(role: Role) {
  return NAV.filter((item) => {
    if (item.module === "admin") return canManageTenant(role);
    if (item.module === "audit") return canAccess(role, "audit") || canManageTenant(role);
    return canAccess(role, item.module);
  });
}

export function roleLabel(role: Role) {
  const labels: Record<Role, string> = {
    super_admin: "Super Admin",
    admin: "Admin",
    manager: "Manager",
    sales_executive: "Sales Executive",
    support: "Support",
    viewer: "Viewer",
  };
  return labels[role];
}

/** Maps legacy role names stored before the six-role model. */
export function normalizeStoredRole(role: string): Role | null {
  const legacy: Record<string, Role> = {
    owner: "super_admin",
    bdm: "sales_executive",
    recruiter: "manager",
    delivery: "support",
    finance: "viewer",
    auditor: "viewer",
    super_admin: "super_admin",
    admin: "admin",
    manager: "manager",
    sales_executive: "sales_executive",
    support: "support",
    viewer: "viewer",
  };
  return legacy[role] ?? null;
}
