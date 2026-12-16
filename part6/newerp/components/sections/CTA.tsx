"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export function CTA() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="relative rounded-3xl p-8 sm:p-12 md:p-16 overflow-hidden bg-gradient-to-r from-indigo-900/80 via-purple-900/60 to-slate-900 border border-indigo-500/30 shadow-2xl text-center space-y-8">
          {/* Ambient Glows */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-indigo-500/10 blur-3xl pointer-events-none" />

          <div className="max-w-3xl mx-auto space-y-6 relative z-10">
            <div className="flex justify-center">
              <Badge variant="primary" icon={<Sparkles className="w-3.5 h-3.5" />}>
                {isAr ? "ابدأ التحول الرقمي لمؤسستك اليوم" : "Transform Your HR Infrastructure Today"}
              </Badge>
            </div>

            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              {isAr ? (
                <>
                  جاهز لأتمتة الموارد البشرية و <br />
                  <span className="text-gradient-primary">الرواتب والمحاسبة بالكامل؟</span>
                </>
              ) : (
                <>
                  Ready to Automate Your Workforce & <br />
                  <span className="text-gradient-primary">Financial Accounting Engine?</span>
                </>
              )}
            </h2>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-normal">
              {isAr
                ? "انضم إلى كبرى الشركات الرائدة واحصل على عرض توضيحي حي ومخصص لحجم فريقك ومؤسستك خلال 15 دقيقة."
                : "Schedule a personalized 15-minute live demo with our solution engineers. Experience zero-error payroll accounting."}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link href={`/${locale}/demo`} className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />}
                >
                  {isAr ? "احجز عرضك الحي الان" : "Book Your Live Demo"}
                </Button>
              </Link>

              <Link href={`/${locale}/contact`} className="w-full sm:w-auto">
                <Button variant="outline" size="lg" fullWidth>
                  {isAr ? "تواصل مع المبيعات" : "Contact Sales Team"}
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-slate-400 pt-4">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {isAr ? "بدون رسوم إعداد خفية" : "No hidden setup fees"}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {isAr ? "إعداد مخصص لبيئة شركتك" : "Custom tenant onboarding"}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {isAr ? "دعم فني مخصص 24/7" : "Dedicated 24/7 SLA"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
