"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

import { visibleNavGroups } from "./nav-items";

type NavLinksProps = {
  canManage?: boolean;
  isDentist?: boolean;
  onNavigate?: () => void;
  /** Menu recolhido: só os ícones, com o nome no aria-label e na dica. */
  collapsed?: boolean;
};

export function NavLinks({ canManage = false, isDentist = false, onNavigate, collapsed = false }: NavLinksProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-3.5 [@media(max-height:800px)]:gap-2">
      {visibleNavGroups({ canManage, isDentist }).map((group) => (
        <div key={group.title} role="group" aria-labelledby={`nav-${group.title}`} className="flex flex-col">
          <div id={`nav-${group.title}`} className={cn("px-3 pb-1 type-label text-subtle-foreground [@media(max-height:800px)]:pb-0.5", collapsed && "sr-only")}>
            {group.title}
          </div>
          {group.items.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? label : undefined}
                title={collapsed ? label : undefined}
                className={cn(
                  "flex h-9 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-sidebar-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring pointer-coarse:h-11 [@media(max-height:800px)]:h-8",
                  collapsed && "mx-auto w-10 justify-center px-0",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-[0_8px_18px_-10px_rgb(0_135_90/0.6)]"
                    : "hover:bg-sidebar-accent hover:text-foreground",
                )}
              >
                <Icon className="size-4.5 shrink-0" strokeWidth={1.8} aria-hidden />
                {collapsed ? null : label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
