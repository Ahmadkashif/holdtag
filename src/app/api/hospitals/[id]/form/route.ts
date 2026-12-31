import { z } from "zod";
import { ANSWERS } from "@/product/fill";
import { getHospital, removeForm, setForm, setFormMap } from "@/product/hospitals";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
const Map = z.record(z.string().max(300), z.enum(Object.keys(ANSWERS) as [string, ...string[]]));
export const POST = api(async ({ ws, params, req }) => { getHospital(ws, params.id); const f = (await form(req)).get("file"); if (!(f instanceof File)) throw new Oops(400, "Choose the form."); return { hospital: await setForm(ws, params.id, f) }; });
export const PUT = api(async ({ ws, params, body }) => { getHospital(ws, params.id); return { hospital: setFormMap(ws, params.id, await body(Map)) }; });
export const DELETE = api(({ ws, params }) => removeForm(ws, params.id));
