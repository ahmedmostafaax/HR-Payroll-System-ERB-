"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { WORKFLOW_STEPS } from "@/lib/constants/landingData";
import { Badge } from "@/components/ui/Badge";

export function Workflow() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section id="workflow" className="py-24 relative overflow-hidden bg-slate-950/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "دورة العمل المؤتمتة" : "AUTOMATED WORKFLOW TIMELINE"}
          badgeVariant="emerald"
          title={isAr ? "كيف تتدفق البيانات من الحضور إلى" : "End-to-End Automated"}
          titleGradient={isAr ? "التقارير المالية والقيود" : "Payroll & Accounting Flow"}
          subtitle={isAr
            ? "تسلسل آلي متكامل يربط حركة الحضور والإجازات والسُلف بالمحرك حتى صدور القيود والتقارير بدون تدخل يدوي."
            : "Follow the automated data lifecycle from daily attendance check-ins to General Ledger journal entry posting."}
        />

        {/* Workflow Timeline Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {WORKFLOW_STEPS.map((step, idx) => {
            const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[step.iconName] || Icons.Zap;

            return (
              <motion.div
                key={step.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="relative group"
              >
                <div className="h-full p-6 rounded-2xl bg-slate-900/60 border border-white/10 group-hover:border-indigo-500/50 group-hover:shadow-[0_0_30px_rgba(99,102,241,0.15)] transition-all flex flex-col justify-between">
                  <div>
                    {/* Top Row */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 font-bold flex items-center justify-center text-sm border border-indigo-500/30 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                        <IconComp className="w-5 h-5" />
                      </div>
                      <Badge variant="outline">{isAr ? step.badgeAr : step.badgeEn}</Badge>
                    </div>

                    {/* Step Title & Desc */}
                    <h4 className="text-base font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">
                      {isAr ? step.titleAr : step.titleEn}
                    </h4>

                    <p className="text-xs text-slate-400 leading-relaxed font-normal">
                      {isAr ? step.descAr : step.descEn}
                    </p>
                  </div>

                  {/* Flow Arrow Indicator */}
                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-end text-slate-500 group-hover:text-indigo-400 transition-colors">
                      <span className="text-[10px] uppercase font-bold tracking-wider me-1">Next Step</span>
                      <Icons.ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
