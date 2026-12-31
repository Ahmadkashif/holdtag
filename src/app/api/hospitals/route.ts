import { addHospital, listHospitals } from "@/product/hospitals";
import { NewHospital } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ hospitals: listHospitals(ws) }));
export const POST = api(async ({ ws, body }) => ({ hospital: addHospital(ws, await body(NewHospital)) }));
