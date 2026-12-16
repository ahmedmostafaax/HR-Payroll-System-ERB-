"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { TECH_STACK_DATA } from "@/lib/constants/landingData";

export function TechStack() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section id="techstack" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "التقنيات المستخدمة" : "TECHNOLOGY STACK"}
          badgeVariant="primary"
          title={isAr ? "مُبني بأحدث التقنيات و" : "Powered by Modern Enterprise"}
          titleGradient={isAr ? "أعلى المعايير العالمية" : "Stack Technologies"}
          subtitle={isAr
            ? "نستخدم أفضل التقنيات الحديثة لضمان سرعة فائقة في الواجهات، وأمان ورادعية عالية في الخوادم وقواعد البيانات."
            : "Production-ready stack built for scale, lightning fast response times, and uncompromising security."}
        />

        <div className="space-y-12">
          {TECH_STACK_DATA.map((cat, catIdx) => (
            <div key={catIdx} className="space-y-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-2 h-6 rounded-full bg-indigo-500 inline-block" />
                <span>{isAr ? cat.categoryAr : cat.categoryEn}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {cat.items.map((tech, idx) => {
                  const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[tech.icon] || Icons.Code;

                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.3, delay: idx * 0.08 }}
                    >
                      <Card className="h-full group hover:border-indigo-500/40">
                        <div className="flex items-center justify-between mb-4">
                          <div className="p-3 rounded-2xl bg-slate-800 text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                            <IconComp className="w-5 h-5" />
                          </div>
                          {tech.version && <Badge variant="outline">{tech.version}</Badge>}
                        </div>

                        <h4 className="text-lg font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">
                          {tech.name}
                        </h4>

                        <p className="text-xs text-slate-400 leading-relaxed font-normal">
                          {isAr ? tech.descAr : tech.descEn}
                        </p>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
