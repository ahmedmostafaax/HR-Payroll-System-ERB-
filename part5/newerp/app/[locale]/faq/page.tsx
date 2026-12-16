import React from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { FAQ } from "@/components/sections/FAQ";
import { CTA } from "@/components/sections/CTA";

export const metadata: Metadata = {
  title: "Frequently Asked Questions — ERB Cloud",
  description: "Get answers regarding ERB Cloud multi-tenancy, payroll compliance, General Ledger posting, and security.",
};

export default function FAQPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white pt-20">
      <Navbar />
      <FAQ />
      <CTA />
      <Footer />
    </main>
  );
}
