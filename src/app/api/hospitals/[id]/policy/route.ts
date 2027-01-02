import { approvePolicy, getHospital, setPolicy } from "@/product/hospitals";
import { Approve } from "@/product/types";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
/** Adds the policy file and reads it. */
export const POST = api(async ({ ws, params, req }) => { getHospital(ws, params.id); const f = (await form(req)).get("file"); if (!(f instanceof File)) throw new Oops(400, "Choose the policy file."); return { hospital: await setPolicy(ws, params.id, f) }; });
/** A person approves the lines. Only then are they used. */
export const PUT = api(async ({ ws, params, body }) => { getHospital(ws, params.id); const g = await body(Approve); return { hospital: approvePolicy(ws, params.id, g.bands, g.windowDays, { looked: g.looked, state: g.state }) }; });
