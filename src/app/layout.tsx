import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import localFont from "next/font/local";
import "./globals.css";
// Loaded early, with a stand-in of the same width, so the page does not jump.
const face = localFont({ src: "../../node_modules/@fontsource-variable/sofia-sans-semi-condensed/files/sofia-sans-semi-condensed-latin-wght-normal.woff2", weight: "400 900", variable: "--face", adjustFontFallback: "Arial" });
export const metadata: Metadata = {
  title: { default: `${product.name}: check every hospital account for financial help before you collect`, template: `%s | ${product.name}` },
  description: "For agencies that collect hospital bills. Holdtag sorts each placement file, asks patients three questions, puts a hold on accounts that may get help, and proves it to the hospital.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
};
export const viewport: Viewport = { themeColor: "#dbe4f8" };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en" className={face.variable}><body>{children}</body></html>; }
