"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { Calculator, ShieldAlert, DollarSign, FileCheck, Sparkles, TrendingUp, CheckCircle2 } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function PayrollEngine() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const payrollPillars = isAr ? [
    { title: "حساب الراتب الإجمالي والصافي", desc: "معادلات برمجية دقيقة تجمع الراتب الأساسي والبدلات وتطرح الاستقطاعات." },
    { title: "التأمينات الاجتماعية والضرائب", desc: "التزام كامل بجدولة شرائح الضرائب ونسب التأمينات الاجتماعية المقررة." },
    { title: "خصم أقساط السُلف والقروض", desc: "خصم تلقائي من الراتب لمستحقات وأقساط السُلف المفتوحة والمكتملة." },
    { title: "المكافآت والبدلات الاستثنائية", desc: "إدراج المكافآت الفورية أو المؤجلة بسهولة واعتمادها من الإدارة." },
    { title: "كشوفات الرواتب وقفل الدورة", desc: "تجميد الدورة الشهرية، إرسال إشعارات للموظفين، وحظر أي تعديل رادع." }
  ] : [
    { title: "Automated Gross-to-Net Math", desc: "Flawless computation adding base salary & allowances while deducting insurance & penalties." },
    { title: "Tax & Insurance Compliance", desc: "Configurable percentage & tiered tax bracket compliance for local laws." },
    { title: "Automated Loan Deductions", desc: "Seamless deduction of active loan installments synced with payroll summary." },
    { title: "Bonuses & Allowances Sync", desc: "Incorporate instant or deferred bonuses directly with custom allowance types." },
    { title: "Batch Lock & Payslip Issuance", desc: "Freeze payroll run batch, issue PDF payslips, and lock period against edits." }
  ];

  return (
    <section id="payroll" className="py-24 relative overflow-hidden bg-slate-950/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "محرك الرواتب والتعويضات" : "PAYROLL ENGINE"}
          badgeVariant="amber"
          title={isAr ? "تصفية الرواتب بدقة متناهية و" : "Precision Payroll &"}
          titleGradient={isAr ? "بدون خطأ واحد" : "Zero-Error Computation"}
          subtitle={isAr
            ? "يقوم محرك الرواتب بتجميع بيانات الشهر تلقائياً من الحضور، الغياب، الإجازات، السُلف، والبدلات لحساب صافي الراتب بدقة دقيقة."
            : "Consolidate attendance logs, leave balances, active loan schedules, and bonuses into zero-error monthly payroll runs."}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Feature Pillars */}
          <div className="lg:col-span-6 space-y-4">
            {payrollPillars.map((pillar, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 hover:border-amber-500/30 transition-all flex items-start gap-4"
              >
                <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white mb-1">{pillar.title}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{pillar.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Right Visual Payroll Card */}
          <div className="lg:col-span-6">
            <Card gradient className="border-amber-500/20 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    <Calculator className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-white">
                      {isAr ? "معادلة صافي الراتب" : "Net Salary Formula"}
                    </h4>
                    <span className="text-xs text-amber-400 font-semibold">
                      {isAr ? "خوارزمية معالجة فورية" : "Instant Batch Processing"}
                    </span>
                  </div>
                </div>
                <Badge variant="amber">v2.0 Engine</Badge>
              </div>

              {/* Formula Visual Box */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-3 text-xs font-mono">
                <div className="text-emerald-400 font-bold flex justify-between">
                  <span>+ Base Salary + Allowances + Overtime + Bonuses</span>
                  <span>Gross Earnings</span>
                </div>
                <div className="text-amber-400 font-bold flex justify-between pt-2 border-t border-white/10">
                  <span>- Social Insurance - Taxes - Absences - Delays - Loan Installments</span>
                  <span>Deductions</span>
                </div>
                <div className="text-white text-sm font-extrabold flex justify-between pt-3 border-t border-white/20 bg-amber-500/10 p-3 rounded-xl">
                  <span>= Net Payable Salary</span>
                  <span className="text-gradient-primary">Net Transfer Amount</span>
                </div>
              </div>

              <div className="pt-2 text-center text-xs text-slate-400">
                {isAr
                  ? "فور اعتماد الدورة، يتم توليد قيد يومية متوازن تلقائياً وترحيله لدفتر الاستاد العام."
                  : "Upon approval, a balanced Journal Entry is auto-generated and posted to the General Ledger."}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
