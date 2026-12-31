import type { Policy } from "./types.ts";
/** Three made-up hospitals for the home page. The page runs the real check on them. */
export const RACK: { name: string; balance: number; policy: Policy }[] = [
  { name: "Example General", balance: 234_000, policy: { bands: [{ upTo: 200, off: 100, who: "all" }, { upTo: 250, off: 75, who: "all" }, { upTo: 300, off: 50, who: "all" }], windowDays: 240 } },
  { name: "Sample Valley", balance: 118_000, policy: { bands: [{ upTo: 250, off: 100, who: "all" }, { upTo: 400, off: 60, who: "all" }], windowDays: 365 } },
  { name: "Placeholder Shore", balance: 671_500, policy: { bands: [{ upTo: 300, off: 100, who: "all" }, { upTo: 350, off: 40, who: "all" }], windowDays: 240 } },
];
