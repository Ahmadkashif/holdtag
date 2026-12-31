import { pdf, type Person, upload } from "./helpers";
import { account, approved } from "./made";

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/hospitals/[id]": { make: async (p) => `/api/hospitals/${await approved(p, { name: "SECRET-A one" })}`, change: { name: "stolen" } },
  "/api/hospitals/[id]/policy": { make: async (p) => `/api/hospitals/${await approved(p, { name: "SECRET-A two" })}/policy`, change: { bands: [{ upTo: 100, off: 1, who: "all" }], windowDays: 240 } },
  "/api/hospitals/[id]/form": { make: async (p) => `/api/hospitals/${await approved(p, { name: "SECRET-A three" })}/form`, change: {} },
  "/api/hospitals/[id]/report": { make: async (p) => `/api/hospitals/${await approved(p, { name: "SECRET-A four" })}/report` },
  "/api/batches/[id]": { make: async (p) => `/api/batches/${(await account(p, {}, "SECRET-A five")).batch}` },
  "/api/accounts/[id]": { make: async (p) => `/api/accounts/${(await account(p, {}, "SECRET-A six")).id}`, change: { do: "decline" } },
  "/api/accounts/[id]/papers": { make: async (p) => `/api/accounts/${(await account(p, {}, "SECRET-A seven")).id}/papers` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/shared/[token]/papers", "/api/contact"];
