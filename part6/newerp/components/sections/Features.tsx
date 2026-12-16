"use client";

import React from "react";
import { useLocale } from "next-intl";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { FeatureCard } from "@/components/ui/FeatureCard";
import { DETAILED_FEATURES } from "@/lib/constants/landingData";

export function Features() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section id="features" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "ميزات المنصة" : "PLATFORM FEATURES"}
          badgeVariant="emerald"
          title={isAr ? "ميزات متطورة تُحقق" : "Built with Enterprise"}
          titleGradient={isAr ? "أقصى درجات الكفاءة" : "Performance & Elegance"}
          subtitle={isAr
            ? "استكشف الخصائص التي تجعل ERB Cloud المنصة الخيار الأول للمؤسسات السريعة والنامية."
            : "Features designed specifically to streamline HR governance, multi-branch operations, and payroll accuracy."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {DETAILED_FEATURES.map((feat, idx) => (
            <FeatureCard
              key={feat.id}
              iconName={feat.iconName}
              title={isAr ? feat.titleAr : feat.titleEn}
              description={isAr ? feat.descAr : feat.descEn}
              badge={isAr ? feat.badgeAr : feat.badgeEn}
              highlight={feat.highlight}
              index={idx}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
