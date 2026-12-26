import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { fyrirLetur, type Edit } from "./ritill";

/** Cover the old glyphs and write the new line. Untouched lines stay as they were. */
export async function skrifaBreytingar(src: Uint8Array, edits: Edit[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(src);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  for (const e of edits) {
    const page = pages[e.page];
    if (!page) continue;
    const size = Math.max(8, e.h || 11);
    const text = fyrirLetur(e.text);
    const width = Math.max(e.w, font.widthOfTextAtSize(text, size));
    page.drawRectangle({
      x: e.x - 1,
      y: e.y - size * 0.28,
      width: width + 8,
      height: size * 1.4,
      color: rgb(1, 1, 1),
    });
    if (text.trim()) {
      page.drawText(text, {
        x: e.x,
        y: e.y,
        size,
        font,
        color: rgb(0.07, 0.09, 0.12),
      });
    }
  }
  return doc.save();
}
