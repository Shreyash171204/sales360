"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { logout } from "@/lib/actions/auth";
import type { NavItem } from "@/lib/permissions";
import { roleLabel } from "@/lib/permissions";
import type { SessionUser } from "@/lib/types";
import { initials } from "@/lib/format";
import { DateRangeFilter } from "./date-range-filter";
import { Icon } from "./icons";

const ICONS: Record<string, string> = {
  "/dashboard": "dashboard",
  "/leads": "leads",
  "/accounts": "accounts",
  "/contacts": "contacts",
  "/opportunities": "opportunities",
  "/activities": "activities",
  "/requirements": "staffing",
  "/proposals": "proposals",
  "/reports": "reports",
  "/assistant": "assistant",
  "/admin": "admin",
  "/pipeline": "opportunities",
  "/campaigns": "reports",
  "/contracts": "proposals",
  "/candidates": "staffing",
  "/submissions": "staffing",
  "/placements": "staffing",
  "/cases": "contacts",
  "/renewals": "activities",
  "/notifications": "bell",
  "/admin/users": "contacts",
  "/admin/workflows": "settings",
  "/audit": "reports",
};

const TITLES: [string, string][] = [
  ["/admin/users", "Users"],
  ["/admin/workflows", "Workflows"],
  ["/admin", "Admin"],
  ["/dashboard", "Dashboard"],
  ["/leads", "Leads"],
  ["/accounts", "Accounts"],
  ["/contacts", "Contacts"],
  ["/opportunities", "Opportunities"],
  ["/pipeline", "Opportunities"],
  ["/activities", "Activities"],
  ["/requirements", "IT Staffing"],
  ["/candidates", "IT Staffing"],
  ["/submissions", "IT Staffing"],
  ["/placements", "IT Staffing"],
  ["/proposals", "Proposals"],
  ["/contracts", "Contracts"],
  ["/reports", "Reports"],
  ["/assistant", "AI Assistant"],
  ["/campaigns", "Campaigns"],
  ["/cases", "Support cases"],
  ["/renewals", "Renewals"],
  ["/notifications", "Notifications"],
  ["/audit", "Audit logs"],
  ["/search", "Search"],
];

function current(pathname: string, href: string) {
  if (href === "/opportunities") return pathname.startsWith("/opportunities");
  if (href === "/requirements") return pathname.startsWith("/requirements");
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/users") return pathname.startsWith("/admin/users");
  if (href === "/admin/workflows") return pathname.startsWith("/admin/workflows");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function LiveSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const query = pathname === "/search" ? params.get("q") ?? "" : "";

  useEffect(() => {
    setPending(false);
  }, [pathname, params]);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPending(false), 12000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a");
      if (!link || link.target === "_blank") return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setPending(true);
    };
    const onSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || event.defaultPrevented) return;
      if ((form.getAttribute("method") || "get").toLowerCase() !== "get") return;
      setPending(true);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  return (
    <>
      {pending ? (
        <div className="nav-progress" role="progressbar" aria-label="Loading">
          <span className="sr-only">Loading</span>
        </div>
      ) : null}
      <form className="search" action="/search">
        <Icon name="search" />
        <input key={query} name="q" defaultValue={query} placeholder="Search anything..." aria-label="Search the workspace" />
      </form>
    </>
  );
}

export function Shell({
  user,
  nav,
  unread,
  range,
  children,
}: {
  user: SessionUser;
  nav: NavItem[];
  unread: number;
  range?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const title = TITLES.find(([href]) => pathname === href || pathname.startsWith(`${href}/`))?.[1] ?? "AI Sales360";
  const groups = [...new Set(nav.map((item) => item.group))];

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Link href="/dashboard" className="brand" prefetch={false}>
          <div className="mark"><img src="/logo.png" alt="AI Sales360" /></div>
          <div>
            <strong>AI Sales360</strong>
            <span>CRM</span>
          </div>
        </Link>
        <nav className="nav-scroll">
          {groups.map((group) => (
            <div key={group}>
              {group === "More" ? <p className="nav-label">More</p> : null}
              {nav
                .filter((item) => item.group === group)
                .map((item) => (
                  <Link
                    key={`${item.href}-${item.label}`}
                    href={item.href}
                    className="nav-link"
                    prefetch={false}
                    aria-current={current(pathname, item.href) ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon name={ICONS[item.href] ?? "dashboard"} />
                    {item.label}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <div className="workspace-card">
          <div className="avatar">{initials(user.tenantName)}</div>
          <div>
            <strong>{user.tenantName}</strong>
            <span>Workspace</span>
          </div>
          <form action={logout}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="top-start">
            <button className="btn-ghost menu" type="button" onClick={() => setOpen((value) => !value)}>
              Menu
            </button>
            <div className="top-title">{title}</div>
          </div>
          <Suspense
            fallback={
              <form className="search" action="/search">
                <Icon name="search" />
                <input name="q" placeholder="Search anything..." aria-label="Search the workspace" />
              </form>
            }
          >
            <LiveSearch />
          </Suspense>
          <div className="top-end">
          <DateRangeFilter value={range} timeZone={user.timezone} />
          <Link className="icon-btn" href="/notifications" prefetch={false} aria-label={unread ? `${unread} unread alerts` : "Alerts"}>
            <Icon name="bell" />
            {unread ? <span className="badge">{unread}</span> : null}
          </Link>
          <details className="profile">
            <summary className="userchip" aria-label="Profile">
              <div className="avatar">{initials(user.name)}</div>
              <div>
                <strong>{user.name}</strong>
                <span>{roleLabel(user.role)}</span>
              </div>
            </summary>
            <div className="profile-menu">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <span>{roleLabel(user.role)}</span>
              <form action={logout}>
                <button className="btn-ghost" type="submit">Sign out</button>
              </form>
            </div>
          </details>
          </div>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}
