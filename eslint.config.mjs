import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // D-24: a chave secreta do Supabase só pode ser usada no fluxo de convite e
  // desativação de usuários; D-67: e na demonstração pública (restauração e
  // entrada sem senha), só em lib/demo/restore.ts. Qualquer outra importação é erro.
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    ignores: ["app/painel/usuarios/actions.ts", "lib/demo/restore.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/supabase/admin",
              message: "Chave secreta do Supabase: uso permitido só em app/painel/usuarios/actions.ts (D-24) e lib/demo/restore.ts (D-67).",
            },
          ],
          patterns: [
            {
              group: ["**/supabase/admin", "**/supabase/admin.ts"],
              message: "Chave secreta do Supabase: uso permitido só em app/painel/usuarios/actions.ts (D-24) e lib/demo/restore.ts (D-67).",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
