"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { FeatureCard } from "@/components/ui/FeatureCard";
import { Button } from "@/components/ui/Button";
import { DETAILED_FEATURES } from "@/lib/constants/landingData";

export function FeaturePreview() {
  const locale = useLocale();
  const isAr = locale === "ar";
  // Take first 6 features for preview
  const previewFeatures = DETAILED_FEATURES.slice(0, 6);

  return (
    <section className="py-20 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "ميزات سريعة" : "FEATURE HIGHLIGHTS"}
          badgeVariant="emerald"
          title={isAr ? "ميزات استثنائية تُحقق" : "Core Capabilities Built for"}
          titleGradient={isAr ? "أقصى درجات الكفاءة" : "Enterprise Performance"}
          subtitle={isAr
            ? "نظرة سريعة على أبرز الخصائص التي توفرها المنصة لفرق العمل والمؤسسات."
            : "A short preview of key features. Explore all modules and specs on our features page."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {previewFeatures.map((feat, idx) => (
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

        <div className="mt-12 text-center">
          <Link href={`/${locale}/features`}>
            <Button variant="outline" size="lg" iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />}>
              {isAr ? "استكشف كافة المميزات بالتفصيل" : "Explore All Features"}
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
