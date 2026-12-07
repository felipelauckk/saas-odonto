"use client";

import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  FileImage,
  FileText,
  FolderOpen,
  HeartPulse,
  LayoutGrid,
  NotebookPen,
  Receipt,
  ScanLine,
  Smile,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { TabNav } from "@/components/app/tab-nav";

import { PATIENT_TABS } from "../labels";

const ICONS: Record<string, LucideIcon> = {
  "": LayoutGrid,
  dados: UserRound,
  anamnese: HeartPulse,
  odontograma: Smile,
  evolucoes: NotebookPen,
  fichas: ClipboardList,
  orcamentos: FileText,
  financeiro: Wallet,
  recibos: Receipt,
  exames: ScanLine,
  arquivos: FileImage,
  documentos: FolderOpen,
  agendamentos: CalendarDays,
};

export function PatientTabs({ patientId }: { patientId: string }) {
  const pathname = usePathname();
  const base = `/pacientes/${patientId}`;
  const tabs = PATIENT_TABS.map(({ slug, label }) => {
    const href = slug ? `${base}/${slug}` : base;
    const active = slug === "dados" ? pathname.startsWith(href) || pathname === `${base}/editar` : slug ? pathname.startsWith(href) : pathname === base;
    return { href, label, active, icon: ICONS[slug] };
  });
  return <TabNav label="Ficha do paciente" tabs={tabs} />;
}
