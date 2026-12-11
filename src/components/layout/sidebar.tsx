"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleHelp, PanelLeftClose, PanelLeftOpen, Search, Sparkles } from "lucide-react";
import { cn } from "cn";

import { BrandMark } from "@/components/app/brand-mark";

import { Brand } from "./brand";
import { CommandMenuTrigger, openCommandMenu } from "./command-menu";
import { NavLinks } from "./nav-links";

export type SidebarProps = {
  /** Sino das notificações, no rodapé ao lado de Ajuda e Novidades. */
  bell?: ReactNode;
  /** Há novidade que a pessoa ainda não viu (ponto no item "Novidades"). */
  hasNews?: boolean;
  /** Clínica e usuário, no rodapé. */
  bottom?: ReactNode;
  canManage?: boolean;
  isDentist?: boolean;
};

/** Ícones do rodapé (Ajuda, Novidades e o sino): o nome vai na dica e no aria-label. */
const footIcon =
  "relative flex h-10 items-center justify-center rounded-xl text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring pointer-coarse:h-11";

/** Conteúdo do menu lateral, usado no computador e na gaveta do celular. Recolhido: só ícones. */
export function SidebarContent({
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
      {collapsed ? (
        <button
          type="button"
          onClick={openCommandMenu}
          aria-label="Buscar ou ir para…"
          title="Buscar (Ctrl K)"
          className="mx-auto flex size-10 items-center justify-center rounded-xl text-sidebar-foreground outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <Search className="size-4.5" aria-hidden />
        </button>
      ) : (
        <CommandMenuTrigger className="w-full" />
      )}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <NavLinks canManage={canManage} isDentist={isDentist} onNavigate={onNavigate} collapsed={collapsed} />
      </div>
      <div className={cn("flex gap-1", collapsed ? "flex-col items-center *:w-10" : "flex-row *:flex-1")}>
        <Link href="/ajuda" onClick={onNavigate} className={footIcon} aria-label="Ajuda" title="Ajuda">
          <CircleHelp className="size-4.5 shrink-0" aria-hidden />
        </Link>
        <Link
          href="/novidades"
          onClick={onNavigate}
          className={footIcon}
          aria-label={`Novidades${hasNews ? " (há novidade)" : ""}`}
          title="Novidades"
        >
          <Sparkles className="size-4.5 shrink-0" aria-hidden />
          {hasNews ? <span className="absolute top-2 left-1/2 ml-1.5 size-2 rounded-full bg-brand-highlight" aria-hidden /> : null}
        </Link>
        {bell}
      </div>
      {bottom ? <div className={cn("border-t border-border-soft pt-3", collapsed && "w-12 self-center overflow-hidden")}>{bottom}</div> : null}
    </>
  );
}

/**
 * Moldura do app no computador: menu flutuante (232px, ou 72px recolhido) e o
 * conteúdo ao lado. Recolher ou abrir é sempre escolha da pessoa, salva num
 * cookie; nenhuma tela muda o menu sozinha.
 */
export function AppFrame({ initialCollapsed, children, ...props }: SidebarProps & { initialCollapsed: boolean; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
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
