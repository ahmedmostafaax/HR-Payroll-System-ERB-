"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ShieldCheck, Target, Eye, Cpu, CheckCircle } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";

export function About() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const visionPoints = isAr ? [
    "أتمتة شاملة ودقيقة لمسير الرواتب دون أي تدخل يدوي قابل للخطأ.",
    "ربط فوري ولحظي بين حركات الموارد البشرية والقيود المحاسبية بالشركة.",
    "حوكمة صارمة لحماية البيانات وتحديد الصلاحيات الدقيقة وسجلات التدقيق.",
    "تجربة مستخدم راقية وسريعة على كافة الهواتف والأجهزة المكتبية."
  ] : [
    "Zero-error automated payroll calculation matching local compliance.",
    "Instant, real-time posting of HR operations into General Ledger accounts.",
    "Strict governance with multi-tenant RBAC permissions and audit logs.",
    "Ultra-fast modern SaaS user experience designed for Web & Mobile."
  ];

  return (
    <section id="about" className="py-24 relative overflow-hidden bg-slate-950/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "قصة ورؤية المنصة" : "ABOUT ERB CLOUD"}
          badgeVariant="purple"
          title={isAr ? "إعادة تعريف إدارة الموارد البشرية و" : "Redefining Enterprise HR &"}
          titleGradient={isAr ? "المحاسبة السحابية" : "Cloud Accounting"}
          subtitle={isAr
            ? "تم بناء ERB Cloud لتمكين الشركات القابضة والمؤسسات من إدارة طاقم عملهم بدقة متناهية، وسرعة فائقة في تصفية الرواتب وربط دفتر الاستاد العام."
            : "Engineered from the ground up to solve the friction between HR management and corporate financial ledgers."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Mission Card */}
          <Card gradient className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-2xl font-bold text-white">
              {isAr ? "مهمتنا الأساسية" : "Our Core Mission"}
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              {isAr
                ? "تزويد المؤسسات بنظام إداري ومالي متكامل يقضي تماماً على أخطاء حساب الرواتب، ويربط بين الحضور والإجازات والسُلف والقيود المحاسبية تلقائياً بحسب القوانين والشرائح الضريبية."
                : "Empower modern enterprises with an automated, zero-error HR and financial infrastructure that bridges staff attendance, loan installments, and automated General Ledger accounting."}
            </p>
          </Card>

          {/* Vision Card */}
          <Card gradient className="space-y-4 border-purple-500/20">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center border border-purple-500/30">
              <Eye className="w-6 h-6" />
            </div>
            <h3 className="text-2xl font-bold text-white">
              {isAr ? "رؤيتنا للمؤسسات" : "Our Strategic Vision"}
            </h3>
            <div className="space-y-2.5 pt-2">
              {visionPoints.map((pt, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-slate-300">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
