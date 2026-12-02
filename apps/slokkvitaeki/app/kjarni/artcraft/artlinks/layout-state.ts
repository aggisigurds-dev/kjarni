export type Shortcut = { href: string; name: string; icon: string };
export type Layout = { order: string[]; hidden: string[] };

export function parseLayout(raw: string | null, catalog: Shortcut[]): Layout {
  const all = catalog.map(({ href }) => href);
  let saved: Partial<Layout> = {};
  try {
    saved = JSON.parse(raw ?? "{}") ?? {};
  } catch {
    // Default to the current catalog if a stored layout is unreadable.
  }
  const known = new Set(all);
  const keep = (values: unknown) => Array.isArray(values)
    ? values.filter((value): value is string => typeof value === "string" && known.has(value))
    : [];

  return {
    order: Array.from(new Set([...keep(saved.order), ...all])),
    hidden: Array.from(new Set(keep(saved.hidden))),
  };
}

export function moveShortcut(order: string[], from: string, to: string): string[] {
  const start = order.indexOf(from);
  const end = order.indexOf(to);
  if (start < 0 || end < 0 || start === end) return order;
  const next = [...order];
  next.splice(start, 1);
  next.splice(end, 0, from);
  return next;
}
