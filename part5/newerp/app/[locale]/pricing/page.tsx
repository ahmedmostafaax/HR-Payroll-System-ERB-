import React from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Pricing } from "@/components/sections/Pricing";
import { FAQ } from "@/components/sections/FAQ";
import { CTA } from "@/components/sections/CTA";

export const metadata: Metadata = {
  title: "Pricing Plans — ERB Cloud Enterprise",
  description: "Transparent pricing cards for Starter, Professional, and Enterprise tiers. Save 20% on annual billing.",
};

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white pt-20">
      <Navbar />
      <Pricing />
      <FAQ />
      <CTA />
      <Footer />
    </main>
  );
}
