"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { Check, Sparkles, ArrowRight, Zap } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PRICING_PLANS } from "@/lib/constants/landingData";

export function Pricing() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [isAnnual, setIsAnnual] = useState(true);

  return (
    <section id="pricing" className="py-24 relative overflow-hidden bg-slate-950/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "خطط الأسعار" : "FLEXIBLE PRICING PLANNERS"}
          badgeVariant="primary"
          title={isAr ? "خطط شفافة ومناسبة لكل" : "Transparent Pricing for"}
          titleGradient={isAr ? "أحجام المؤسسات" : "Every Scale Enterprise"}
          subtitle={isAr
            ? "اختر الخطة المناسبة لحجم فريقك وابدأ تجربة المنصة مجاناً دون أي التزام."
            : "Choose the plan that fits your workforce. Save 20% when billed annually."}
        />

        {/* Monthly / Annual Billing Toggle */}
        <div className="flex justify-center mb-12">
          <div className="p-1.5 rounded-full bg-slate-900 border border-white/10 flex items-center gap-2 text-xs font-semibold">
            <button
              onClick={() => setIsAnnual(false)}
              className={`px-4 py-2 rounded-full transition-all cursor-pointer ${
                !isAnnual ? "bg-indigo-600 text-white shadow-md" : "text-slate-400 hover:text-white"
              }`}
            >
              {isAr ? "دفع شهري" : "Monthly Billing"}
            </button>
            <button
              onClick={() => setIsAnnual(true)}
              className={`px-4 py-2 rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                isAnnual ? "bg-indigo-600 text-white shadow-md" : "text-slate-400 hover:text-white"
              }`}
            >
              <span>{isAr ? "دفع سنوي" : "Annual Billing"}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px]">
                {isAr ? "وفر 20%" : "Save 20%"}
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {PRICING_PLANS.map((plan, idx) => {
            const price = isAnnual ? plan.annualPrice : plan.monthlyPrice;

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
              >
                <Card
                  gradient={plan.isPopular}
                  className={`h-full flex flex-col justify-between space-y-6 ${
                    plan.isPopular
                      ? "border-indigo-500/50 bg-indigo-950/20 shadow-[0_0_40px_rgba(99,102,241,0.25)]"
                      : ""
                  }`}
                >
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-bold text-white">
                        {isAr ? plan.nameAr : plan.nameEn}
                      </h3>
                      {plan.isPopular && (
                        <Badge variant="primary" icon={<Sparkles className="w-3 h-3" />}>
                          {isAr ? plan.badgeAr : plan.badgeEn}
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed">
                      {isAr ? plan.taglineAr : plan.taglineEn}
                    </p>

                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold text-white font-mono">${price}</span>
                      <span className="text-xs text-slate-400">/{isAr ? "شهرياً" : "per mo"}</span>
                    </div>

                    <div className="pt-4 border-t border-white/10 space-y-3">
                      <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        {isAr ? "الميزات المُضمنة:" : "What's Included:"}
                      </h5>
                      <ul className="space-y-2.5 text-xs text-slate-300">
                        {(isAr ? plan.featuresAr : plan.featuresEn).map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-center gap-2.5">
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-4">
                    <Link href={`/${locale}/demo`}>
                      <Button
                        variant={plan.isPopular ? "primary" : "outline"}
                        fullWidth
                        size="md"
                        iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />}
                      >
                        {isAr ? plan.ctaAr : plan.ctaEn}
                      </Button>
                    </Link>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
