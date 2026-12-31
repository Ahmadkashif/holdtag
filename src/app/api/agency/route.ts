import { agencyOf, setAgency } from "@/product/accounts";
import { NewAgency } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ agency: agencyOf(ws) }));
export const PUT = api(async ({ ws, body }) => ({ agency: setAgency(ws, await body(NewAgency)) }), { owner: true });
