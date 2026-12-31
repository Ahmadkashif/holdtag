import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { product } from "@config";
import { Brand } from "@/client/brand";
import { SiteMenu } from "@/client/site-menu";
// Made on request, because the public address is only known when the server runs.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? `http://127.0.0.1:${product.port}`),
  openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Holdtag. Three hospital bills on a desk, two of them with a hold tag." }] },
  twitter: { card: "summary_large_image" },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="site-top"><Link href="/" aria-label="Holdtag home"><Brand /></Link><SiteMenu /></header>
      <main id="main" className="site">{children}</main>
      <footer className="site-end"><nav aria-label="More"><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav><p>Holdtag shows what a hospital&apos;s own policy says. The hospital decides who gets help. Nothing here is legal advice.</p></footer>
    </>
  );
}
