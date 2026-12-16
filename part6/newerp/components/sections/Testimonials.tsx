"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { Quote, Star, TrendingUp, Building2 } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { TESTIMONIALS_DATA } from "@/lib/constants/landingData";

export function Testimonials() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section id="testimonials" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "آراء وسجلات النجاح" : "ENTERPRISE TESTIMONIALS"}
          badgeVariant="purple"
          title={isAr ? "ماذا يقول قادة الموارد البشرية و" : "Trusted by Enterprise HR &"}
          titleGradient={isAr ? "المدراء الماليون؟" : "Finance Leaders"}
          subtitle={isAr
            ? "استمع لتجارب عملائنا من قادة الموارد البشرية والمالية في كبرى الشركات القابضة والمؤسسات."
            : "Discover how industry leaders transformed their HR operations & payroll accounting with ERB Cloud."}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {TESTIMONIALS_DATA.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
            >
              <Card gradient className="h-full flex flex-col justify-between space-y-6 border-purple-500/20">
                <div className="space-y-4">
                  {/* Top Quote & Rating */}
                  <div className="flex items-center justify-between">
                    <Quote className="w-8 h-8 text-indigo-400 opacity-60" />
                    <div className="flex text-amber-400 gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-amber-400" />
                      ))}
                    </div>
                  </div>

                  <p className="text-slate-300 text-sm leading-relaxed font-normal italic">
                    "{isAr ? item.contentAr : item.contentEn}"
                  </p>
                </div>

                {/* Bottom User Info & Metric Badge */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{isAr ? item.statsAr : item.statsEn}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <img
                      src={item.avatar}
                      alt={item.nameEn}
                      className="w-10 h-10 rounded-full object-cover border border-white/20"
                    />
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {isAr ? item.nameAr : item.nameEn}
                      </h4>
                      <p className="text-xs text-slate-400">
                        {isAr ? item.roleAr : item.roleEn} • {isAr ? item.companyAr : item.companyEn}
                      </p>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
