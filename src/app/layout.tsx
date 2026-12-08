import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Greenlight: OAuth app approval guides", template: "%s · Greenlight" },
  description:
    "Look up an app and see what stands between you and an approved OAuth app: the steps, the waits, who does what, and how we know.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-block h-3 w-3 rounded-full bg-emerald-500 ring-4 ring-emerald-100" aria-hidden />
              Greenlight
            </Link>
            <div className="flex items-center gap-5 text-sm text-stone-600">
              <Link href="/#library" className="hover:text-stone-900">Guides</Link>
              <Link href="/audit" className="hover:text-stone-900">What we checked</Link>
              <Link href="/method" className="hover:text-stone-900">How it works</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">{children}</main>
        <footer className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-5xl px-5 py-5 text-xs leading-relaxed text-stone-500">
            An independent take-home project for Composio&apos;s APM (Integrations) role, not an official Composio product.
            Guides can be wrong or go out of date: every claim links to its evidence, and each guide shows when it was checked.
          </div>
        </footer>
      </body>
    </html>
  );
}
