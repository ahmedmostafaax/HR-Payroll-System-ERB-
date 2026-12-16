"use client";

import React from "react";
import { motion } from "framer-motion";
import { useLocale } from "next-intl";
import { HERO_STATS } from "@/lib/constants/landingData";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";

export function HeroStats() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <div className="w-full pt-10 pb-12 border-y border-white/10 bg-slate-950/40 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 text-center">
          {HERO_STATS.map((stat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: idx * 0.1 }}
              className="space-y-1"
            >
              <div className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
                <AnimatedCounter
                  value={stat.value}
                  suffix={stat.suffix}
                  decimals={stat.value % 1 !== 0 ? (stat.value < 1 ? 1 : 2) : 0}
                  className="text-gradient-primary bg-clip-text"
                />
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-400">
                {isAr ? stat.labelAr : stat.labelEn}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
