"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { CORE_MODULES } from "@/lib/constants/landingData";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Modules() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [selectedModule, setSelectedModule] = useState(CORE_MODULES[0].id);

  return (
    <section id="modules" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "الموديولات الرئيسية" : "CORE MODULES"}
          badgeVariant="sky"
          title={isAr ? "منظومة متكاملة تغطي كل" : "Comprehensive Enterprise"}
          titleGradient={isAr ? "احتياجات مؤسستك" : "SaaS Modules"}
          subtitle={isAr
            ? "استكشف موديولات ERB Cloud المصممة لتعمل معاً بتناغم كامل بين الموارد البشرية، الرواتب، والمحاسبة المالية."
            : "Six unified modules operating in perfect synchronization to power your entire organization."}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Tabs Selection List */}
          <div className="lg:col-span-5 space-y-3">
            {CORE_MODULES.map((module) => {
              const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[module.iconName] || Icons.Box;
              const isSelected = selectedModule === module.id;

              return (
                <button
                  key={module.id}
                  onClick={() => setSelectedModule(module.id)}
                  className={`w-full text-start p-4 rounded-2xl border transition-all duration-300 flex items-start gap-4 cursor-pointer ${
                    isSelected
                      ? "bg-slate-900 border-indigo-500/50 shadow-lg shadow-indigo-500/10"
                      : "bg-slate-900/40 border-white/5 hover:border-white/15 hover:bg-slate-900/80"
                  }`}
                >
                  <div className={`p-3 rounded-xl transition-colors ${
                    isSelected ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30" : "bg-slate-800 text-slate-400"
                  }`}>
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-base font-bold text-white mb-1">
                      {isAr ? module.titleAr : module.titleEn}
                    </h4>
                    <p className="text-xs text-slate-400 truncate">
                      {isAr ? module.subtitleAr : module.subtitleEn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Selected Module Deep-Dive View */}
          <div className="lg:col-span-7">
            {CORE_MODULES.filter(m => m.id === selectedModule).map((module) => {
              const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[module.iconName] || Icons.Box;

              return (
                <motion.div
                  key={module.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <Card gradient className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-3.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                          <IconComp className="w-7 h-7" />
                        </div>
                        <div>
                          <h3 className="text-2xl font-extrabold text-white">
                            {isAr ? module.titleAr : module.titleEn}
                          </h3>
                          <span className="text-xs text-indigo-400 font-semibold">
                            {isAr ? module.subtitleAr : module.subtitleEn}
                          </span>
                        </div>
                      </div>
                      <Badge variant="primary">{module.id.toUpperCase()}</Badge>
                    </div>

                    <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                      {isAr ? module.descAr : module.descEn}
                    </p>

                    <div className="pt-4 border-t border-white/10 space-y-3">
                      <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        {isAr ? "أبرز الميزات المُضمنة:" : "Key Sub-Features Included:"}
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(isAr ? module.featuresAr : module.featuresEn).map((feat, idx) => (
                          <div key={idx} className="p-3 rounded-xl bg-slate-900/80 border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-2.5">
                            <Icons.CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
