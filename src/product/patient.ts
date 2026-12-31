// What the person behind a link may see. Before the date of birth is given, nothing about an account is shown.
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../server/env.ts";
import { Oops } from "../server/errors.ts";
import { limit } from "../server/limit.ts";
import { scoped } from "../server/scoped.ts";
import type { Visit } from "../server/share.ts";
import { agencyOf, answersOf } from "./accounts.ts";
import { getHospital, policyOf } from "./hospitals.ts";
import type { PlacementRow } from "./types.ts";

const HOUR = 3600_000;
export const passName = (token: string) => `patient_${token.slice(0, 8)}`;
const sign = (id: string, token: string, born: string, until: number) => createHmac("sha256", env.authSecret).update(`patient:${id}:${token}:${born}:${until}`).digest("base64url");
/** Checks the date of birth, and returns a cookie that lasts one hour. */
export function openWith(row: PlacementRow, token: string, born: string): string {
  limit(`born:${row.id}`, 6, 3600);
  if (born !== row.born) throw new Oops(403, "That date doesn't match. Check it and try again.", "no_match");
  const until = Date.now() + HOUR;
  return `${passName(token)}=${until}.${sign(row.id, token, row.born, until)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600${env.appUrl.startsWith("https:") ? "; Secure" : ""}`;
}
export function hasPass(row: PlacementRow, token: string, value: string | undefined): boolean {
  const [until, mac] = value?.split(".") ?? [], want = Buffer.from(sign(row.id, token, row.born, Number(until))), got = Buffer.from(mac ?? "");
  return Number(until) > Date.now() && want.length === got.length && timingSafeEqual(want, got);
}
export const cookieOf = (header: string | null, token: string) => header?.split("; ").find((c) => c.startsWith(`${passName(token)}=`))?.slice(passName(token).length + 1);

export function behind(visit: Visit<PlacementRow>) {
  const ws = { id: visit.workspaceId, data: scoped(visit.workspaceId) }, hospital = getHospital(ws, visit.row.hospital_id);
  return { ws, hospital, agency: agencyOf(ws), policy: policyOf(hospital), answers: answersOf(visit.row) };
}
