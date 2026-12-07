"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

/** Largura a partir da qual a lista ganha o painel de detalhe ao lado (xl do Tailwind). */
const WIDE = "(min-width: 80rem)";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onClick"> & {
  /** Página completa: usada no celular e quando o painel ao lado não aparece. */
  href: string;
  /** Mesma tela com o item escolhido no painel ao lado (ex.: `?ver=<id>`). */
  selectHref: string;
  selected: boolean;
};

/**
 * Item de lista com detalhe ao lado. Na tela larga o clique escolhe o item e
 * mostra o resumo no painel; nas outras abre a página completa. Ctrl/⌘-clique
 * e botão do meio continuam abrindo a página completa em outra aba.
 */
export function SelectableLink({ href, selectHref, selected, ...props }: Props) {
  const router = useRouter();
  return (
    <Link
      {...props}
      href={href}
      aria-current={selected ? "true" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        if (!window.matchMedia(WIDE).matches) return;
        event.preventDefault();
        router.replace(selectHref, { scroll: false });
      }}
    />
  );
}
