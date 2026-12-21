export type SectionMatch = { type: "Section"; id: string; title: string; meta: string; href: string };

function matchesLabel(label: string, query: string) {
  const words = label.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (query.length < 2) return false;
  if (query.length === 2) return words.some((word) => word === query);
  return words.some((word) => word.startsWith(query));
}

export function sectionsMatching(items: { group: string; href: string; label: string }[], query: string): SectionMatch[] {
  const term = query.trim().toLowerCase();
  return items
    .filter((item) => matchesLabel(item.label, term))
    .map((item) => ({
      type: "Section" as const,
      id: item.href,
      title: item.label,
      meta: item.group === "More" ? "More" : "Open this area",
      href: item.href,
    }));
}
