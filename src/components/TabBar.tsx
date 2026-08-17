"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const TABS = [
  {
    href: "/list",
    label: "List",
    icon: (
      <>
        <path d="M8 6h11M8 12h11M8 18h11" {...STROKE} />
        <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" {...STROKE} />
      </>
    ),
  },
  {
    href: "/shop",
    label: "Shop",
    icon: (
      <>
        <path d="M4 7h15l-1.3 9.2a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8L4 7Z" {...STROKE} />
        <path d="M9 7V5.5a3 3 0 0 1 6 0V7" {...STROKE} />
      </>
    ),
  },
  {
    href: "/tickets",
    label: "Tickets",
    icon: (
      <>
        <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17Z" {...STROKE} />
        <path d="M9 9h6M9 13h4" {...STROKE} />
      </>
    ),
  },
  {
    href: "/balance",
    label: "Balance",
    icon: (
      <>
        <path d="M12 4v16" {...STROKE} />
        <path d="M5 8h14M7.5 8l-2.5 5h5L7.5 8ZM16.5 8 14 13h5l-2.5-5Z" {...STROKE} />
      </>
    ),
  },
];

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/95 backdrop-blur-sm"
    >
      <ul className="pb-safe mx-auto flex max-w-lg">
        {TABS.map((tab) => {
          const active = pathname.startsWith(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex flex-col items-center gap-1 pt-2.5 pb-1 transition-colors",
                  active ? "text-cobalt" : "text-slate hover:text-ink",
                )}
              >
                {/* Indicator sits on the top edge, echoing a tile seam. */}
                <span
                  aria-hidden
                  className={cx(
                    "absolute inset-x-4 top-0 h-[3px] rounded-b-full transition-opacity",
                    active ? "bg-cobalt opacity-100" : "opacity-0",
                  )}
                />
                <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                  {tab.icon}
                </svg>
                <span className="text-[11px] font-medium tracking-tight">
                  {tab.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
