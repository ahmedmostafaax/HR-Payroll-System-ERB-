import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ArrowRight, BookOpen, Clock, Calendar } from "lucide-react";

export const metadata: Metadata = {
  title: "SaaS HR & Payroll Insights — ERB Cloud Blog",
  description: "Expert articles and best practices on enterprise HR automation, payroll compliance, and accounting integration.",
};

export default function BlogPage() {
  const posts = [
    {
      titleEn: "How Automated Payroll Posting Eliminates General Ledger Discrepancies",
      titleAr: "كيف يقضي الترحيل الآلي للرواتب على فروقات دفتر الاستاد العام؟",
      excerptEn: "Discover the mathematical and accounting mechanics behind auto-posting balanced debit and credit journal entries directly into your Chart of Accounts.",
      excerptAr: "استكشف الخوارزميات والقواعد المحاسبية المتبعة لترحيل قيود يومية متوازنة تلقائياً من محرك الرواتب إلى دليل الحسابات.",
      category: "Accounting & GL",
      readTime: "5 min read",
      date: "July 24, 2026"
    },
    {
      titleEn: "Managing Multi-Branch Shifts and Grace Minutes in Enterprise HR",
      titleAr: "إدارة الورديات وفترات السماح في الشركات ذات الفروع المتعددة",
      excerptEn: "Best practices for setting up flexible grace periods, late hours deductions, and overtime rules without creating staff friction.",
      excerptAr: "أفضل الممارسات لإعداد فترات السماح وقواعد خصم التأخير وساعات الإضافي بمرونة وعدالة لجميع الفروع.",
      category: "Attendance & Shifts",
      readTime: "4 min read",
      date: "July 18, 2026"
    },
    {
      titleEn: "Ensuring Social Insurance and Tax Bracket Compliance in 2026",
      titleAr: "ضمان الالتزام بشرائح الضرائب والتأمينات الاجتماعية لعام 2026",
      excerptEn: "A guide for HR leaders on configuring dynamic tax brackets, social insurance formulas, and automated payroll locking.",
      excerptAr: "دليل شامل لمدراء الموارد البشرية لضبط شرائح الضرائب ونسب التأمينات الاجتماعية وقفل الدورة إلكترونياً.",
      category: "Compliance & Taxes",
      readTime: "6 min read",
      date: "July 10, 2026"
    }
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-white pt-24 pb-20">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge="SAAS INSIGHTS & ARTICLES"
          badgeVariant="purple"
          title="المقالات والرؤى"
          titleGradient="الإدارية والمالية"
          subtitle="استكشف أحدث المقالات والدراسات التخصصية في أتمتة الموارد البشرية وحساب الرواتب والمحاسبة المالية."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {posts.map((post, idx) => (
            <Card key={idx} gradient className="h-full flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <Badge variant="purple">{post.category}</Badge>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    {post.readTime}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-white hover:text-indigo-300 transition-colors cursor-pointer">
                  {post.titleAr}
                </h3>

                <p className="text-xs text-slate-300 leading-relaxed font-normal">
                  {post.excerptAr}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-semibold text-indigo-400">
                <span>اقرأ المقال بالكامل</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Footer />
    </main>
  );
}
