"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function ReportTabs({
  tabs,
  active,
}: {
  tabs: readonly (readonly [string, string])[];
  active: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="stack" style={{ gap: 10 }}>
      <nav className="tabs" aria-label="Report sections">
        {tabs.map(([id, label]) => {
          const href = id === "sales" ? "/reports" : `/reports?tab=${id}`;
          return (
            <button
              key={id}
              type="button"
              className={active === id ? "btn-primary" : "btn-ghost"}
              disabled={isPending}
              onClick={() => {
                if (active === id) return;
                startTransition(() => {
                  router.push(href);
                });
              }}
            >
              {label}
            </button>
          );
        })}
      </nav>
      {isPending ? (
        <div className="loading-bar" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          Loading report data…
        </div>
      ) : null}
    </div>
  );
}
