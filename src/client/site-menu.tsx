"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "./menu";
const all = [["/how", "How it works"], ["/pricing", "Pricing"], ["/method", "Rules and tests"], ["/help", "Help"]] as const;
export function SiteMenu() { const at = usePathname(); return <Menu><nav aria-label="Main">{all.map(([to, name]) => <Link key={to} href={to} aria-current={at === to ? "page" : undefined}>{name}</Link>)}<a href="/sign-in">Sign in</a></nav></Menu>; }
export function AppNav({ account }: { account: boolean }) {
  const at = usePathname(), links = [["/app", "Accounts"], ["/app/hospitals", "Hospitals"], ["/app/files", "Placement files"], ["/app/history", "History"], ["/app/settings", "Settings"], ...(account ? [["/app/account", "My account"]] : [])] as [string, string][];
  return <nav aria-label="Main">{links.map(([to, name]) => <Link key={to} href={to} aria-current={(to === "/app" ? at === to || at.startsWith("/app/accounts") : at === to || at.startsWith(`${to}/`)) ? "page" : undefined}>{name}</Link>)}</nav>;
}
