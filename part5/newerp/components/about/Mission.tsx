"use client";

import React from "react";
import { useLocale } from "next-intl";
import { Target, Eye, Heart, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/Card";

export function Mission() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const coreValues = isAr ? [
    { title: "الدقة الهندسية والمالية", desc: "صفر أخطاء في احتساب الرواتب والضرائب والتأمينات." },
    { title: "الأمان والحوكمة الشديدة", desc: "تشفير كامل وسجل تدقيق مؤرخ بالثانية لكل حركة بالنظام." },
    { title: "الابتكار وتسهيل العمل", desc: "واجهات سريعة وعصرية تلغي التعقيد المعاملاتي الورقي." },
    { title: "الالتزام والقيمة للعميل", desc: "دعم مخصص واتفاقية مستوى خدمة 99.99% SLA." }
  ] : [
    { title: "Financial & Engineering Precision", desc: "Zero-error gross-to-net computation matching local regulations." },
    { title: "Immutable Governance & Security", desc: "ACID transactions with full 24/7 user audit logging." },
    { title: "Product Elegance & Speed", desc: "Ultra-fast modern SaaS interfaces that eliminate paper friction." },
    { title: "Customer Commitment & SLA", desc: "Dedicated enterprise onboarding and 99.99% uptime guarantee." }
  ];

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card gradient className="space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
            <Target className="w-6 h-6" />
          </div>
          <h3 className="text-2xl font-bold text-white">
            {isAr ? "رسالتنا ورؤيتنا" : "Our Core Mission"}
          </h3>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? "تزويد الشركات والمؤسسات ببيئة سحابية متطورة تلغي الفجوة بين إدارة الموارد البشرية والمحاسبة المالية، وتضمن معالجة دقيقة 100% لمسير الرواتب وترحيل القيود التلقائي."
              : "To equip modern enterprises with an automated, zero-error HR and financial infrastructure that bridges staff management and corporate General Ledger accounting."}
          </p>
        </Card>

        <Card gradient className="space-y-4 border-purple-500/20">
          <div className="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center border border-purple-500/30">
            <Eye className="w-6 h-6" />
          </div>
          <h3 className="text-2xl font-bold text-white">
            {isAr ? "لماذا قمنا ببناء ERB Cloud؟" : "Why We Built ERB Cloud"}
          </h3>
          <p className="text-slate-300 text-sm leading-relaxed">
            {isAr
              ? "لاحظنا أن معظم برامج الموارد البشرية منفصلة عن المحاسبة، مما يجبر الفرق المالية على قضاء عشرات الساعات شهرياً في كتابة القيود يدوياً. قمنا ببناء ERB Cloud لحل هذه المشكلة جذرياً."
              : "We observed that traditional HR software is disconnected from corporate accounting, forcing finance teams to spend days manually posting journal entries. ERB Cloud was built to solve this friction permanently."}
          </p>
        </Card>
      </div>

      <div className="space-y-6">
        <h3 className="text-xl font-bold text-white text-center">
          {isAr ? "قيمنا الجوهرية (Core Values)" : "Our Core Values"}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {coreValues.map((v, idx) => (
            <Card key={idx} className="space-y-2">
              <h4 className="text-base font-bold text-white">{v.title}</h4>
              <p className="text-xs text-slate-400 leading-relaxed font-normal">{v.desc}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
