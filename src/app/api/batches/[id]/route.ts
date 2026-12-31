import { removeBatch } from "@/product/accounts";
import { api } from "@/server/api";
export const DELETE = api(({ ws, params, req }) => removeBatch(ws, params.id, new URL(req.url).searchParams.get("sure") === "1"));
