import Link from "next/link";
import { cookies } from "next/headers";
import { PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { RANGE_COOKIE, resolveRange } from "@/lib/date-range";
import { searchAll } from "@/lib/queries";
import { navFor } from "@/lib/permissions";
import { q } from "@/lib/search";
import { sectionsMatching } from "@/lib/section-search";

export const instant = false;

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  const term = q((await searchParams).q);
  const range = resolveRange((await cookies()).get(RANGE_COOKIE)?.value, new Date(), user.timezone);
  const sections = term ? sectionsMatching(navFor(user.role), term) : [];
  const records = term ? await searchAll(user, term, range) : [];
  const results = [...sections, ...records];
  return (
    <div className="stack">
      <PageHeader eyebrow="Workspace" title="Search" />
      {term ? <p className="muted">Results for “{term}” · {range.label}</p> : <p className="muted">Use the search bar above to find records and sections.</p>}
      {term && results.length === 0 ? (
        <p className="muted">
          {range.id === "all"
            ? "No permitted records match."
            : `No permitted records match for ${range.label}. Choose All time to search every date.`}
        </p>
      ) : null}
      {results.map((result) => (
        <article key={`${result.type}-${result.id}`} className="card">
          <p className="eyebrow">{result.type}</p>
          <h2><Link href={result.href}>{result.title}</Link></h2>
          <p className="muted">{result.meta}</p>
        </article>
      ))}
    </div>
  );
}
