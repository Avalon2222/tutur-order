import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const sans = localFont({ src: "../fonts/plus-jakarta-sans.woff2", variable: "--font-sans", weight: "200 800", display: "swap" });

const url = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const title = "Tutur · Voice note WhatsApp jadi order rapi";
const description =
  "Demo AI yang mengubah voice note WhatsApp pelanggan jadi pesanan lengkap: transkrip Whisper, barang, jumlah, harga, alamat, jam antar, dan cara bayar. Paham bahasa Indonesia, Jawa, dan Inggris. Proyek konsep, tokonya fiktif.";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title,
  description,
  applicationName: "Tutur",
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Tutur", title, description, url: "/", locale: "id_ID", alternateLocale: ["en_US"], images: [{ url: "/og.png", width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  // Demo untuk bisnis fiktif, jadi tidak perlu muncul di mesin pencari.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#06100c", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
