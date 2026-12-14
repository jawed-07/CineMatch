"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PRIMARY_NAV } from "@/components/layout/Navigation";
import { useCineMatch } from "@/context/CineMatchContext";

/** Bottom tab bar for mobile OTT browsing (hidden on lg+ desktop). */
export function MobileNavigation() {
  const pathname = usePathname();
  const { watchlist } = useCineMatch();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border glass lg:hidden"
    >
      <div className="grid grid-cols-5 px-1 py-1.5">
        {PRIMARY_NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 font-meta text-[10px] font-semibold transition-colors ${
                active ? "text-accent" : "text-text-muted"
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {item.href === "/watchlist" && watchlist.length > 0 && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
                    {watchlist.length}
                  </span>
                )}
              </span>
              <span className="truncate">{item.label.replace("My ", "")}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
