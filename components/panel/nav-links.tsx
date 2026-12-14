"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { activeHref, type NavItem } from "@/lib/navigation";

/** Links do menu do painel. O item da página atual recebe aria-current e o marcador amarelo. */
export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const current = activeHref(items, pathname);

  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const isCurrent = item.href === current;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                isCurrent ? "bg-tag text-tag-ink" : "text-ink hover:bg-line/50"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
