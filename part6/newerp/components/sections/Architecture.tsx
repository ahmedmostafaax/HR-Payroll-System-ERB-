"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import { Cpu, Server, Database, Layers, CheckCircle2, ShieldCheck } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export function Architecture() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const archHighlights = isAr ? [
    { title: "بنية نمطية تفصل المسارات (Domain-Driven Modules)", desc: "كل كيان إداري يحتوي على routes + controller + validation منفصل ونظيف." },
    { title: "محرك أحداث وتنبيهات (EventEmitter Decoupling)", desc: "فصل إنشاء القيود المحاسبية والإشعارات عن مسار طلبات HTTP لسلاسة الأداء." },
    { title: "قاعدة بيانات علاقية متكاملة (31 PostgreSQL Models)", desc: "نماذج Sequelize ORM تدعم الحذف الناعم (Soft Delete) والحركات التراكمية." },
    { title: "واجهة سريعة وخفيفة (Next.js 16 + React 19)", desc: "تحميل فوري للصفحات، إدارة حالة عبر Zustand، وموزّع توجيه لغوي سلس." }
  ] : [
    { title: "Modular Domain Architecture", desc: "Clean controller, route, and validation structure for every system domain." },
    { title: "EventEmitter Decoupled Engine", desc: "Non-blocking event dispatching for automatic GL postings and notifications." },
    { title: "31 PostgreSQL Relational Models", desc: "Sequelize ORM schema with strict soft-delete indices and transaction safety." },
    { title: "Next.js 16 + React 19 Frontend", desc: "Edge rendering, Zustand lookup cache, and seamless RTL/LTR i18n switcher." }
  ];

  return (
    <section id="architecture" className="py-24 relative overflow-hidden bg-slate-950/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "البنية الهندسية" : "SYSTEM ARCHITECTURE"}
          badgeVariant="sky"
          title={isAr ? "بنية برمجية متطورة مصممة" : "High-Performance Modular"}
          titleGradient={isAr ? "لأداء واستقرار فائق" : "SaaS Architecture"}
          subtitle={isAr
            ? "تعرف على الهندسة البرمجية التي تمنح ERB Cloud سرعة في المعالجة، وأماناً رادعاً، وقابلية عالية للتوسع."
            : "Engineered with modern separation of concerns, async event processing, and robust ORM transaction safety."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {archHighlights.map((hl, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
            >
              <Card gradient className="h-full space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-2xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
                    <Cpu className="w-6 h-6" />
                  </div>
                  <Badge variant="sky">Architecture</Badge>
                </div>
                <h3 className="text-xl font-bold text-white">{hl.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{hl.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
