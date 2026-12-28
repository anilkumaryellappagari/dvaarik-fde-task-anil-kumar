import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sunrise Homes — AI Front Desk | Hyderabad",
  description:
    "24/7 multilingual AI front desk for Sunrise Homes Hyderabad. Explore 3 projects, ask about prices & amenities, and book site visits (Mon–Sat, 10 AM–6 PM IST).",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen text-slate-900 antialiased">{children}</body>
    </html>
  );
}
