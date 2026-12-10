"use client";
/** The top-right links (Search, Library), with the current page highlighted so you can always see the way back. */
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Search" },
  { href: "/library", label: "Library" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <div className="flex items-center gap-1 text-sm font-medium">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 ${active ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-stone-100 hover:text-stone-900"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}
