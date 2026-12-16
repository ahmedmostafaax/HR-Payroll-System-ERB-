"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Layers, ShieldCheck, CheckCircle2, Mail, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function Footer() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <footer className="relative bg-slate-950 text-slate-400 border-t border-white/10 pt-16 pb-12 overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 h-64 bg-indigo-600/10 blur-3xl pointer-events-none rounded-full" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link href={`/${locale}`} className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30">
                <Layers className="w-5 h-5" />
              </div>
              <span className="text-2xl font-extrabold tracking-tight text-white">
                ERB <span className="text-gradient-primary">Cloud</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
              {isAr
                ? "منظومة سحابية متكاملة للمؤسسات تجمع بين إدارة الموارد البشرية، الحضور، الإجازات، السُلف، ومعالجة الرواتب الآلية المربوطة مباشرة بدفتر الاستاد العام."
                : "Enterprise-grade SaaS HR, Payroll & Financial Accounting Platform. Streamlining workforce management, automated compliance, and real-time ledger sync."}
            </p>

            {/* System Status Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-emerald-500/30 text-xs font-semibold text-emerald-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>{isAr ? "جميع الأنظمة تعمل بكفاءة 99.99%" : "All Systems Operational 99.99% SLA"}</span>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              {isAr ? "المنتجات والموديولات" : "Platform Modules"}
            </h4>
            <ul className="space-y-2.5 text-xs font-medium">
              <li><Link href={`/${locale}/modules#hr`} className="hover:text-white transition-colors">{isAr ? "الموارد البشرية والعقود" : "HR & Contracts"}</Link></li>
              <li><Link href={`/${locale}/modules#attendance`} className="hover:text-white transition-colors">{isAr ? "الحضور والورديات" : "Attendance & Shifts"}</Link></li>
              <li><Link href={`/${locale}/modules#payroll`} className="hover:text-white transition-colors">{isAr ? "محرك الرواتب والضرائب" : "Payroll & Insurance"}</Link></li>
              <li><Link href={`/${locale}/modules#accounting`} className="hover:text-white transition-colors">{isAr ? "المحاسبة ودفتر الاستاد" : "General Ledger"}</Link></li>
              <li><Link href={`/${locale}/modules#portal`} className="hover:text-white transition-colors">{isAr ? "بوابة الخدمة الذاتية" : "Employee Portal"}</Link></li>
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              {isAr ? "الشركة والروابط" : "Company & Specs"}
            </h4>
            <ul className="space-y-2.5 text-xs font-medium">
              <li><Link href={`/${locale}/about`} className="hover:text-white transition-colors">{isAr ? "عن المنصة والرؤية" : "About & Vision"}</Link></li>
              <li><Link href={`/${locale}/services`} className="hover:text-white transition-colors">{isAr ? "خدمات المؤسسات" : "Enterprise Services"}</Link></li>
              <li><Link href={`/${locale}/pricing`} className="hover:text-white transition-colors">{isAr ? "خطط الأسعار" : "Pricing Plans"}</Link></li>
              <li><Link href={`/${locale}/faq`} className="hover:text-white transition-colors">{isAr ? "الأسئلة الشائعة" : "FAQ & Knowledge"}</Link></li>
              <li><Link href={`/${locale}/blog`} className="hover:text-white transition-colors">{isAr ? "مقالات الموارد البشرية" : "SaaS Insights & Blog"}</Link></li>
            </ul>
          </div>

          {/* Enterprise & Security */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              {isAr ? "الأمان والحوكمة" : "Security & SLA"}
            </h4>
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <span>SOC2 Type II Certified</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>ISO 27001 Compliant</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>PostgreSQL ACID Encryption</span>
              </div>

              <div className="pt-2">
                <Link href={`/${locale}/contact`}>
                  <Button variant="outline" size="sm" className="w-full text-xs">
                    {isAr ? "تواصل مع المبيعات" : "Contact Sales"}
                    <ArrowUpRight className="w-3 h-3 ms-1 rtl:rotate-90" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-slate-500">
          <div>
            © {new Date().getFullYear()} ERB Cloud Platform. {isAr ? "جميع الحقوق محفوظة." : "All rights reserved."}
          </div>
          <div className="flex items-center gap-6">
            <Link href={`/${locale}/faq`} className="hover:text-slate-300 transition-colors">
              {isAr ? "الشروط والأحكام" : "Terms & Privacy"}
            </Link>
            <Link href={`/${locale}/contact`} className="hover:text-slate-300 transition-colors">
              {isAr ? "الدعم الفني" : "Support"}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
