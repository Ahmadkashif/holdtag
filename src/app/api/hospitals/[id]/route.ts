import { changeHospital, getHospital, removeHospital } from "@/product/hospitals";
import { NewHospital } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws, params }) => ({ hospital: getHospital(ws, params.id) }));
export const PATCH = api(async ({ ws, params, body }) => ({ hospital: changeHospital(ws, params.id, await body(NewHospital)) }));
export const DELETE = api(({ ws, params }) => removeHospital(ws, params.id));
