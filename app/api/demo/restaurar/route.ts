import { timingSafeEqual } from "node:crypto";

import { isDemo } from "@/lib/demo/mode";
import { restoreDemo } from "@/lib/demo/restore";

/**
 * Restauração diária da demonstração (D-65), chamada pelo agendamento da Vercel
 * (vercel.json), que envia "Authorization: Bearer <CRON_SECRET>". Fora da
 * demonstração, ou sem o segredo certo, responde como se não existisse.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const authorized =
    isDemo && Boolean(secret) && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!authorized) return new Response("Não encontrado.", { status: 404 });

  try {
    const counts = await restoreDemo();
    return Response.json({ restaurado: true, ...((counts as object) ?? {}) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Restauração da demonstração falhou:", error);
    return Response.json({ restaurado: false }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
