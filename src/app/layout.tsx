import type { Metadata } from "next";
import { Geologica, Montserrat, Poppins } from "next/font/google";

import { SiteHeader } from "@/components/SiteHeader";
import { THEME_COOKIE } from "@/components/theme";

import "./globals.css";

const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-infojr-sans", display: "swap" });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-infojr-ui",
  display: "swap",
});
const geologica = Geologica({ subsets: ["latin"], weight: ["800"], variable: "--font-infojr-display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Coordenação de Projetos | InfoJr UFBA", template: "%s | InfoJr UFBA" },
  description: "Coordenação de projetos da Diretoria de Projetos da InfoJr UFBA",
};

// Aplica o tema salvo antes da primeira pintura. Ler o cookie no servidor tornaria todo o app
// dinâmico (Cache Components); o HTML estático sai no tema escuro, padrão da marca (ADR-009).
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)/);if(m)document.documentElement.setAttribute("data-theme",m[1])}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-theme="dark"
      suppressHydrationWarning
      className={`${montserrat.variable} ${poppins.variable} ${geologica.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-container flex-1 px-6 py-step-6 md:px-8 xl:px-0">{children}</main>
      </body>
    </html>
  );
}
