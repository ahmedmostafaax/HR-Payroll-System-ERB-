"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ShieldCheck, Lock, History, UserCheck, Key, Eye } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Security() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const rolesList = [
    { role: "SUPER-ADMIN", color: "text-red-400 bg-red-500/10 border-red-500/20", descEn: "Full system administration, tenant config, & global override.", descAr: "إدارة كاملة وإعدادات شاملة لكل المؤسسة والنظام." },
    { role: "ADMIN", color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20", descEn: "Manage employees, departments, contracts, & approval workflows.", descAr: "إدارة الموظفين والأقسام والعقود ودورات الاعتماد." },
    { role: "HR", color: "text-sky-400 bg-sky-500/10 border-sky-500/20", descEn: "Attendance rules, leave management, shifts, & document vault.", descAr: "الحضور، الإجازات، الورديات، والمستندات الرسمية." },
    { role: "ACCOUNTING", color: "text-purple-400 bg-purple-500/10 border-purple-500/20", descEn: "Chart of Accounts, journal entry posting, & payroll approval.", descAr: "شجرة الحسابات، اعتماد وتصفية الرواتب، والقيود." },
    { role: "EMPLOYEE", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", descEn: "Self-service requests, personal contract, & payslip downloads.", descAr: "تقديم الطلبات، استعراض العقد، وتحميل الكشوفات." }
  ];

  return (
    <section id="security" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "الأمان والحوكمة" : "ENTERPRISE RBAC & SECURITY"}
          badgeVariant="emerald"
          title={isAr ? "صلاحيات الوصول وحماية" : "Granular RBAC Access &"}
          titleGradient={isAr ? "البيانات بالمؤسسة" : "Audit Trail Engine"}
          subtitle={isAr
            ? "حماية دقيقة لبيانات شركتك عبر نظام RBAC خماسي المستويات، وتتبع لحظي لكل عملية عبر سجلات التدقيق."
            : "Protect sensitive corporate payroll data with 5-tier role-based access control and detailed user audit logging."}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Roles List */}
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Key className="w-5 h-5 text-indigo-400" />
              {isAr ? "أدوار المستخدِمين المعتمدة (RBAC Roles):" : "System RBAC Roles:"}
            </h3>

            <div className="space-y-3">
              {rolesList.map((item, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: idx * 0.1 }}
                  className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 flex items-center justify-between gap-4"
                >
                  <span className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border ${item.color}`}>
                    {item.role}
                  </span>
                  <p className="text-xs text-slate-300 text-end flex-1">
                    {isAr ? item.descAr : item.descEn}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right Audit Trail Preview */}
          <div className="lg:col-span-5">
            <Card gradient className="border-emerald-500/20 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <History className="w-4 h-4 text-emerald-400" />
                  <span>{isAr ? "سجل التدقيق والمراجعة (Audit Log)" : "Live Audit Trail Feed"}</span>
                </div>
                <Badge variant="emerald">Audit 24/7</Badge>
              </div>

              <div className="space-y-2.5 text-xs font-mono">
                <div className="p-3 rounded-xl bg-slate-950 border border-white/5 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-emerald-400 font-bold">PAYROLL_RUN_APPROVED</span>
                    <span className="text-slate-500">14:32:05</span>
                  </div>
                  <div className="text-slate-300 text-[10px]">User: tariq_fin (ACCOUNTING) • Batch July 2026</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-white/5 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-indigo-400 font-bold">CONTRACT_CREATED</span>
                    <span className="text-slate-500">11:15:22</span>
                  </div>
                  <div className="text-slate-300 text-[10px]">User: mona_hr (HR) • EMP-114 Contract</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-white/5 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-purple-400 font-bold">JOURNAL_ENTRY_POSTED</span>
                    <span className="text-slate-500">09:40:10</span>
                  </div>
                  <div className="text-slate-300 text-[10px]">System Event • Auto JV-2026-079 Created</div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
