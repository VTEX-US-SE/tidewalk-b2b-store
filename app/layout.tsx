import type { Metadata } from "next";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Tidewalk Wholesale", template: "%s | Tidewalk Wholesale" },
  description: "Tidewalk Footwear B2B ordering portal (demo).",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-US" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-1">
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
          Tidewalk Footwear is a fictional brand. Demo storefront for a VTEX B2B Buyer Portal proof of concept.
        </footer>
      </body>
    </html>
  );
}
