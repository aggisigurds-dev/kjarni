export type Shortcut = { href: string; name: string; icon: string };
export type Layout = { order: string[]; hidden: string[]; version: number };

/** Bump when featured home icons change and existing ArtLinks layouts should
 *  pull those icons to the front once. Later rearrangements are kept. */
export const LAYOUT_VERSION = 4;

export function parseLayout(raw: string | null, catalog: Shortcut[], pin: readonly string[] = []): Layout {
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

  const savedOrder = keep(saved.order);
  const savedSet = new Set(savedOrder);
  const pinKnown = pin.filter((href) => known.has(href));
  const savedVersion = typeof saved.version === "number" ? saved.version : 1;
  const order = savedVersion < LAYOUT_VERSION
    ? Array.from(new Set([...pinKnown, ...savedOrder.filter((href) => !pinKnown.includes(href)), ...all]))
    : Array.from(new Set([
      ...pinKnown.filter((href) => !savedSet.has(href)),
      ...savedOrder,
      ...all,
    ]));

  return {
    order,
    hidden: Array.from(new Set(keep(saved.hidden))),
    version: LAYOUT_VERSION,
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
