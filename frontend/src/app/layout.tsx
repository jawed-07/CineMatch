import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./globals.css";
import { CineMatchProvider } from "@/context/CineMatchContext";
import { MovieModalProvider } from "@/components/movies/MovieDetailsModal";
import { Header } from "@/components/layout/Header";
import { MobileNavigation } from "@/components/layout/MobileNavigation";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "CineMatch AI — Premium Cinema Discovery",
  description:
    "OTT-grade movie discovery powered by hybrid collaborative filtering and TF-IDF semantic intelligence.",
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var t = localStorage.getItem('cinematch-theme');
    document.documentElement.setAttribute('data-theme', (t === 'light' || t === 'dark') ? t : 'dark');
  } catch(e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-bg text-text pb-16 lg:pb-0">
        <CineMatchProvider>
          <MovieModalProvider>
            <Suspense fallback={<div className="h-16" />}>
              <Header />
            </Suspense>
            <main className="flex-1">{children}</main>
            <Footer />
            <Suspense fallback={null}>
              <MobileNavigation />
            </Suspense>
          </MovieModalProvider>
        </CineMatchProvider>
      </body>
    </html>
  );
}
