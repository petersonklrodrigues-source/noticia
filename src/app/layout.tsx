import "./globals.css";
import type { Metadata } from "next";
import Script from "next/script";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-display", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Alerta Mundo — O que o mundo muda no seu bolso",
  description: "Portal de inteligência jornalística: guerras, sanções, câmbio, combustíveis, alimentos e clima traduzidos em impacto no bolso do brasileiro.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const adsense = process.env.NEXT_PUBLIC_ADSENSE_ID;
  return (
    <html lang="pt-BR" className={`${inter.variable} ${grotesk.variable} ${mono.variable}`}>
      <body className="bg-white text-zinc-900 antialiased">
        {adsense && (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsense}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
        {children}
      </body>
    </html>
  );
}
