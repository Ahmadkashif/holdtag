import { samplePolicy } from "@/product/seed";
import { type Person, upload } from "./helpers";
export const BANDS = [{ upTo: 200, off: 100, who: "all" }, { upTo: 300, off: 60, who: "uninsured" }];
export const hospital = (x: object = {}) => ({ name: "Example General", state: "PA", phone: "(555) 555-0110", papers: "Two pay stubs", ...x });
export const agency = { sender: "Example Accounts", fullName: "Example Accounts Agency", phone: "(555) 555-0142", email: "help@example.com", address: "PO Box 1", wording: "Made-up wording that stands in for the notice." };
export const file = (n: number, tag = "A", x: { hospital?: string; bill?: string; born?: string; balance?: string } = {}) => ({ name: `${tag}.csv`, text: ["Account,Patient,DOB,Balance,First bill,Hospital", ...Array.from({ length: n }, (_, i) => `${tag}-${i},Jordan Sample,${x.born ?? "1980-03-09"},${x.balance ?? "2340.00"},${x.bill ?? recent()},${x.hospital ?? "Example General"}`)].join("\n"), map: {} });
export const recent = (days = 40) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
export const policyFile = async () => upload("policy.pdf", new Uint8Array(await samplePolicy("Example General", [["Federal poverty level", "Discount", "Patients"], ["Up to 200%", "100%", "Uninsured and insured"], ["201% - 300%", "60%", "Uninsured"]], ["You may apply for up to 240 days after the first billing statement."])));
export const approved = async (p: Person, x: object = {}) => { const id = (await p.ok("POST", "/api/hospitals", hospital(x))).hospital.id as string; await p.ok("PUT", `/api/hospitals/${id}/policy`, { bands: BANDS, windowDays: 240 }); return id; };
/** One account that is ready to be asked. */
export const account = async (p: Person, x: { bill?: string; balance?: string } = {}, name = "Example General", state = "PA") => {
  await p.ok("PUT", "/api/agency", agency); const h = await approved(p, { name, state }), { batch } = await p.ok("POST", "/api/batches", file(1, name, { ...x, hospital: name }));
  const id = (await p.ok("GET", "/api/accounts")).accounts.find((a: { batch_id: string }) => a.batch_id === batch.id).id as string; return { id, batch: batch.id as string, hospital: h };
};
export const share = async (p: Person, id: string) => ((await p.ok("POST", "/api/shares", { kind: "placement", id, do: "make" })).link.url as string).split("/").at(-1)!;
export const family = { people: 4, paid: 41_000, pay: "year", insured: false };
export const contact = { phone: "(555) 555-0163", address: "88 Example Road", signed: "Jordan Sample" };
