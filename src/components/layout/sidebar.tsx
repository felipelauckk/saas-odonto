"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, PanelLeftClose, PanelLeftOpen, Search, Sparkles } from "lucide-react";
import { cn } from "cn";

import { BrandMark } from "@/components/app/brand-mark";

import { Brand } from "./brand";
import { CommandMenuTrigger, openCommandMenu } from "./command-menu";
import { NavLinks } from "./nav-links";

export type SidebarProps = {
  /** Sino das notificações, ao lado da busca. */
  bell?: ReactNode;
  /** Há novidade que a pessoa ainda não viu (ponto no item "Novidades"). */
  hasNews?: boolean;
  /** Seletor de clínica e unidade, logo abaixo da marca. */
  top?: ReactNode;
  /** Menu do usuário, no rodapé. */
  bottom?: ReactNode;
  canManage?: boolean;
  isDentist?: boolean;
};

const footLink =
  "flex h-9 items-center gap-2.5 rounded-xl px-3 text-[0.8125rem] font-semibold text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring pointer-coarse:h-11";

/** Conteúdo do menu lateral, usado no computador e na gaveta do celular. Recolhido: só ícones. */
export function SidebarContent({
  top,
  bottom,
  bell,
  hasNews,
  canManage,
  isDentist,
  onNavigate,
  collapsed = false,
  toggle,
}: SidebarProps & { onNavigate?: () => void; collapsed?: boolean; toggle?: ReactNode }) {
  return (
    <>
      <div className={cn("flex items-center gap-2", collapsed ? "flex-col" : "justify-between")}>
        {collapsed ? <BrandMark title="Arcada" className="size-9" /> : <Brand />}
        {toggle}
      </div>
      {collapsed ? null : top}
      <div className={cn("flex items-center gap-2", collapsed && "flex-col")}>
        {collapsed ? (
          <button
            type="button"
            onClick={openCommandMenu}
            aria-label="Buscar ou ir para…"
            title="Buscar (Ctrl K)"
            className="flex size-10 items-center justify-center rounded-xl text-sidebar-foreground outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Search className="size-4.5" aria-hidden />
          </button>
        ) : (
          <CommandMenuTrigger className="min-w-0 flex-1" />
        )}
        {bell}
      </div>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <NavLinks canManage={canManage} isDentist={isDentist} onNavigate={onNavigate} collapsed={collapsed} />
      </div>
      <div className={cn("flex gap-1", collapsed ? "flex-col items-center" : "flex-col")}>
        <Link href="/ajuda" onClick={onNavigate} className={cn(footLink, collapsed && "w-10 justify-center px-0")} aria-label={collapsed ? "Ajuda" : undefined} title={collapsed ? "Ajuda" : undefined}>
          <CircleHelp className="size-4.5 shrink-0" aria-hidden />
          {collapsed ? null : "Ajuda"}
        </Link>
        <Link
          href="/novidades"
          onClick={onNavigate}
          className={cn(footLink, "relative", collapsed && "w-10 justify-center px-0")}
          aria-label={collapsed ? `Novidades${hasNews ? " (há novidade)" : ""}` : undefined}
          title={collapsed ? "Novidades" : undefined}
        >
          <Sparkles className="size-4.5 shrink-0" aria-hidden />
          {collapsed ? null : "Novidades"}
          {hasNews ? (
            <>
              <span className={cn("size-2 rounded-full bg-brand-highlight", collapsed && "absolute top-2 right-2")} aria-hidden />
              {collapsed ? null : <span className="sr-only">(há novidade)</span>}
            </>
          ) : null}
        </Link>
      </div>
      {bottom ? <div className={cn("border-t border-border-soft pt-3", collapsed && "w-12 self-center overflow-hidden")}>{bottom}</div> : null}
    </>
  );
}

/** Telas de trabalho largas: o menu abre recolhido. */
const WIDE = (path: string) => path === "/agenda" || path === "/crm" || path.startsWith("/crm/");

/**
 * Moldura do app no computador: menu flutuante (232px, ou 72px recolhido) e o
 * conteúdo ao lado. A escolha de recolher fica salva num cookie; Agenda e CRM
 * abrem recolhidos.
 */
export function AppFrame({ initialCollapsed, children, ...props }: SidebarProps & { initialCollapsed: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const [pref, setPref] = useState(initialCollapsed);
  // Na Agenda e no CRM, abrir o menu vale só enquanto a pessoa está na tela.
  const [override, setOverride] = useState<{ path: string; collapsed: boolean } | null>(null);
  const collapsed = override?.path === pathname ? override.collapsed : WIDE(pathname) ? true : pref;

  function toggle() {
    const next = !collapsed;
    if (WIDE(pathname)) {
      setOverride({ path: pathname, collapsed: next });
      return;
    }
    setPref(next);
    document.cookie = `sidebar=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  const toggleButton = (
    <button
      type="button"
      onClick={toggle}
      aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
      title={collapsed ? "Expandir menu" : "Recolher menu"}
      className="flex size-9 shrink-0 items-center justify-center rounded-xl text-subtle-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      {collapsed ? <PanelLeftOpen className="size-4.5" aria-hidden /> : <PanelLeftClose className="size-4.5" aria-hidden />}
    </button>
  );

  return (
    <div className="min-h-full" data-sidebar={collapsed ? "collapsed" : "open"}>
      <aside
        className={cn(
          "fixed inset-y-3 left-3 z-30 hidden flex-col gap-3.5 rounded-[1.375rem] bg-sidebar px-3 py-4 text-sidebar-foreground shadow-card lg:flex [@media(max-height:800px)]:gap-2.5 [@media(max-height:800px)]:py-3",
          collapsed ? "w-18 items-stretch" : "w-58",
        )}
      >
        <SidebarContent {...props} collapsed={collapsed} toggle={toggleButton} />
      </aside>
      <div className={cn(collapsed ? "lg:pl-24" : "lg:pl-64")}>{children}</div>
    </div>
  );
}
