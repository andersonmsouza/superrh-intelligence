import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";
import { isDemo } from "@/lib/demo/mode";

import { DemoLogin } from "./demo-login";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  if (isDemo) {
    return (
      <AuthShell
        title="Escolha um perfil"
        intro={
          <>
            Entre sem senha e explore como cada pessoa usa o sistema. Cada perfil vê só o que é dele: experimente o RH
            de duas unidades diferentes. Todos os dados são fictícios.
          </>
        }
      >
        <DemoLogin />
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="Entrar"
      intro="Acesso exclusivo da equipe de RH da rede cliente. Novos usuários entram por convite enviado ao e-mail."
    >
      <LoginForm />
    </AuthShell>
  );
}
