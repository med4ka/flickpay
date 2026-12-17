"use client";

import { useState, type ReactNode } from "react";
import { Header } from "@/components/dashboard/header";
import { Sidebar } from "@/components/dashboard/sidebar";
import { WalletGate } from "@/components/dashboard/wallet-gate";
import { WaveBackdrop } from "@/components/dashboard/wave-backdrop";

export function DashboardLayout({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="dashboard-shell relative flex min-h-screen w-full overflow-x-hidden bg-[#0B0D12] text-white">
      {/* Subtle deep-navy radial ambient glow at top */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[420px]"
        style={{
          background:
            "radial-gradient(ellipse 68% 55% at 55% 0%, rgba(23, 42, 84, 0.34) 0%, rgba(15, 22, 38, 0.12) 55%, rgba(11, 13, 18, 0) 85%)",
        }}
      />

      {/* Glowing golden-orange particle wave horizon at the bottom */}
      <WaveBackdrop />

      {/* Left Sidebar Navigation */}
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 px-5 pt-5 pb-20 sm:px-8 sm:pt-6 lg:pb-24">
          <div className="mx-auto w-full max-w-[1220px]">
            <WalletGate />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
