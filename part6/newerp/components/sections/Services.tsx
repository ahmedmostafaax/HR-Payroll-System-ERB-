"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { Users, Clock, Calculator, BookOpen, UserCheck, ShieldCheck, ArrowRight } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Services() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const servicesList = [
    { icon: Users, titleEn: "HR & Employee Lifecycle", titleAr: "إدارة الموارد البشرية والعقود", descEn: "Centralized employee profiles, 360 records, digital document vault, and contract allowances.", descAr: "سجلات رقمية مركزية 360 درجة للموظفين، عقود العمل، والبدلات المخصصة." },
    { icon: Clock, titleEn: "Attendance & Shift Management", titleAr: "إدارة الحضور والورديات والفرص", descEn: "QR code check-ins, multi-shifts, flexible grace minutes, late hours tracking, and overtime rules.", descAr: "حضور عبر QR، ورديات متعددة، دقائق سماح مرنة، وتتبع آلي للتأخير والإضافي." },
    { icon: Calculator, titleEn: "Automated Payroll Engine", titleAr: "محرك حساب الرواتب والضرائب", descEn: "Zero-error Gross-to-Net payroll calculations with social insurance, tax brackets, and loans.", descAr: "حساب آلي كامل للراتب الإجمالي والصافي مع الخصومات والضرائب والسُلف." },
    { icon: BookOpen, titleEn: "General Ledger & Accounting", titleAr: "دفتر الاستاد والقيود التلقائية", descEn: "Automatic double-entry balanced journal entry posting directly to your Chart of Accounts.", descAr: "توليد قيود يومية متوازنة وتسكينها تلقائياً في دليل الحسابات المعتمد." },
    { icon: UserCheck, titleEn: "Employee Self-Service Portal", titleAr: "بوابة الخدمة الذاتية للموظفين", descEn: "Web & Mobile self-service for staff to request leaves, loans, check attendance, and download payslips.", descAr: "تقديم الطلبات، متابعة الأرصدة، وتحميل كشوف الرواتب PDF في ثوانٍ." },
    { icon: ShieldCheck, titleEn: "Enterprise Security & RBAC", titleAr: "الأمان والصلاحيات وسجلات التدقيق", descEn: "5-tier role-based access control (Super-Admin, Admin, HR, Accounting, Employee) with 24/7 audit logs.", descAr: "صلاحيات خماسية المستويات وسجل تدقيق شامل ومؤرخ بالثانية لكل حركة." }
  ];

  return (
    <section id="services" className="py-24 relative overflow-hidden bg-slate-950/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "خدمات المؤسسات" : "ENTERPRISE SERVICES"}
          badgeVariant="primary"
          title={isAr ? "خدمات سحابية متكاملة لجميع" : "Full Suite of Managed"}
          titleGradient={isAr ? "اقسام وإدارات شركتك" : "SaaS HR & Accounting Services"}
          subtitle={isAr
            ? "يقدم ERB Cloud منظومة متكاملة من الخدمات التقنية والإدارية الموجهة للشركات المتوسطة والكبيرة."
            : "Everything your enterprise needs to automate workforce administration and financial ledger sync."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {servicesList.map((srv, idx) => {
            const IconComponent = srv.icon;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
              >
                <Card gradient className="h-full group hover:border-indigo-500/40">
                  <div className="p-3.5 rounded-2xl bg-indigo-500/20 text-indigo-400 w-fit mb-6 border border-indigo-500/30 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                    <IconComponent className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3 group-hover:text-indigo-300 transition-colors">
                    {isAr ? srv.titleAr : srv.titleEn}
                  </h3>
                  <p className="text-slate-400 text-sm leading-relaxed font-normal">
                    {isAr ? srv.descAr : srv.descEn}
                  </p>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
