import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// globals.css maps --font-sans/--font-mono onto these two variables, so the
// names have to match or Tailwind falls back to the system stack.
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
  title: {
    default: "FlickPay — Spend-capped disposable RUSD cards on Fiber",
    template: "%s · FlickPay",
  },
  description:
    "Issue disposable RUSD cards with a spend cap and expiry, let dApps and AI agents pay Fiber invoices without your keys, and reclaim the unused limit in one click.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
