"use client";

import React from "react";
import { useLocale } from "next-intl";
import { Building2, Ship, Landmark, Store, Activity, Zap } from "lucide-react";
import { TRUSTED_COMPANIES } from "@/lib/constants/landingData";

export function TrustedCompanies() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <section className="py-10 border-y border-white/10 bg-slate-950/40 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mb-6">
          {isAr ? "موثوق به من قِبل كبرى المؤسسات والشركات التنافسية" : "TRUSTED BY LEADING ENTERPRISES & FAST-GROWING COMPANIES"}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-8 md:gap-14 opacity-60 grayscale hover:grayscale-0 transition-all">
          {TRUSTED_COMPANIES.map((company, idx) => (
            <div key={idx} className="flex items-center gap-2 text-slate-300 font-bold text-sm tracking-wide">
              <Building2 className="w-4 h-4 text-indigo-400" />
              <span>{company.name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
