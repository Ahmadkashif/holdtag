import { agencyOf, getAccount } from "@/product/accounts";
import { formOf, getHospital } from "@/product/hospitals";
import { applicationPdf, filledForm } from "@/product/papers";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";
export const GET = api(async ({ ws, params, req }) => {
  const p = getAccount(ws, params.id), h = getHospital(ws, p.hospital_id); if (!p.answers) throw new Oops(409, "The patient hasn't answered yet.");
  if (new URL(req.url).searchParams.get("which") === "form") { const f = formOf(ws, h); if (!f) throw new Oops(404, "This hospital's own form hasn't been added."); return download(await filledForm(f, p, today(ws)), `Hospital form ${p.ref}.pdf`, "application/pdf"); }
  return download(await applicationPdf(p, h, agencyOf(ws), today(ws)), `Application ${p.ref}.pdf`, "application/pdf");
});
