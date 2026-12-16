"use client";

import React from "react";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { BusinessFeatureGrid } from "@/components/features/BusinessFeatureGrid";
import { CTA } from "@/components/sections/CTA";

export default function FeaturesPage() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <main className="min-h-screen bg-slate-950 text-white pt-24 pb-20">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-12">
        <SectionTitle
          badge={isAr ? "ميزات المنتج والمؤسسات" : "PRODUCT BUSINESS FEATURES"}
          badgeVariant="emerald"
          title={isAr ? "قدرات استثنائية تُحقق" : "Enterprise Capabilities Designed for"}
          titleGradient={isAr ? "أقصى درجات الكفاءة" : "Workforce & Financial Precision"}
          subtitle={isAr
            ? "استكشف ميزات منصة ERB Cloud الإدارية والمالية المصممة لتمكين مؤسستك وإلغاء المعاملات الورقية."
            : "Explore what ERB Cloud can do for your business. Designed for scale, governance, and zero-error payroll accounting."}
        />

        <BusinessFeatureGrid />
      </div>

      <CTA />
      <Footer />
    </main>
  );
}
