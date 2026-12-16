"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, HelpCircle, MessageSquare } from "lucide-react";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { FAQ_DATA } from "@/lib/constants/landingData";

export function FAQ() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [openId, setOpenId] = useState<string | null>(FAQ_DATA[0].id);

  const toggleFAQ = (id: string) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <section id="faq" className="py-24 relative overflow-hidden bg-slate-950">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "الأسئلة الشائعة" : "FREQUENTLY ASKED QUESTIONS"}
          badgeVariant="sky"
          title={isAr ? "كل ما تود معرفته عن" : "Everything You Need to Know About"}
          titleGradient={isAr ? "منظومة ERB Cloud" : "ERB Cloud Platform"}
          subtitle={isAr
            ? "إجابات شفافة ومباشرة على أكثر الأسئلة المترددة من المدراء والتنفيذيين."
            : "Clear answers to common questions regarding multi-tenancy, payroll, general ledger posting, and security."}
        />

        <div className="space-y-4">
          {FAQ_DATA.map((faq, idx) => {
            const isOpen = openId === faq.id;

            return (
              <motion.div
                key={faq.id}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
              >
                <div className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                  isOpen
                    ? "bg-slate-900 border-indigo-500/40 shadow-lg shadow-indigo-500/10"
                    : "bg-slate-900/40 border-white/10 hover:border-white/20"
                }`}>
                  <button
                    onClick={() => toggleFAQ(faq.id)}
                    className="w-full text-start p-5 sm:p-6 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-base sm:text-lg font-bold text-white">
                      {isAr ? faq.questionAr : faq.questionEn}
                    </span>
                    <div className={`p-2 rounded-xl transition-all ${
                      isOpen ? "bg-indigo-600 text-white rotate-180" : "bg-slate-800 text-slate-400"
                    }`}>
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <div className="px-5 sm:px-6 pb-6 pt-1 text-sm text-slate-300 leading-relaxed border-t border-white/5">
                          {isAr ? faq.answerAr : faq.answerEn}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
