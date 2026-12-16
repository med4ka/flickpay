import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./dashboard.css";
import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import { DashboardProvider } from "@/lib/dashboard/dashboard-context";

export const metadata: Metadata = {
  title: "Dashboard — FlickPay",
  description:
    "Manage disposable RUSD Flick Cards, connect AI agents or dApps, and top up your Fiber vault.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DashboardProvider>
      <DashboardLayout>{children}</DashboardLayout>
    </DashboardProvider>
  );
}
