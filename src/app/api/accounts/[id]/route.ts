import { getAccount, move } from "@/product/accounts";
import { getHospital } from "@/product/hospitals";
import { sort } from "@/product/accounts";
import { Move } from "@/product/types";
import { api } from "@/server/api";
import { today } from "@/server/zone";
export const GET = api(({ ws, params }) => { const p = getAccount(ws, params.id); return { account: sort(p, getHospital(ws, p.hospital_id), today(ws)) }; });
export const PATCH = api(async ({ ws, params, body }) => { getAccount(ws, params.id); return { account: move(ws, params.id, await body(Move)) }; });
