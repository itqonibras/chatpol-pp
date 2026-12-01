import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: "Chatpol PP · Panggung Juara & Analitik Grup",
  description: "Podium pemenang mingguan dan pantauan keaktifan grup LINE.",
  openGraph: {
    title: "Chatpol PP",
    description: "Panggung juara mingguan & pantauan 10 bubble per minggu.",
    images: [{ url: "/og.png", width: 1731, height: 909, alt: "Chatpol PP Dashboard" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chatpol PP",
    description: "Panggung juara mingguan & pantauan 10 bubble per minggu.",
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
    <html lang="id" className={cn(plusJakarta.variable, fraunces.variable)}>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
