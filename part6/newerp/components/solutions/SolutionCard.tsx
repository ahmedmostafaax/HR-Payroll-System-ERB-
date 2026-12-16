"use client";

import React from "react";
import { useLocale } from "next-intl";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

interface SolutionCardProps {
  iconName: string;
  titleEn: string;
  titleAr: string;
  problemEn: string;
  problemAr: string;
  solutionEn: string;
  solutionAr: string;
  benefitsEn: string[];
  benefitsAr: string[];
  index?: number;
}

export function SolutionCard({
  iconName,
  titleEn,
  titleAr,
  problemEn,
  problemAr,
  solutionEn,
  solutionAr,
  benefitsEn,
  benefitsAr,
  index = 0
}: SolutionCardProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[iconName] || Icons.CheckCircle2;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <Card gradient className="h-full space-y-6 border-indigo-500/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <IconComp className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">
              {isAr ? titleAr : titleEn}
            </h3>
          </div>
          <Badge variant="primary">Solution</Badge>
        </div>

        {/* Problem vs Solution Comparison */}
        <div className="space-y-3">
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs">
            <span className="font-bold text-red-400 block mb-1">
              {isAr ? "⚠️ التحدي والمشكلة التقليدية:" : "⚠️ Traditional Challenge:"}
            </span>
            <p className="text-slate-300">{isAr ? problemAr : problemEn}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
            <span className="font-bold text-emerald-400 block mb-1">
              {isAr ? "✅ حل ERB Cloud المبتكر:" : "✅ ERB Cloud Solution:"}
            </span>
            <p className="text-slate-300">{isAr ? solutionAr : solutionEn}</p>
          </div>
        </div>

        {/* Benefits Bullet Points */}
        <div className="pt-2 border-t border-white/10 space-y-2">
          <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            {isAr ? "القيمة المضافة للأعمال:" : "Business Value Delivered:"}
          </h5>
          <div className="space-y-1.5">
            {(isAr ? benefitsAr : benefitsEn).map((b, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs text-slate-300">
                <Icons.CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{b}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
