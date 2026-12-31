import { z } from "zod";
import { api } from "@/server/api";
import { linked, readyForLink } from "@/product/accounts";
import { extendShare, makeShare, stopShare } from "@/server/share";

const Ask = z.object({ kind: z.string().max(50), id: z.string().max(64), do: z.enum(["make", "renew", "extend", "stop"]), days: z.number().int().min(1).max(730).optional() });

export const POST = api(async ({ ws, body }) => {
  const { kind, id, do: what, days } = await body(Ask);
  if (what === "stop") { stopShare(ws, kind, id); return { link: null }; }
  if (kind === "placement") readyForLink(ws, id);
  const link = what === "extend" ? extendShare(ws, kind, id, days ?? 60) : makeShare(ws, kind, id, { days: days ?? 60, renew: what === "renew" });
  if (kind === "placement" && what !== "extend") linked(ws, id);
  return { link };
});
