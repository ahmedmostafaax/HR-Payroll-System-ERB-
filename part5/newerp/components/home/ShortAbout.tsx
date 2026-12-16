"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ArrowRight, Target, ShieldCheck, Zap } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export function ShortAbout() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section className="py-20 relative overflow-hidden bg-slate-950/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-6">
            <SectionTitle
              align="start"
              badge={isAr ? "عن المنصة" : "ABOUT ERB CLOUD"}
              badgeVariant="purple"
              title={isAr ? "منظومة سحابية تم بناؤها لـ" : "Built to Solve the Friction Between"}
              titleGradient={isAr ? "القضاء على الفجوة المالية" : "HR & Financial Ledgers"}
              subtitle={isAr
                ? "تجمع ERB Cloud بين أتمتة الموارد البشرية وتصفية الرواتب وتوليد القيود المحاسبية التلقائية دون الحاجة لإدخال يدوي."
                : "ERB Cloud bridges the gap between workforce operations and corporate General Ledger accounts with zero human error."}
              className="mb-6 max-w-none"
            />

            <div className="pt-2">
              <Link href={`/${locale}/about`}>
                <Button variant="outline" size="md" iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />}>
                  {isAr ? "اقرأ قصة المنصة بالكامل" : "Read Our Full Story"}
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Card gradient className="border-purple-500/20 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
                  <Target className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">
                  {isAr ? "أتمتة محاسبية متكاملة 100%" : "100% Automated GL Posting"}
                </h3>
              </div>

              <p className="text-slate-300 text-sm leading-relaxed">
                {isAr
                  ? "فور اعتماد دورة الرواتب، يتم توليد قيد يومية متوازن تلقائياً وترحيله إلى دليل الحسابات لحفظ وقت فريق المالية."
                  : "Upon payroll batch approval, balanced journal entries post automatically to your General Ledger, saving finance teams 40+ hours monthly."}
              </p>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
