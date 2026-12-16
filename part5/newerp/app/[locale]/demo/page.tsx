"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Play, Key, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";

export default function DemoPage() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [selectedRole, setSelectedRole] = useState<"admin" | "hr" | "accounting" | "employee">("admin");

  const demoRoleData = {
    admin: {
      roleTitle: isAr ? "حساب المدير العام الفائق (SUPER-ADMIN)" : "Super-Admin Workspace",
      email: "admin@erbcloud.io",
      pass: "demo123456",
      desc: isAr ? "تحكم شامل في جميع الشركات والفروع والإعدادات الحساسة وسجلات التدقيق." : "Complete system control across all tenants, branches, RBAC roles, and audit feeds."
    },
    hr: {
      roleTitle: isAr ? "حساب مدير الموارد البشرية (HR Manager)" : "HR Manager Workspace",
      email: "hr.manager@erbcloud.io",
      pass: "demo123456",
      desc: isAr ? "إدارة عقود الموظفين، الحضور عبر QR، الورديات، والإجازات." : "Manage employee profiles, digital contracts, QR attendance, and leave approvals."
    },
    accounting: {
      roleTitle: isAr ? "حساب المدير المالي والمحاسب (Accounting)" : "Financial Accountant Workspace",
      email: "accounting@erbcloud.io",
      pass: "demo123456",
      desc: isAr ? "اعتماد الرواتب، متابعة شجرة الحسابات، وترحيل قيود اليومية تلقائياً." : "Approve payroll batch runs, inspect Chart of Accounts, and verify auto GL entries."
    },
    employee: {
      roleTitle: isAr ? "حساب الخدمة الذاتية للموظف (Employee Portal)" : "Employee Self-Service",
      email: "employee@erbcloud.io",
      pass: "demo123456",
      desc: isAr ? "تقديم طلبات الإجازات والسُلف، متابعة الحضور، وتحميل كشوف الرواتب PDF." : "Submit leave/loan requests, inspect personal attendance, and download PDF payslips."
    }
  };

  const activeDemo = demoRoleData[selectedRole];

  return (
    <main className="min-h-screen bg-slate-950 text-white pt-24 pb-20">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "بيئة العرض التفاعلي" : "INTERACTIVE DEMO PREVIEW"}
          badgeVariant="emerald"
          title={isAr ? "جرب منصة ERB Cloud" : "Experience ERB Cloud Live"}
          titleGradient={isAr ? "مباشرة الآن" : "Sandbox Demo Workspace"}
          subtitle={isAr
            ? "اختر الدور التجريبي الذي تود استكشافه واستخدم بيانات الدخول المجانية للتنقل داخل المنصة."
            : "Select a demo role below to explore live features, payroll runs, and auto journal entry postings."}
        />

        <div className="max-w-4xl mx-auto space-y-8">
          {/* Role Selector Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: "admin", label: isAr ? "مدير فائق" : "Super Admin" },
              { key: "hr", label: isAr ? "مدير HR" : "HR Manager" },
              { key: "accounting", label: isAr ? "محاسب مالي" : "Accountant" },
              { key: "employee", label: isAr ? "بوابة موظف" : "Employee" }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setSelectedRole(tab.key as any)}
                className={`p-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                  selectedRole === tab.key
                    ? "bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/30"
                    : "bg-slate-900/60 border-white/10 text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Demo Login Specs Card */}
          <Card gradient className="border-indigo-500/40 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <Key className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">{activeDemo.roleTitle}</h3>
                  <span className="text-xs text-indigo-400 font-semibold">Live Sandbox Credentials</span>
                </div>
              </div>
              <Badge variant="emerald">Instant Access</Badge>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{activeDemo.desc}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-950 border border-white/10 text-xs font-mono">
              <div>
                <span className="text-slate-500 block mb-1">Demo Identifier</span>
                <span className="text-emerald-400 font-bold text-sm">{activeDemo.email}</span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">Demo Password</span>
                <span className="text-indigo-400 font-bold text-sm">{activeDemo.pass}</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center gap-4">
              <Button href={`/${locale}/login`} variant="primary" size="lg" iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />} className="w-full sm:w-auto">
                {isAr ? "الانتقال لصفحة تسجيل الدخول" : "Proceed to Live Demo Login"}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Footer />
    </main>
  );
}
