"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { Calendar, CheckCircle2, Rocket, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Timeline() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const timelineSteps = isAr ? [
    { year: "2024", title: "تأسيس البنية التحتية", desc: "تأسيس المحرك الأساسي وبناء جداول Sequelize الـ 31 المخصصة لقواعد البيانات." },
    { year: "2025", title: "إطلاق محرك الرواتب 1.0", desc: "أتمتة حساب صافي الراتب مع الاستقطاعات الضريبية والتأمينات والسُلف." },
    { year: "2026", title: "إطلاق ERB Cloud 2.0 المتكامل", desc: "الربط الآلي المباشر بين الموارد البشرية ودفتر الاستاد العام وإصدار النسخة السحابية." }
  ] : [
    { year: "2024", title: "Core Infrastructure & Schema", desc: "Engineered 31 PostgreSQL relational models & Node/Sequelize architecture." },
    { year: "2025", title: "Payroll Engine 1.0 Launch", desc: "Automated Gross-to-Net computations with tax bracket and insurance compliance." },
    { year: "2026", title: "ERB Cloud 2.0 Unified Platform", desc: "Direct real-time General Ledger posting, multi-branch RBAC, and cloud SaaS rollout." }
  ];

  return (
    <div className="space-y-8">
      <div className="text-center space-y-2">
        <Badge variant="purple" icon={<Sparkles className="w-3.5 h-3.5" />}>
          {isAr ? "مسيرة التطوير والنمو" : "OUR JOURNEY & MILESTONES"}
        </Badge>
        <h3 className="text-2xl font-bold text-white">
          {isAr ? "محطات في طريق الابتكار" : "Company Evolution Timeline"}
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
        {timelineSteps.map((step, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: idx * 0.1 }}
          >
            <Card gradient className="h-full space-y-3 border-purple-500/20">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-extrabold text-gradient-primary font-mono">{step.year}</span>
                <Badge variant="outline">{isAr ? "مرحلة مكتملة" : "Milestone"}</Badge>
              </div>
              <h4 className="text-lg font-bold text-white">{step.title}</h4>
              <p className="text-xs text-slate-400 leading-relaxed font-normal">{step.desc}</p>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
