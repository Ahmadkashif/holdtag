/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Holdtag",
  /** Short, lower case. Used for cookies and file names. */
  slug: "holdtag",
  port: 5201,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 200, accounts: 200 } } as Plan,
  plans: [
    { id: "desk", name: "Desk", monthly: 149, currency: "USD", stripePriceEnv: "STRIPE_PRICE_DESK", limits: { members: 5, storageMb: 2000, accounts: 500 } },
    { id: "floor", name: "Floor", monthly: 490, currency: "USD", stripePriceEnv: "STRIPE_PRICE_FLOOR", limits: { members: 25, storageMb: 10000, accounts: 5000 } },
    { id: "building", name: "Building", monthly: 1490, currency: "USD", stripePriceEnv: "STRIPE_PRICE_BUILDING", limits: { members: 100, storageMb: 50000, accounts: 25000 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf"],
  },
};
