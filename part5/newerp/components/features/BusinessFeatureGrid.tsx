"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BUSINESS_FEATURE_CATEGORIES, BusinessCategory } from "@/lib/constants/businessFeaturesData";

export function BusinessFeatureGrid() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const categoriesFilter = [
    { id: "all", labelEn: "All Product Features", labelAr: "جميع ميزات المنتج" },
    { id: "hr-core", labelEn: "HR & Lifecycle", labelAr: "الموارد والعقود" },
    { id: "attendance", labelEn: "Attendance & Shifts", labelAr: "الحضور والورديات" },
    { id: "payroll-engine", labelEn: "Payroll & Taxes", labelAr: "الرواتب والضرائب" },
    { id: "financial-accounting", labelEn: "General Ledger", labelAr: "المحاسبة والقيود" },
    { id: "employee-portal", labelEn: "Self-Service", labelAr: "الخدمة الذاتية" },
    { id: "security-governance", labelEn: "Security & RBAC", labelAr: "الأمان والصلاحيات" },
  ];

  const filteredFeatures = activeCategory === "all"
    ? BUSINESS_FEATURE_CATEGORIES
    : BUSINESS_FEATURE_CATEGORIES.filter(c => c.id === activeCategory || (activeCategory === "hr-core" && (c.id === "hr-core" || c.id === "leave-mgmt" || c.id === "absence-mgmt")));

  return (
    <div className="space-y-12">
      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {categoriesFilter.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeCategory === cat.id
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/30"
                : "bg-slate-900/60 border border-white/10 text-slate-300 hover:text-white hover:bg-slate-900"
            }`}
          >
            {isAr ? cat.labelAr : cat.labelEn}
          </button>
        ))}
      </div>

      {/* Feature Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredFeatures.map((feat, idx) => {
          const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[feat.iconName] || Icons.Sparkles;

          return (
            <motion.div
              key={feat.id}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
            >
              <Card gradient className="h-full flex flex-col justify-between group hover:border-indigo-500/50 space-y-6">
                <div className="space-y-4">
                  {/* Top Badge & Icon */}
                  <div className="flex items-center justify-between">
                    <div className="p-3.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                      <IconComp className="w-6 h-6" />
                    </div>
                    <Badge variant="primary">
                      {isAr ? feat.badgeAr : feat.badgeEn}
                    </Badge>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors">
                    {isAr ? feat.titleAr : feat.titleEn}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed font-normal">
                    {isAr ? feat.descAr : feat.descEn}
                  </p>

                  {/* Sub-features list */}
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {isAr ? "الميزات الوظيفية الفرعية:" : "Core Capabilities:"}
                    </h5>
                    <div className="grid grid-cols-1 gap-1.5">
                      {(isAr ? feat.subFeaturesAr : feat.subFeaturesEn).slice(0, 4).map((sub, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-2 text-xs text-slate-300">
                          <Icons.CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>{sub}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Key Benefits */}
                  <div className="pt-2 space-y-1.5 bg-slate-900/60 p-3 rounded-xl border border-white/5">
                    <h5 className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                      {isAr ? "الفائدة المباشرة للمؤسسة:" : "Business Benefit:"}
                    </h5>
                    <p className="text-xs text-slate-200 font-semibold">
                      {(isAr ? feat.benefitsAr : feat.benefitsEn)[0]}
                    </p>
                  </div>
                </div>

                {/* Card Action Link */}
                <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-bold text-indigo-400 group-hover:text-indigo-300">
                  <span>{isAr ? "تعرف على القيمة الفنية" : "Explore Capability"}</span>
                  <Icons.ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform rtl:rotate-180" />
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
