"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck, Play, Sparkles, Building2, Zap, Lock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { HeroDashboard } from "./HeroDashboard";
import { TRUSTED_COMPANIES } from "@/lib/constants/landingData";

export function Hero() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section className="relative pt-32 sm:pt-40 pb-20 md:pb-28 overflow-hidden bg-mesh-gradient">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />

      {/* Top Ambient Glow Ball */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 md:w-[600px] h-96 md:h-[600px] bg-indigo-600/15 rounded-full blur-[140px] pointer-events-none animate-pulse-slow" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Main Hero Header */}
        <div className="max-w-4xl mx-auto text-center space-y-6 md:space-y-8">
          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="flex justify-center"
          >
            <Badge variant="primary" icon={<Sparkles className="w-3.5 h-3.5" />}>
              {isAr ? "الجيل الجديد لإدارة الموارد البشرية والمحاسبة المالية 2.0" : "Next-Gen Enterprise SaaS HR & Accounting Platform"}
            </Badge>
          </motion.div>

          {/* Main Title */}
          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-4xl sm:text-6xl md:text-7xl font-extrabold text-white tracking-tight leading-[1.1]"
          >
            {isAr ? (
              <>
                منظومة الموارد البشرية والرواتب و <br className="hidden sm:inline" />
                <span className="text-gradient-primary">المحاسبة المالية</span> المتكاملة
              </>
            ) : (
              <>
                Unified HR, Payroll & <br className="hidden sm:inline" />
                <span className="text-gradient-primary">Financial Accounting</span> Engine
              </>
            )}
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed font-normal"
          >
            {isAr
              ? "أتمتة شاملة ودقيقة 100% لدورة الموظفين، الحضور والانصراف، الإجازات، والسُلف، مع محرك رواتب ذكي يُولّد ويرحّل القيود المحاسبية فورياً إلى دفتر الاستاد العام."
              : "Streamline employee lifecycles, shifts, leaves, and loan deductions with zero-error automated payroll runs posted directly to your General Ledger."}
          </motion.p>

          {/* Action CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2"
          >
            <Link href={`/${locale}/demo`} className="w-full sm:w-auto">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                iconRight={<ArrowRight className="w-4 h-4 rtl:rotate-180" />}
              >
                {isAr ? "احجز عرضاً توضيحياً حياً" : "Schedule Live Demo"}
              </Button>
            </Link>

            <Link href={`/${locale}/features`} className="w-full sm:w-auto">
              <Button
                variant="glass"
                size="lg"
                fullWidth
                iconLeft={<Play className="w-4 h-4 text-indigo-400 fill-indigo-400" />}
              >
                {isAr ? "استكشف ميزات المنصة" : "Explore Features"}
              </Button>
            </Link>
          </motion.div>

          {/* Security & SLA Badges */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400 font-medium pt-2"
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              {isAr ? "ضمان جاهزية 99.99% SLA" : "99.99% Uptime Guarantee"}
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-indigo-400" />
              {isAr ? "تشفير PostgreSQL بضوابط ACID" : "PostgreSQL Enterprise Encryption"}
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-purple-400" />
              {isAr ? "امتثال كامل للضرائب والتأمينات" : "Tax & Insurance Compliant"}
            </span>
          </motion.div>
        </div>

        {/* Live Interactive Hero Dashboard Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-14 md:mt-20"
        >
          <HeroDashboard />
        </motion.div>
      </div>
    </section>
  );
}
