import type { Metadata } from "next";
import Link from "next/link";
import { LinksButton, LinksSent } from "@/client/desk-forms";
import { agencyOf, answersOf, missingOf, sorted } from "@/product/accounts";
import { headline, said, tally } from "@/product/papers";
import { type Box, BOX } from "@/product/types";
import { many, money, niceDate, offWords } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Accounts" };
const PILES: Box[] = ["ask", "linked", "asked", "told", "send", "waiting", "fix", "late", "wrong", "checked", "unasked", "free"], SHOW = 100;
/** Piles that only show when something is in them. */
const RARE: Box[] = ["linked", "told", "unasked"];
const lists = (r: Parameters<typeof answersOf>[0]) => { const b = answersOf(r)?.check.band; return b ? `Policy lists ${offWords(b.off)}` : "Above the lines it lists"; };
export default async function Page({ searchParams }: PageProps<"/app">) {
  const ws = await pageWorkspace(), q = await searchParams, all = sorted(ws), t = tally(all), agency = agencyOf(ws);
  if (!all.length) return (
    <div className="first"><h1>Set up your desk</h1><p>Three things, in this order. After that, each new placement file takes a minute.</p>
      <ol className="path"><li data-done={!!agency || undefined}><h2>Your agency and its notice</h2><p>Patients see this when they open a link.</p><Link className="button" href="/app/settings#agency">{agency ? "Change it" : "Add your agency"}</Link></li>
        <li data-done={ws.data.count("hospital") > 0 || undefined}><h2>A hospital and its policy</h2><p>Add the policy PDF. We point at the income lines, and you approve them.</p><Link className="button" href="/app/hospitals">Add a hospital</Link></li>
        <li><h2>A placement file</h2><p>A CSV of accounts. We sort it and show who to ask first.</p><Link className="button" href="/app/files">Add a file</Link></li></ol></div>
  );
  const find = String(q.find ?? "").trim().toLowerCase(), pile = PILES.find((b) => b === q.pile) ?? PILES.find((b) => t[b] > 0)!;
  const hits = find ? all.filter((r) => [r.ref, r.patient, r.hospital].some((x) => x.toLowerCase().includes(find))) : all.filter((r) => r.box === pile);
  const page = Math.max(1, Math.min(Math.ceil(hits.length / SHOW) || 1, Number(q.page) || 1)), rows = hits.sort((a, b) => (a.applyBy ?? "9").localeCompare(b.applyBy ?? "9")).slice((page - 1) * SHOW, page * SHOW), held = t.send + t.waiting;
  const at = (n: number) => `/app?${new URLSearchParams({ ...(find ? { find } : { pile }), page: String(n) })}`;
  return (
    <>
      <div className="head"><h1>{headline(t)}</h1><form role="search" action="/app"><label htmlFor="find">Find an account</label><input id="find" name="find" type="search" defaultValue={find} placeholder="Number, name or hospital" /><button className="second">Find</button></form></div>
      <div className="desk">
        <nav aria-label="Piles" className="piles"><ul>{PILES.filter((b) => t[b] > 0 || !RARE.includes(b) || b === pile).map((b) => <li key={b}><Link href={`/app?pile=${b}`} aria-current={!find && b === pile ? "page" : undefined} data-held={b === "send" || b === "waiting" || undefined} data-none={!t[b] || undefined}><b>{t[b]}</b><span>{BOX[b].name}</span></Link></li>)}</ul></nav>
        <section aria-labelledby="pile"><h2 id="pile">{find ? `${many(hits.length, "account")} with "${find}"` : BOX[pile].name}</h2>{!find && <p>{BOX[pile].say}</p>}
          <div className="acts">{!find && pile === "ask" && t.ask > 0 && (agency ? <LinksButton n={t.ask} today={today(ws)} /> : <Link className="button" href="/app/settings#agency">Add your agency&apos;s notice to make links</Link>)}{!find && pile === "linked" && t.linked > 0 && <><LinksSent n={t.linked} today={today(ws)} /><a href="/api/accounts?as=links" download>Download these links again</a></>}{(pile === "send" || pile === "waiting") && held > 0 ? <a className="button" href="/api/accounts?as=holds" download>Download the hold list</a> : ["linked", "asked", "told", "fix", "wrong"].includes(pile) && t[pile] > 0 && <a href="/api/accounts?as=holds" download>Download the hold list</a>}{pile === "fix" && <Link className="button" href="/app/hospitals">Check hospital policies</Link>}</div>
          {rows.length === 0 ? <p className="quiet">Nothing here.</p> : <ul className="mail">{rows.map((r) => <li key={r.id} data-held={["send", "waiting"].includes(r.box) || undefined}><div><h3><Link href={`/app/accounts/${r.id}`}>{r.patient}</Link></h3><p>{r.ref}, {r.hospital}</p></div><p className="sum"><b>{money(r.balance_cents)}</b></p><p>{r.box === "fix" ? (r.gate === "undated" ? "No date for the first bill" : r.approved ? "State not set" : "Policy not approved yet") : r.box === "ask" || r.box === "late" ? <>{r.better && <b className="soon">Policy lists more now. </b>}{r.daysLeft! < 0 ? "Ran out" : "Apply by"} {niceDate(r.applyBy!)}{r.daysLeft! >= 0 && r.daysLeft! <= 30 && <b className="soon">{many(r.daysLeft!, "day")} left</b>}</> : r.box === "asked" ? <>Asked {niceDate(r.asked_on!)}{r.again && <b className="soon">Ask again</b>}</> : r.box === "told" ? <>{lists(r)}{r.again && <b className="soon">Ask again</b>}</> : r.box === "linked" ? <>Link made {niceDate(r.linked_on!)}</> : r.state === "missing" ? <>Papers due {niceDate(missingOf(r)!.until)}</> : said(r)}</p></li>)}</ul>}
          {hits.length > SHOW && <nav aria-label="Pages of this list" className="acts">{page > 1 && <Link href={at(page - 1)}>Earlier accounts</Link>}<span>{(page - 1) * SHOW + 1} to {Math.min(page * SHOW, hits.length)} of {hits.length}</span>{page * SHOW < hits.length && <Link href={at(page + 1)}>More accounts</Link>}</nav>}
        </section>
      </div>
    </>
  );
}
