import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { DemoBanner } from "@/components/demo-banner";
import { isDemo } from "@/lib/demo/mode";
import { getSiteUrl, site } from "@/lib/site";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: site.name,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  // Sistema interno: não deve ser indexado por buscadores. A demonstração
  // pública pode aparecer na busca só pela página inicial (o painel exige login).
  robots: isDemo ? { index: true, follow: false } : { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#171716" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        {isDemo ? <DemoBanner /> : null}
        {children}
      </body>
    </html>
  );
}
