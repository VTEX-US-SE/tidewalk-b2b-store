import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { Footer } from "@/components/store/Footer";
import { Header, HeaderView } from "@/components/store/header/Header";
import { inter, jost } from "@/lib/store/fonts";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Tidewalk Wholesale", template: "%s | Tidewalk Wholesale" },
  description: "Tidewalk Footwear B2B ordering: contract pricing, quick order, quotes and approvals.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-US" className={`${jost.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-1">
          Skip to content
        </a>
        <Suspense fallback={<HeaderView viewer={null} categories={[]} cartCount={0} />}>
          <Header />
        </Suspense>
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
