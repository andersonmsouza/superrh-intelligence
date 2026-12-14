import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Link inválido" };

export default function InvalidLinkPage() {
  return (
    <AuthShell
      title="Link inválido ou vencido"
      intro="Os links enviados por e-mail valem por pouco tempo e só podem ser usados uma vez, no mesmo navegador em que foram pedidos."
    >
      <div className="flex flex-col gap-3 text-sm">
        <p>
          Esqueceu a senha?{" "}
          <Link href="/recuperar-senha" className="font-semibold underline underline-offset-4">
            Peça um novo link
          </Link>
          .
        </p>
        <p>Recebeu um convite vencido? Peça ao administrador que envie outro.</p>
      </div>
    </AuthShell>
  );
}
