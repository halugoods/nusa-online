import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NUSA Kasir — Cara Cerdas Kelola Usaha",
  description:
    "Cara Cerdas Kelola Usaha untuk UMKM Indonesia. Delapan varian kasir siap pakai untuk Kelontong, F&B, Laundry, Bengkel, Salon, Apotek, Fotocopy, dan Servis.",
  keywords: [
    "kasir",
    "aplikasi kasir",
    "POS",
    "toko kelontong",
    "UMKM",
    "Indonesia",
    "NUSA Kasir",
    "F&B",
    "laundry",
    "bengkel",
    "salon",
    "apotek",
    "fotocopy",
    "servis HP",
  ],
  openGraph: {
    title: "NUSA Kasir — Cara Cerdas Kelola Usaha",
    description:
      "Aplikasi kasir modern untuk delapan bidang usaha UMKM Indonesia. Coba gratis 3 hari.",
    type: "website",
    locale: "id_ID",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-background text-text-primary min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
