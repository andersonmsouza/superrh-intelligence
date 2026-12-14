import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";

import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function RecoverPasswordPage() {
  return (
    <AuthShell title="Recuperar senha" intro="Informe o e-mail do seu acesso. Enviaremos um link para você criar uma nova senha.">
      <ResetForm />
    </AuthShell>
  );
}
