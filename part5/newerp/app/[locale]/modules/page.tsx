import React from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Modules } from "@/components/sections/Modules";
import { PayrollEngine } from "@/components/sections/PayrollEngine";
import { Accounting } from "@/components/sections/Accounting";
import { EmployeePortal } from "@/components/sections/EmployeePortal";
import { CTA } from "@/components/sections/CTA";

export const metadata: Metadata = {
  title: "SaaS Modules — ERB Cloud Enterprise",
  description: "Deep-dive into ERB Cloud core modules: HR Core, Attendance, Leaves, Payroll Engine, General Ledger, and Employee Portal.",
};

export default function ModulesPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white pt-20">
      <Navbar />
      <Modules />
      <PayrollEngine />
      <Accounting />
      <EmployeePortal />
      <CTA />
      <Footer />
    </main>
  );
}
