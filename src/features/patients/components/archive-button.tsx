"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { loadUpcomingAppointments, setPatientArchived } from "../actions";
import { upcomingNotice } from "../upcoming";

type Props = { patientId: string; archived: boolean; name: string; open: boolean; onOpenChange: (open: boolean) => void };

/** Inativar (arquivar) ou reativar o paciente. Nada é apagado. */
export function ArchiveDialog({ patientId, archived, name, open, onOpenChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  // Ao inativar: avisa (sem impedir) se ainda há consulta marcada.
  const [notice, setNotice] = useState<{ patientId: string; text: string | null } | null>(null);

  useEffect(() => {
    if (!open || archived) return;
    let alive = true;
    loadUpcomingAppointments(patientId).then((summary) => {
      if (alive) setNotice({ patientId, text: summary ? upcomingNotice(summary) : null });
    });
    return () => {
      alive = false;
    };
  }, [open, archived, patientId]);

  const noticeText = !archived && notice?.patientId === patientId ? notice.text : null;

  function run() {
    setError(null);
    startTransition(async () => {
      const result = await setPatientArchived(patientId, !archived);
      if (result.error) setError(result.error);
      else {
        onOpenChange(false);
        // Garante a tela atualizada mesmo se outra navegação estava em andamento.
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[28.75rem]">
        <span
          className={archived ? "flex size-13 items-center justify-center rounded-[1.125rem] bg-accent text-accent-foreground" : "flex size-13 items-center justify-center rounded-[1.125rem] bg-warning-soft text-warning"}
          aria-hidden
        >
          {archived ? <ArchiveRestore className="size-6" strokeWidth={1.9} /> : <Archive className="size-6" strokeWidth={1.9} />}
        </span>
        <DialogHeader>
          <DialogTitle>{archived ? `Reativar ${name}?` : `Inativar ${name}?`}</DialogTitle>
          <DialogDescription>
            {archived
              ? "O paciente volta para a lista de ativos e pode ser agendado de novo."
              : "O paciente sai da lista de ativos, mas nada é apagado: ficha, prontuário e financeiro continuam guardados. Dá para reativar a qualquer momento."}
          </DialogDescription>
        </DialogHeader>
        {noticeText ? (
          <p role="status" className="flex gap-2.5 rounded-2xl bg-muted px-3.5 py-3 text-[0.8125rem] text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {noticeText}
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Cancelar</DialogClose>
          <Button variant={archived ? "default" : "dark"} disabled={pending} onClick={run}>
            {archived ? (pending ? "Reativando..." : "Reativar") : pending ? "Inativando..." : "Inativar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
