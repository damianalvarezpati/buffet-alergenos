import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alérgenos · Plataforma",
  description: "Gestión de artículos, platos, menús y cartas de alérgenos de los hoteles",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
