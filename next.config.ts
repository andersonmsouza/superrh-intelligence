import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança em todas as respostas (Fase 10, revisão de segurança).
 * A política de conteúdo só restringe o que não depende de nonce: ninguém
 * incorpora o painel em outro site, formulários só enviam para o próprio site
 * e não há plugins. HSTS fica com a hospedagem (a Vercel já envia).
 */
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Formulário de currículo (D-68): arquivo de até 4 MB, abaixo do limite de 4,5 MB da Vercel.
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
