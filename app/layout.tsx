import type { Metadata, Viewport } from "next";
import { Barlow, Metal_Mania, Pirata_One } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Metal_Mania({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const heading = Pirata_One({ weight: "400", subsets: ["latin"], variable: "--font-heading" });
const body = Barlow({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: "Metal", template: "%s · Metal" },
  description: "A private library of heavy songs.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0d0c0c", colorScheme: "dark", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${heading.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
