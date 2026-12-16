"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, 
  DollarSign, 
  Clock, 
  CheckCircle2, 
  ArrowUpRight, 
  TrendingUp, 
  FileSpreadsheet, 
  Activity, 
  ShieldAlert,
  Sparkles,
  ShieldCheck,
  Lock
} from "lucide-react";
import { useLocale } from "next-intl";

export function HeroDashboard() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [activeTab, setActiveTab] = useState<"payroll" | "attendance" | "accounting">("payroll");

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      {/* Outer Glow frame with pulsing aura */}
      <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500 opacity-30 blur-2xl animate-pulse-slow pointer-events-none" />

      {/* Floating Animated Badges */}
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="hidden md:flex absolute -top-6 -left-6 z-20 items-center gap-2.5 px-4 py-2 rounded-2xl bg-slate-900/90 border border-emerald-500/30 text-xs font-bold text-emerald-400 shadow-2xl backdrop-blur-xl"
      >
        <Sparkles className="w-4 h-4 text-emerald-400" />
        <span>{isAr ? "تم توليد قيد اليومية التلقائي #JV-2026" : "Auto GL Entry Posted #JV-2026"}</span>
      </motion.div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="hidden md:flex absolute -bottom-6 -right-6 z-20 items-center gap-2.5 px-4 py-2 rounded-2xl bg-slate-900/90 border border-indigo-500/30 text-xs font-bold text-indigo-400 shadow-2xl backdrop-blur-xl"
      >
        <Lock className="w-4 h-4 text-indigo-400" />
        <span>{isAr ? "دورة الرواتب معتمدة ومقفولة 100%" : "July Payroll 100% Locked & Paid"}</span>
      </motion.div>

      {/* Main Glass Frame */}
      <div className="relative rounded-2xl md:rounded-3xl bg-slate-950/90 border border-white/15 p-4 sm:p-6 md:p-8 shadow-2xl backdrop-blur-2xl overflow-hidden">
        {/* Browser Top Header */}
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
            <span className="ms-2 text-xs font-mono text-slate-400 hidden sm:inline-block">
              app.erbcloud.io / {activeTab}
            </span>
          </div>

          {/* Interactive Mode Tabs */}
          <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-white/10 text-xs">
            <button
              onClick={() => setActiveTab("payroll")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                activeTab === "payroll" ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/40" : "text-slate-400 hover:text-white"
              }`}
            >
              {isAr ? "محرك الرواتب" : "Payroll Engine"}
            </button>
            <button
              onClick={() => setActiveTab("attendance")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                activeTab === "attendance" ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/40" : "text-slate-400 hover:text-white"
              }`}
            >
              {isAr ? "الحضور والورديات" : "Attendance"}
            </button>
            <button
              onClick={() => setActiveTab("accounting")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                activeTab === "accounting" ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/40" : "text-slate-400 hover:text-white"
              }`}
            >
              {isAr ? "دفتر الاستاد" : "General Ledger"}
            </button>
          </div>
        </div>

        {/* Dynamic Preview Content */}
        <AnimatePresence mode="wait">
          {activeTab === "payroll" && (
            <motion.div
              key="payroll"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 hover:border-emerald-500/30 transition-all">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span>{isAr ? "إجمالي رواتب الشهر" : "Monthly Gross Payroll"}</span>
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold text-white font-mono">$142,850.00</div>
                  <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 font-semibold">
                    <TrendingUp className="w-3 h-3" />
                    <span>+4.2% vs last month</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 hover:border-amber-500/30 transition-all">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span>{isAr ? "استقطاعات التأمينات والضرائب" : "Social Insurance & Tax"}</span>
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold text-white font-mono">$18,420.50</div>
                  <div className="text-[11px] text-slate-400 mt-1 font-semibold">100% Tax Compliant</div>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 hover:border-indigo-500/30 transition-all">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span>{isAr ? "استقطاع أقساط السُلف" : "Loan Deductions"}</span>
                    <Activity className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="text-2xl font-bold text-white font-mono">$4,350.00</div>
                  <div className="text-[11px] text-indigo-400 mt-1 font-semibold">14 Installments Processed</div>
                </div>
              </div>

              {/* Live Payroll Table Preview */}
              <div className="rounded-xl border border-white/10 bg-slate-900/60 overflow-hidden">
                <div className="p-3 bg-slate-900 border-b border-white/10 flex items-center justify-between text-xs text-slate-300 font-semibold">
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    {isAr ? "تصفية رواتب شهر يوليو 2026 (دفعة معتمدة)" : "July 2026 Batch Payroll Run (Approved)"}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {isAr ? "مُعتمد ومقفول" : "Approved & Locked"}
                  </span>
                </div>

                <div className="p-4 space-y-3 font-sans text-xs">
                  {[
                    { name: "Ahmed Al-Mansoor", code: "EMP-104", base: "$4,500", overtime: "+$320", loan: "-$250", net: "$4,570.00", status: "Paid" },
                    { name: "Sara El-Sayed", code: "EMP-109", base: "$5,200", overtime: "+$150", loan: "$0", net: "$4,850.00", status: "Paid" },
                    { name: "Tariq Mahmoud", code: "EMP-112", base: "$3,800", overtime: "+$400", loan: "-$180", net: "$3,720.00", status: "Paid" }
                  ].map((row, idx) => (
                    <motion.div
                      key={idx}
                      whileHover={{ scale: 1.01, x: 2 }}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/60 border border-white/5 hover:border-indigo-500/30 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-[140px]">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white font-bold flex items-center justify-center text-xs shadow-md">
                          {row.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-white">{row.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{row.code}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-6 text-slate-300">
                        <div><span className="text-[10px] text-slate-400 block font-medium">Base</span><span className="font-mono font-semibold">{row.base}</span></div>
                        <div><span className="text-[10px] text-slate-400 block font-medium">Overtime</span><span className="text-emerald-400 font-mono font-bold">{row.overtime}</span></div>
                        <div><span className="text-[10px] text-slate-400 block font-medium">Loan</span><span className="text-amber-400 font-mono font-bold">{row.loan}</span></div>
                      </div>

                      <div className="text-end min-w-[90px]">
                        <div className="font-extrabold text-white font-mono text-sm">{row.net}</div>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {row.status}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "attendance" && (
            <motion.div
              key="attendance"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="space-y-4"
            >
              <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">{isAr ? "معدل الحضور اليومي اللحظي" : "Today's Attendance Stream"}</h4>
                  <p className="text-xs text-slate-400">{isAr ? "ورديات Morning & Flexible Shifts" : "Morning & Flexible Shifts Active"}</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30">
                  98.4% Present
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-1">
                  <span className="text-slate-400 block font-semibold">On-Time Check-ins</span>
                  <span className="text-xl font-bold text-white font-mono">142 Employees</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 border border-white/10 space-y-1">
                  <span className="text-slate-400 block font-semibold">Grace Period Used</span>
                  <span className="text-xl font-bold text-amber-400 font-mono">4 Employees (Grace 15m)</span>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "accounting" && (
            <motion.div
              key="accounting"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="space-y-4"
            >
              <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10">
                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="font-bold text-white flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-purple-400" />
                    {isAr ? "قيد اليومية التلقائي #JV-2026-079" : "Auto Journal Entry #JV-2026-079"}
                  </span>
                  <span className="text-emerald-400 font-mono font-extrabold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                    Balanced ($142,850.00)
                  </span>
                </div>

                <div className="space-y-2 text-xs font-mono">
                  <div className="p-2.5 rounded-lg bg-slate-950 flex justify-between items-center border border-white/5">
                    <span className="text-slate-300 font-bold">Dr. 5101 - Salaries & Wages Expense</span>
                    <span className="text-emerald-400 font-bold">$142,850.00</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950 flex justify-between items-center border border-white/5 ps-6">
                    <span className="text-slate-400">Cr. 2101 - Salaries Payable</span>
                    <span className="text-purple-400 font-bold">$120,080.00</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950 flex justify-between items-center border border-white/5 ps-6">
                    <span className="text-slate-400">Cr. 1205 - Employee Loans Clearing</span>
                    <span className="text-purple-400 font-bold">$4,350.00</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950 flex justify-between items-center border border-white/5 ps-6">
                    <span className="text-slate-400">Cr. 2201 - Social Insurance Payable</span>
                    <span className="text-purple-400 font-bold">$18,420.00</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
