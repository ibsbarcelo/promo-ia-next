import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Promo IA | Central de divulgação",
  description: "Organize ofertas, publicações e automações em um só lugar."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}