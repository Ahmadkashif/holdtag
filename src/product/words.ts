export const money = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0 });
export const dollars = (n: number) => money(Math.round(n) * 100);
export const niceDate = (day: string) => new Date(`${day.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
/** Today on the US east coast, so a last day is never counted a day too generously. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export const offWords = (off: number) => (off === 100 ? "free care" : `${off}% off`);
/** Keeps a spreadsheet from running a cell as a formula. */
export const csv = (rows: (string | number | null)[][]) => `\ufeff${rows.map((r) => r.map((c) => { const s = c === null ? "" : typeof c === "number" ? String(c) : c.replace(/^(?=[=+\-@\t\r])/, "'"); return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }).join(",")).join("\r\n")}\r\n`;
