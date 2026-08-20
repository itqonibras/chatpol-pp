import type { Metadata } from "next";
import "./globals.css";

const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: "Chatpol PP · LINE Weekly Compliance",
  description: "Pemeriksa kepatuhan minimum 10 bubble per minggu untuk grup LINE, privacy-first.",
  openGraph: {
    title: "Chatpol PP",
    description: "Operasi Ketertiban Grup · 10 bubble per minggu.",
    images: [{ url: "/og.png", width: 1731, height: 909, alt: "Bubble Counter LINE" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chatpol PP",
    description: "Operasi Ketertiban Grup · 10 bubble per minggu.",
    images: ["/og.png"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
