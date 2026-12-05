import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "GIZORA — Sistem Produksi & Distribusi Makan Sekolah",
  description:
    "Prototipe manajemen produksi, pengadaan, kendali mutu, dan distribusi makan bergizi sekolah.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#FFFFFF] text-[#37352F] font-sans font-normal selection:bg-[#16A34A]/15 selection:text-[#37352F]">
        {children}
      </body>
    </html>
  );
}
