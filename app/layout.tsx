import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "FlickPay — Disposable Spend-Capped RUSD Cards for Web3 & AI Agents",
  description:
    "Create a disposable card for any agent or app. Set a spending limit, lock the recipient, and reclaim what's left on Nervos CKB Fiber Network.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full scroll-smooth antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0B0D12] text-white font-sans selection:bg-[#F6C958]/25 selection:text-[#F6C958]">
        {children}
      </body>
    </html>
  );
}
