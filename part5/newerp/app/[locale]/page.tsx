import React from "react";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/hero/Hero";
import { TrustedCompanies } from "@/components/home/TrustedCompanies";
import { ShortAbout } from "@/components/home/ShortAbout";
import { FeaturePreview } from "@/components/home/FeaturePreview";
import { HeroStats } from "@/components/hero/HeroStats";
import { WhyERB } from "@/components/home/WhyERB";
import { CTA } from "@/components/sections/CTA";

export const metadata: Metadata = {
  title: "ERB Cloud — Enterprise SaaS HR, Payroll & Financial Accounting Platform",
  description: "Streamline employee lifecycles, attendance, leaves, loans, and automated payroll runs connected directly to your General Ledger chart of accounts.",
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white selection:bg-indigo-500 selection:text-white">
      <Navbar />
      <Hero />
      <TrustedCompanies />
      <ShortAbout />
      <FeaturePreview />
      <HeroStats />
      <WhyERB />
      <CTA />
      <Footer />
    </main>
  );
}
