export class CannotRead extends Error {}
type Piece = { text: string; x: number; end: number; y: number; h: number };
const MAX_PAGES = 60;

/** What a PDF holds: its lines, and the pages with a picture or without any text, which nobody has read yet. */
export type Pages = { lines: string[][]; pictures: number[]; empty: number[] };
/** A logo is smaller than this share of the page. A table in a picture is bigger. */
const PICTURE = 0.05;
export const pdfLines = async (bytes: Uint8Array) => (await pdfPages(bytes)).lines;

/** The lines of a PDF, page by page. Wide gaps between columns become three spaces, so a table row stays one line. */
export async function pdfPages(bytes: Uint8Array): Promise<Pages> {
  const { getDocument, OPS, Util, VerbosityLevel } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, disableFontFace: true, verbosity: VerbosityLevel.ERRORS });
  try {
    const doc = await task.promise.catch((e: Error) => {
      throw new CannotRead(e.name === "PasswordException" ? "This PDF has a password. Save a copy without one and add that." : "This PDF could not be opened. It may be damaged.");
    });
    if (doc.numPages > MAX_PAGES) throw new CannotRead(`This PDF has ${doc.numPages} pages. The limit is ${MAX_PAGES}.`);
    const pages: string[][] = [], pictures: number[] = [], empty: number[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), pieces: Piece[] = [];
      for (const item of (await page.getTextContent()).items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [a, b, , , x, y] = item.transform as [number, number, number, number, number, number];
        if (Math.abs(b) > Math.abs(a)) continue; // sideways text
        pieces.push({ text: item.str, x, end: x + item.width, y, h: item.height || Math.hypot(a, b) });
      }
      pages.push(rows(pieces));
      // The biggest picture on the page. The sizes follow from the moves and scales before it.
      const { fnArray, argsArray } = await page.getOperatorList(), [x0, y0, x1, y1] = page.view as [number, number, number, number], whole = (x1 - x0) * (y1 - y0), kept: number[][] = []; let now = [1, 0, 0, 1, 0, 0], biggest = 0;
      fnArray.forEach((fn, i) => {
        const args = argsArray[i] as unknown[] | null;
        if (fn === OPS.save) kept.push(now); else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) now = kept.pop() ?? now;
        else if (fn === OPS.transform) now = Util.transform(now, args as number[]) as number[];
        else if (fn === OPS.paintFormXObjectBegin) { kept.push(now); if (args?.[0]) now = Util.transform(now, args[0] as number[]) as number[]; }
        else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) biggest = Math.max(biggest, Math.abs(now[0]! * now[3]! - now[1]! * now[2]!));
      });
      if (!pieces.length) empty.push(n); else if (biggest > whole * PICTURE) pictures.push(n);
      page.cleanup();
    }
    return { lines: pages, pictures, empty };
  } finally { await task.destroy(); }
}

function rows(pieces: Piece[]): string[] {
  const lines: { y: number; h: number; pieces: Piece[] }[] = [];
  for (const p of pieces.sort((a, b) => b.y - a.y)) {
    const at = lines.findLast((l) => Math.abs(l.y - p.y) < Math.min(l.h, p.h) * 0.45);
    if (at) at.pieces.push(p); else lines.push({ y: p.y, h: p.h, pieces: [p] });
  }
  return lines.map((l) => {
    let out = "", end = 0;
    for (const p of l.pieces.sort((a, b) => a.x - b.x)) {
      const gap = p.x - end;
      out += (out ? (gap > p.h * 1.3 ? "   " : gap > p.h * 0.12 ? " " : "") : "") + p.text;
      end = p.end;
    }
    return out.replace(/ {4,}/g, "   ").trim();
  });
}
