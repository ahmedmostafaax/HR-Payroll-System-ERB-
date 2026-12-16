"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { UserCheck, Smartphone, FileText, CalendarCheck, Bell, ShieldCheck } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function EmployeePortal() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const portalHighlights = isAr ? [
    "تقديم طلبات الإجازات ومتابعة حالة الاعتماد لحظياً.",
    "تقديم طلبات السُلف والقروض والاطلاع على جدولة الأقساط.",
    "تحميل كشوف الرواتب PDF الرسمية الخاصة بكل شهر.",
    "متابعة سجل الحضور اليومي والتأخيرات وساعات الإضافي.",
    "إشعارات فورية عبر التطبيق والبريد الإلكتروني بكل حركة."
  ] : [
    "One-tap leave request submission with real-time approval status.",
    "Apply for loans & advances with live installment repayment schedule.",
    "Download official monthly PDF payslips anytime, anywhere.",
    "Inspect daily attendance, grace period logs, and overtime hours.",
    "Instant in-app and email push notifications for all manager updates."
  ];

  return (
    <section id="portal" className="py-24 relative overflow-hidden bg-slate-950/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "بوابة الخدمة الذاتية" : "EMPLOYEE SELF-SERVICE"}
          badgeVariant="emerald"
          title={isAr ? "تمكين الموظفين عبر بوابة" : "Empower Staff with Direct"}
          titleGradient={isAr ? "ذكية ومريحة" : "Self-Service Portal"}
          subtitle={isAr
            ? "بوابة مخصصة تتيح لكل موظف متابعة عقده، مستنداته، تقديم الطلبات، وتحميل كشوف الرواتب في ثوانٍ."
            : "Give your workforce direct mobile & web access to request leaves, inspect loans, download payslips, and check attendance."}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Description Card */}
          <div className="lg:col-span-6 space-y-6">
            <Card gradient className="border-emerald-500/20 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Smartphone className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-white">
                  {isAr ? "تجربة موظف سلسة ومباشرة" : "Seamless Staff Mobile Experience"}
                </h3>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed">
                {isAr
                  ? "تضمن بوابة الموظف الشفافية الكاملة وتوفر ساعات عمل طاقم الـ HR من خلال استقبال الطلبات والمستندات إلكترونياً."
                  : "Drastically reduce HR overhead by enabling staff to manage their own request workflows with instant status updates."}
              </p>
            </Card>

            <div className="space-y-3">
              {portalHighlights.map((hl, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: idx * 0.1 }}
                  className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-3"
                >
                  <CalendarCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{hl}</span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right Mobile UI Frame Preview */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto w-full max-w-sm">
              <div className="absolute -inset-1 rounded-[40px] bg-gradient-to-r from-emerald-500 to-indigo-500 opacity-20 blur-xl animate-pulse-slow" />
              <div className="relative rounded-[36px] bg-slate-950 border-4 border-slate-800 p-4 shadow-2xl space-y-4">
                {/* Mobile Top Notch */}
                <div className="w-28 h-4 bg-slate-800 rounded-full mx-auto mb-2" />

                {/* Mobile Header Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white space-y-2 shadow-lg">
                  <div className="flex justify-between items-center text-xs opacity-90">
                    <span>Welcome back</span>
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="text-lg font-bold">Ahmed Al-Mansoor</div>
                  <div className="text-[11px] opacity-80">Senior Software Engineer • Tech Dept</div>
                </div>

                {/* Mobile Quick Action Buttons */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 text-center space-y-1">
                    <FileText className="w-5 h-5 text-indigo-400 mx-auto" />
                    <span className="text-white block font-semibold">July Payslip</span>
                    <span className="text-[10px] text-emerald-400 font-mono">$4,570.00</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-white/10 text-center space-y-1">
                    <CalendarCheck className="w-5 h-5 text-purple-400 mx-auto" />
                    <span className="text-white block font-semibold">Leave Balance</span>
                    <span className="text-[10px] text-purple-400 font-mono">18.5 Days</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
