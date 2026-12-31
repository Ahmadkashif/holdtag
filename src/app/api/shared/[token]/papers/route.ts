import { applicationPdf } from "@/product/papers";
import { behind, cookieOf, hasPass } from "@/product/patient";
import type { PlacementRow } from "@/product/types";
import { download, visitor } from "@/server/api";
import { Oops } from "@/server/errors";
/** The patient's own copy. */
export const GET = visitor<PlacementRow>("placement", async ({ visit, req }) => {
  const token = decodeURIComponent(new URL(req.url).pathname.split("/").at(-2)!);
  if (!hasPass(visit.row, token, cookieOf(req.headers.get("cookie"), token))) throw new Oops(403, "Give your date of birth again.", "locked");
  const { hospital, agency, answers } = behind(visit); if (!answers) throw new Oops(409, "Answer the questions first.");
  return download(await applicationPdf(visit.row, hospital, agency), "My application.pdf", "application/pdf");
});
