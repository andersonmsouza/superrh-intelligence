import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";

import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Definir senha" };

/** Primeiro acesso (convite) e redefinição de senha. O proxy exige sessão. */
export default function SetPasswordPage() {
  return (
    <AuthShell title="Definir senha" intro="Crie a senha que você vai usar para entrar no SuperRH.">
      <PasswordForm />
    </AuthShell>
  );
}
