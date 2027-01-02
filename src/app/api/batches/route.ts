import { addBatch, leftOut } from "@/product/accounts";
import { type BatchRow, Import } from "@/product/types";
import { api, json } from "@/server/api";
export const GET = api(({ ws }) => { const left = leftOut(ws); return { batches: ws.data.list<BatchRow>("batch", { desc: true }).map((b) => ({ ...b, left: left.filter((l) => l.batch_id === b.id) })) }; });
export const POST = api(async ({ ws, req }) => { const g = await json(req, Import, 9e6); return addBatch(ws, g.name, g.text, g.map, g.hospitalId); });
