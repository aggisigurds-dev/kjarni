/** Text lines taken from a PDF, and the small rewrites the report editor applies. */

export type Glyph = {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
  eol?: boolean;
};

export type Line = {
  id: string;
  page: number;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Edit = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
};

const GAP = (h: number) => Math.max(1.4, h * 0.28);

export function linesFromGlyphs(page: number, glyphs: Glyph[]): Line[] {
  const items = glyphs.filter((g) => g.str.length > 0);
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: Glyph[][] = [];
  for (const g of sorted) {
    const row = rows.find((r) => {
      const last = r[r.length - 1];
      if (last.eol) return false;
      return Math.abs(last.y - g.y) <= Math.max(2, Math.min(last.h, g.h) * 0.45);
    });
    if (row) row.push(g);
    else rows.push([g]);
  }
  return rows.map((row, i) => {
    row.sort((a, b) => a.x - b.x);
    let text = "";
    let prevEnd = row[0].x;
    for (const g of row) {
      if (text && g.x - prevEnd > GAP(g.h || 11)) text += " ";
      text += g.str;
      prevEnd = g.x + Math.max(g.w, 0);
    }
    const x = Math.min(...row.map((g) => g.x));
    const right = Math.max(...row.map((g) => g.x + Math.max(g.w, 0)));
    const h = Math.max(...row.map((g) => g.h || 11));
    return {
      id: `${page}:${i}`,
      page,
      text,
      x,
      y: row.reduce((s, g) => s + g.y, 0) / row.length,
      w: Math.max(8, right - x),
      h,
    };
  });
}

export function erTaekjalina(text: string): boolean {
  return /Fjöldi:/.test(text) && /Í lagi:/.test(text);
}

export function lesaHeiti(text: string): string {
  const i = text.indexOf("Fjöldi:");
  return (i < 0 ? text : text.slice(0, i)).trim();
}

export function lesaFjolda(text: string): string {
  const i = text.indexOf("Fjöldi:");
  if (i < 0) return "";
  const rest = text.slice(i + "Fjöldi:".length);
  const j = rest.search(/Í lagi:/);
  return (j < 0 ? rest : rest.slice(0, j)).trim();
}

export function lesaIlagi(text: string): string {
  const i = text.indexOf("Í lagi:");
  if (i < 0) return "";
  return text.slice(i + "Í lagi:".length).trim();
}

export function setjaHeiti(text: string, heiti: string): string {
  const i = text.indexOf("Fjöldi:");
  if (i < 0) return heiti;
  return `${heiti.trim()}  ${text.slice(i)}`;
}

export function setjaFjolda(text: string, fjoldi: string): string {
  const i = text.indexOf("Fjöldi:");
  if (i < 0) return text;
  const rest = text.slice(i + "Fjöldi:".length);
  const j = rest.search(/Í lagi:/);
  const tail = j < 0 ? "" : rest.slice(j);
  return `${text.slice(0, i)}Fjöldi: ${fjoldi.trim() || "x"}${tail ? "  " : ""}${tail}`;
}

export function setjaIlagi(text: string, ilagi: string): string {
  const i = text.indexOf("Í lagi:");
  if (i < 0) return text;
  return `${text.slice(0, i)}Í lagi: ${ilagi.trim() || "x"}`;
}

export function breyttar(lines: Line[], edits: Record<string, string>): Edit[] {
  const out: Edit[] = [];
  for (const line of lines) {
    const next = edits[line.id];
    if (next == null || next === line.text) continue;
    out.push({ page: line.page, x: line.x, y: line.y, w: line.w, h: line.h, text: next });
  }
  return out;
}

/** Tákn utan Latin-1 sem WinAnsi (Helvetica í pdf-lib) á samt til: gæsalappir, bandstrik, evrumerki o.fl. */
const WINANSI_AUKA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const EKKI_I_LETRI = new RegExp(`[^\\u0020-\\u007e\\u00a0-\\u00ff${WINANSI_AUKA}]`, "g");

/** pdf-lib WinAnsi. Icelandic letters sit inside Latin-1; anything the font lacks becomes a question mark. */
export function fyrirLetur(text: string): string {
  return text.replace(/\r?\n|\t/g, " ").replace(EKKI_I_LETRI, "?");
}
