import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MainFrame } from "@/components/b2b/MainFrame";
import { Header } from "@/components/Header";
import { manrope } from "@/components/site/fonts";
import { SiteFooter } from "@/components/site/SiteFooter";
import "./globals.css";
import "./site.css";

export const metadata: Metadata = {
  title: { default: "Tidewalk Wholesale", template: "%s | Tidewalk Wholesale" },
  description: "Tidewalk Footwear B2B ordering portal (demo).",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-US" className={`${manrope.variable} h-full antialiased`}>
      <body className="tw-site flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-1">
          Skip to content
        </a>
        <Header />
        <MainFrame>{children}</MainFrame>
        <SiteFooter />
      </body>
    </html>
  );
}
