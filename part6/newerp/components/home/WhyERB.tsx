"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ShieldCheck, Cpu, ArrowRight, Zap, CheckCircle2 } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export function WhyERB() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const reasons = isAr ? [
    { title: "دقة متناهية 0% خطأ", desc: "خوارزمية معالجة تضمن صحة الرواتب والاستقطاعات والضرائب والتأمينات." },
    { title: "ترحيل محاسبي فوري", desc: "قيود يومية متوازنة وموجهة تلقائياً في شجرة الحسابات فور الاعتماد." },
    { title: "صلاحيات RBAC وحوكمة", desc: "أدوار خماسية محكمة مع سجل تدقيق يوثق كل إضافة وتعديل بالثانية." },
    { title: "دعم المؤسسات والتكتلات", desc: "إدارة فروع وشركات متعددة تحت بيئة سحابية موحدة ومجمّعة." }
  ] : [
    { title: "Zero-Error Precision", desc: "Automated engine guaranteeing flawless gross-to-net tax & insurance compliance." },
    { title: "Real-time GL Posting", desc: "Balanced double-entry journal entries posted directly to Chart of Accounts." },
    { title: "Enterprise Governance", desc: "5-tier RBAC role permissions backed by 24/7 immutable audit logging." },
    { title: "Multi-Tenant Consolidated", desc: "Manage multi-branch & multi-company entities under one cloud platform." }
  ];

  return (
    <section className="py-20 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "لماذا ERB CLOUD؟" : "WHY ERB CLOUD"}
          badgeVariant="emerald"
          title={isAr ? "لماذا تختار المنصة الأسرع في" : "Designed for Enterprise Scale &"}
          titleGradient={isAr ? "إدارة المؤسسات والرواتب؟" : "Financial Precision"}
          subtitle={isAr
            ? "الخيارات التقنية والهندسية التي تجعل ERB Cloud الأفضل أداءً وثباتاً للمؤسسات."
            : "Core architectural pillars that set ERB Cloud apart from legacy HR software."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {reasons.map((item, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
            >
              <Card gradient className="h-full space-y-3 border-emerald-500/20">
                <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 w-fit">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h4 className="text-base font-bold text-white">{item.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed font-normal">{item.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link href={`/${locale}/solutions`}>
            <Button variant="primary" size="lg" iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />}>
              {isAr ? "استكشف كافة الحلول المؤسسية" : "Explore All Business Solutions"}
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
