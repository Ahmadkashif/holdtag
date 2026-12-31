export class CannotRead extends Error {}
type Piece = { text: string; x: number; end: number; y: number; h: number };
const MAX_PAGES = 60;

/** The lines of a PDF, page by page. Wide gaps between columns become three spaces, so a table row stays one line. */
export async function pdfLines(bytes: Uint8Array): Promise<string[][]> {
  const { getDocument, VerbosityLevel } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, disableFontFace: true, verbosity: VerbosityLevel.ERRORS });
  try {
    const doc = await task.promise.catch((e: Error) => {
      throw new CannotRead(e.name === "PasswordException" ? "This PDF has a password. Save a copy without one and add that." : "This PDF could not be opened. It may be damaged.");
    });
    if (doc.numPages > MAX_PAGES) throw new CannotRead(`This PDF has ${doc.numPages} pages. The limit is ${MAX_PAGES}.`);
    const pages: string[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), pieces: Piece[] = [];
      for (const item of (await page.getTextContent()).items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [a, b, , , x, y] = item.transform as [number, number, number, number, number, number];
        if (Math.abs(b) > Math.abs(a)) continue; // sideways text
        pieces.push({ text: item.str, x, end: x + item.width, y, h: item.height || Math.hypot(a, b) });
      }
      pages.push(rows(pieces));
      page.cleanup();
    }
    return pages;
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
