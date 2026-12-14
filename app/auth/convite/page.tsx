import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";

import { AcceptInvite } from "./accept-invite";

export const metadata: Metadata = { title: "Aceitar convite" };

export default function InvitePage() {
  return (
    <AuthShell title="Aceitar convite" intro="Estamos confirmando o seu convite.">
      <AcceptInvite />
    </AuthShell>
  );
}
