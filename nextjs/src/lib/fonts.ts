import { Bebas_Neue, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";

export const uncutSans = localFont({
  src: [
    {
      path: "../fonts/UncutSans-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/UncutSans-RegularItalic.woff2",
      weight: "400",
      style: "italic",
    },
    {
      path: "../fonts/UncutSans-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/UncutSans-MediumItalic.woff2",
      weight: "500",
      style: "italic",
    },
    {
      path: "../fonts/UncutSans-Semibold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/UncutSans-SemiboldItalic.woff2",
      weight: "600",
      style: "italic",
    },
    {
      path: "../fonts/UncutSans-Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../fonts/UncutSans-BoldItalic.woff2",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-uncut-sans",
  display: "swap",
});

export const bebasNeueHeadline = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-headline",
  display: "swap",
});

export const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});
