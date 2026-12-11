"use client";

import { useTransition } from "react";
import { ChevronsUpDown, KeyRound, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/features/auth/actions";

import { switchClinic, switchUnit } from "../actions";
import { roleLabels, type MemberRole } from "../roles";

type AccountMenuProps = {
  name: string | null;
  email: string;
  cro: string | null;
  clinics: { id: string; name: string; role: MemberRole }[];
  currentClinicId: string;
  units: { id: string; name: string }[];
  activeUnitId: string | null;
};

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]![0]}${parts.at(-1)![0]}` : source.slice(0, 2);
  return letters.toUpperCase();
}

/**
 * Rodapé do menu lateral: clínica (e unidade, quando há mais de uma) e quem está
 * usando, num cartão só. Abre a troca de clínica/unidade, a senha e o sair.
 */
export function AccountMenu({ name, email, cro, clinics, currentClinicId, units, activeUnitId }: AccountMenuProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const clinic = clinics.find((c) => c.id === currentClinicId);
  if (!clinic) return null;

  const multiClinic = clinics.length > 1;
  const multiUnit = units.length > 1;
  const activeUnit = units.find((u) => u.id === activeUnitId) ?? units[0];
  const firstName = name?.trim().split(/\s+/)[0] ?? email;
  const title = multiUnit && activeUnit ? `${clinic.name} · ${activeUnit.name}` : clinic.name;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Menu do usuário"
        disabled={pending}
        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring disabled:opacity-60 pointer-coarse:min-h-11"
      >
        <span
          className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-tint-peach text-xs font-bold text-tint-peach-foreground"
          aria-hidden
        >
          {initials(name, email)}
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
          <span className="block truncate text-xs text-sidebar-foreground/70">
            {firstName} · {roleLabels[clinic.role]}
          </span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-sidebar-foreground/70" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate font-semibold text-foreground">{name ?? email}</span>
            <span className="block truncate font-normal">{[name ? email : null, cro ? `CRO ${cro}` : null].filter(Boolean).join(" · ")}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        {multiClinic ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Clínicas</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={currentClinicId}
                onValueChange={(value: string) => {
                  if (value !== currentClinicId) startTransition(() => void switchClinic(value));
                }}
              >
                {clinics.map((c) => (
                  <DropdownMenuRadioItem key={c.id} value={c.id} className="pointer-coarse:min-h-11">
                    <span className="truncate">{c.name}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        ) : null}
        {multiUnit ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Unidades</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={activeUnit?.id}
                onValueChange={(value: string) => {
                  if (value !== activeUnit?.id) startTransition(() => void switchUnit(value));
                }}
              >
                {units.map((unit) => (
                  <DropdownMenuRadioItem key={unit.id} value={unit.id} className="pointer-coarse:min-h-11">
                    <span className="truncate">{unit.name}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="pointer-coarse:min-h-11" onClick={() => router.push("/nova-senha")}>
          <KeyRound aria-hidden />
          Trocar senha
        </DropdownMenuItem>
        <DropdownMenuItem className="pointer-coarse:min-h-11" onClick={() => startTransition(() => signOut())}>
          <LogOut aria-hidden />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
