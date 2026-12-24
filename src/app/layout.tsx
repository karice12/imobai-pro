import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "ImobAI Pro | Gestão imobiliária inteligente", description: "Gerencie seu agente de vendas imobiliárias com IA no WhatsApp." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
