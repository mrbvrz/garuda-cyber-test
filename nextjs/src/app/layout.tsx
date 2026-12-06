import type { Metadata } from "next";
import "./globals.css";
import AppToaster from "@/components/AppToaster";
import SWRProvider from "@/components/SWRProvider";
import { bebasNeueHeadline, geistMono, uncutSans } from "@/lib/fonts";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "HSR Blog · Jurnal & Manajemen Post",
  description:
    "Platform blog editorial dan manajemen artikel dengan Laravel REST API, Next.js App Router, DaisyUI, dan Sonner.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      data-theme="cukup-terang"
      suppressHydrationWarning
      className={`${uncutSans.variable} ${bebasNeueHeadline.variable} ${geistMono.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className={`${uncutSans.className} min-h-screen bg-base-100 font-sans text-base-content antialiased`}
      >
        <SWRProvider>{children}</SWRProvider>
        <AppToaster />
      </body>
    </html>
  );
}
