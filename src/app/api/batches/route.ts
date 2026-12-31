import { addBatch } from "@/product/accounts";
import { type BatchRow, Import } from "@/product/types";
import { api, json } from "@/server/api";
export const GET = api(({ ws }) => ({ batches: ws.data.list<BatchRow>("batch", { desc: true }) }));
export const POST = api(async ({ ws, req }) => { const g = await json(req, Import, 9e6); return addBatch(ws, g.name, g.text, g.map, g.hospitalId); });
