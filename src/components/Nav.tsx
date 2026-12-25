"use client";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ShieldCheck } from "lucide-react";
import { routes } from "@/lib/site";
export function Nav() {
  const path = usePathname(),
    [open, set] = useState(false);
  return (
    <header>
      <div className="wrap flex items-center">
        <a href="/">
          <img
            src="/logo-lockup-light.svg"
            width={228}
            height={64}
            className="h-8 w-auto"
            alt="StockLabel"
          />
        </a>
        <nav className={open ? "open" : ""}>
          {Object.entries(routes)
            .slice(0, -1)
            .map(([url, name]) => (
              <a
                aria-current={path === url ? "page" : undefined}
                href={url}
                key={url}
              >
                {name}
              </a>
            ))}
        </nav>
        <a className="secure" href="/privacy/">
          <ShieldCheck size={17} /> Local processing
        </a>
        <button
          className="menu"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
