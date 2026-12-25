import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const heading = Barlow_Condensed({ weight: "600", subsets: ["latin"], variable: "--font-heading" });
const body = Barlow({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: "Metal", template: "%s · Metal" },
  description: "A private library of heavy songs.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a0a0b", colorScheme: "dark", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
