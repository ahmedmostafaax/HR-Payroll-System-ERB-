"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { BookOpen, FileSpreadsheet, Lock, GitBranch, Layers, CheckCircle2 } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Accounting() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const accountingFeatures = isAr ? [
    { title: "دليل الحسابات الشجري (Chart of Accounts)", desc: "هيكلية محاسبية مرنة تصنف الأصول والخصوم والمصروفات والإيرادات برغبة التكويد." },
    { title: "قيود اليومية التلقائية (Journal Entries)", desc: "توليد قيود مزدوجة متوازنة تلقائياً (مدين ودائن) للرواتب والسُلف والمكافآت." },
    { title: "حظر وإغلاق الفترات المالية (Accounting Periods)", desc: "تحكم دقيق في فتح وإغلاق الأشهر المالية لحماية القيود المعتمدة من التعديل." },
    { title: "تعدد الشركات والفروع (Multi-Company / Branch)", desc: "إدارة قيود وفروع مؤسسية متعددة تحت بيئة مجمّعة ومركزية." }
  ] : [
    { title: "Hierarchical Chart of Accounts", desc: "Flexible ledger tree categorizing Assets, Liabilities, Expenses, and Revenue accounts." },
    { title: "Automated Balanced Journal Entries", desc: "Auto-generate balanced double-entry (Debit & Credit) records for payroll and advances." },
    { title: "Accounting Period Open & Lock", desc: "Governance controls to open or lock monthly accounting periods against backdated edits." },
    { title: "Multi-Company & Multi-Branch", desc: "Consolidated financial ledger managing multiple corporate entities and sub-branches." }
  ];

  return (
    <section id="accounting" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "المحاسبة المالية والميزانية" : "GENERAL LEDGER ACCOUNTING"}
          badgeVariant="purple"
          title={isAr ? "تكامل محاسبي مباشر مع" : "Seamless General Ledger &"}
          titleGradient={isAr ? "دفتر الاستاد العام" : "Chart of Accounts"}
          subtitle={isAr
            ? "لا تكتفي منصة ERB Cloud بإدارة الموارد البشرية فقط، بل تصنع التوازن المالي الكامل وتولد القيود المحاسبية تلقائياً بدون إدخال يدوي."
            : "Direct integration between HR operations and your financial accounts. Automatic double-entry posting on every payroll batch run."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {accountingFeatures.map((feat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
            >
              <Card gradient className="h-full border-purple-500/20 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-2xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <Badge variant="purple">GL Core</Badge>
                </div>
                <h3 className="text-xl font-bold text-white">{feat.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{feat.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
