import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Noto_Sans_JP } from "next/font/google";
import { BackToTop } from "@/components/back-to-top";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { SiteAnalytics } from "@/components/site-analytics";
import { baseMetadata } from "@/lib/site-metadata";
import "./globals.css";

const notoSansJp = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-noto",
  fallback: ["Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", "sans-serif"],
});

/**
 * `/` を静的に書き出すため、ここではリクエストのヘッダーを読まない。
 * OGP や canonical などホストに依存するメタデータは、リクエストごとに描くページで付ける（lib/site-metadata.ts）。
 */
export const metadata: Metadata = baseMetadata;

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="ja" className={`${notoSansJp.variable} min-h-dvh`}>
      <body className="flex min-h-dvh min-w-0 flex-col bg-background font-sans text-foreground antialiased">
        <Header />
        <div className="flex min-w-0 flex-1 flex-col pb-8">{children}</div>
        <Footer />
        <BackToTop />
        <SiteAnalytics />
      </body>
    </html>
  );
}
