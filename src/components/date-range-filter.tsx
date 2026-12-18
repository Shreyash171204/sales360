"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RANGE_COOKIE, RANGE_PRESETS, resolveRange } from "@/lib/date-range";

export function DateRangeFilter({ value, timeZone }: { value?: string; timeZone: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement>(null);
  const moduleKey = pathname.split("/")[1] ?? "";
  const prevModuleRef = useRef(moduleKey);
  const current = resolveRange(value, new Date(), timeZone);
  const saved = value?.startsWith("custom:") ? decodeURIComponent(value).slice("custom:".length).split(":") : [];
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(saved[0] ?? "");
  const [to, setTo] = useState(saved[1] ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBusy(false);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
    if (prevModuleRef.current !== moduleKey) {
      prevModuleRef.current = moduleKey;
      setFrom("");
      setTo("");
      setError("");
      if (value && value !== "30d") {
        document.cookie = `${RANGE_COOKIE}=30d; Path=/; Max-Age=31536000; SameSite=Lax`;
        router.refresh();
      }
    }
  }, [moduleKey, pathname, router, value]);

  function apply(next: string) {
    document.cookie = `${RANGE_COOKIE}=${encodeURIComponent(next)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    setBusy(true);
    setOpen(false);
    setError("");
    router.refresh();
  }

  function applyCustom() {
    if (!from || !to || from > to) {
      setError("Choose a start date on or before the end date.");
      return;
    }
    apply(`custom:${from}:${to}`);
  }

  return (
    <div className="range" ref={containerRef}>
      <button type="button" className="range-chip" aria-expanded={open} aria-busy={busy} aria-haspopup="dialog" onClick={() => setOpen((openNow) => !openNow)}>
        {busy ? "Updating…" : current.label}
      </button>
      {open ? (
        <div className="range-menu" role="dialog" aria-label="Date range">
          {RANGE_PRESETS.map((preset) => (
            <button key={preset.id} type="button" aria-current={current.id === preset.id ? "true" : undefined} onClick={() => apply(preset.id)}>
              {preset.label}
            </button>
          ))}
          <div className="range-custom">
            <strong>Custom range</strong>
            <label>
              From
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label>
              To
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
            {error ? <p className="warn">{error}</p> : null}
            <button type="button" className="btn-primary" onClick={applyCustom}>Apply</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
