"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Stethoscope } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { setAppointmentStatus } from "@/features/agenda/actions";

/** Barra fixa embaixo da ficha enquanto o paciente está em atendimento. */
export function AttendanceBar({ appointmentId, patientId, since, professional }: { appointmentId: string; patientId: string; since: string; professional: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function finish() {
    setError(null);
    startTransition(async () => {
      const result = await setAppointmentStatus({ id: appointmentId, status: "done" });
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div role="region" aria-label="Atendimento em andamento" className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-card bg-foreground px-4 py-3 text-background shadow-card sm:px-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-info text-white" aria-hidden>
        <Stethoscope className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <strong className="font-bold">Em atendimento desde {since}</strong>
        {professional ? <span className="text-background/70"> · {professional}</span> : null}
        {error ? <span className="block text-xs text-destructive-soft">{error}</span> : null}
      </span>
      <Link href={`/pacientes/${patientId}/evolucoes`} className={buttonVariants({ variant: "on-dark", size: "sm" })}>
        Registrar evolução
      </Link>
      <Button size="sm" onClick={finish} disabled={pending}>
        {pending ? "Finalizando..." : "Finalizar atendimento"}
      </Button>
    </div>
  );
}
