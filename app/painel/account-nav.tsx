import { NavLinks } from "@/components/panel/nav-links";
import { Skeleton } from "@/components/ui";
import { signOut } from "@/lib/auth/actions";
import { getSession } from "@/lib/auth/dal";
import { roleLabels } from "@/lib/auth/roles";
import { navItemsFor } from "@/lib/navigation";

/**
 * Menu do painel conforme o perfil: links, quem está logado e o botão Sair.
 * Renderizado no servidor; o mesmo conteúdo serve ao menu lateral e ao do celular.
 */
export async function AccountNav() {
  const session = await getSession();
  if (session.status === "anonymous") return null;

  const profile = session.status === "no_profile" ? null : session.profile;
  const items = navItemsFor(
    session.status === "active" && profile ? { role: profile.role, unitCode: profile.unit?.code ?? null } : null,
  );

  return (
    <div className="flex h-full flex-col gap-6">
      {items.length ? (
        <nav aria-label="Painel">
          <NavLinks items={items} />
        </nav>
      ) : null}

      <div className="mt-auto flex flex-col gap-3 border-t border-line pt-4">
        <div className="min-w-0 text-sm">
          {profile ? (
            <>
              <p className="truncate font-semibold">{profile.fullName}</p>
              <p className="text-ink-soft">
                {roleLabels[profile.role]}
                {profile.unit ? ` · ${profile.unit.name}` : null}
              </p>
            </>
          ) : session.status === "no_profile" ? (
            <p className="truncate text-ink-soft">{session.email}</p>
          ) : null}
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="w-full rounded-md border border-line px-3 py-1.5 text-sm font-semibold hover:bg-line/40"
          >
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}

/** Esqueleto do menu enquanto a sessão carrega. */
export function AccountNavSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">Carregando menu…</span>
      <Skeleton className="h-8" />
      <Skeleton className="h-8" />
      <Skeleton className="h-8 w-2/3" />
    </div>
  );
}
