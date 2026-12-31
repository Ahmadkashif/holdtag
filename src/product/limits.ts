import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  /** Accounts added in the past 30 days. In a sample, the ones that came with it don't count. */
  accounts: (id) => (db().prepare("select coalesce(sum(b.accounts), 0) n from batch b join workspace w on w.id = b.workspace_id where b.workspace_id = ? and b.created_at > ? and not (w.sample = 1 and b.name like 'Sample %')").get(id, new Date(Date.now() - 30 * 86_400_000).toISOString()) as { n: number }).n,
};
