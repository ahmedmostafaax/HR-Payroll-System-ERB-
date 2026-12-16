"use client";

import React from "react";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Mission } from "@/components/about/Mission";
import { Timeline } from "@/components/about/Timeline";
import { CTA } from "@/components/sections/CTA";

export default function AboutPage() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <main className="min-h-screen bg-slate-950 text-white pt-24 pb-20">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        <SectionTitle
          badge={isAr ? "عن المنصة والرؤية" : "ABOUT ERB CLOUD"}
          badgeVariant="purple"
          title={isAr ? "قصة المنصة والرؤية" : "Our Story, Mission &"}
          titleGradient={isAr ? "المستقبلية للمؤسسات" : "Future Vision"}
          subtitle={isAr
            ? "تعرف على قصة بناء ERB Cloud والرؤية الهندسية التي تقود حلولنا المبتكرة للموارد البشرية والمحاسبة."
            : "Learn why we built ERB Cloud and how our team is revolutionizing enterprise HR and accounting."}
        />

        <Mission />
        <Timeline />
      </div>

      <CTA />
      <Footer />
    </main>
  );
}
