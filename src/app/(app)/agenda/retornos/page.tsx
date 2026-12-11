import { redirect } from "next/navigation";

/** Endereço antigo: os retornos ganharam tela própria no menu. */
export default function Page() {
  redirect("/retornos");
}
