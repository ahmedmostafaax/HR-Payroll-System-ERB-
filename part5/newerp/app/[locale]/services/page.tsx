import React from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Services } from "@/components/sections/Services";
import { Workflow } from "@/components/sections/Workflow";
import { CTA } from "@/components/sections/CTA";

export const metadata: Metadata = {
  title: "Enterprise Services — ERB Cloud Platform",
  description: "Explore ERB Cloud's complete suite of managed SaaS HR, Attendance, Payroll, and General Ledger services.",
};

export default function ServicesPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white pt-20">
      <Navbar />
      <Services />
      <Workflow />
      <CTA />
      <Footer />
    </main>
  );
}
