"use client";

import React, { useState } from "react";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { Mail, Phone, MapPin, Building, Send, CheckCircle2 } from "lucide-react";

export default function ContactPage() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [submitted, setSubmitted] = useState(false);
  const [employeeCount, setEmployeeCount] = useState("1-50");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white pt-24 pb-20">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "تواصل معنا" : "CONTACT ENTERPRISE SALES"}
          badgeVariant="primary"
          title={isAr ? "نحن هنا لمساعدتك في" : "Let's Build Your Corporate"}
          titleGradient={isAr ? "تجهيز بيئة مؤسستك" : "HR Infrastructure"}
          subtitle={isAr
            ? "تواصل مع فريق خبراء الحلول لدينا للحصول على استشارة مجانية وعرض توضيحي مخصص لشركتك."
            : "Connect with our solution architects to discuss custom enterprise setup, custom SLAs, and migration."}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Info & Locations */}
          <div className="lg:col-span-5 space-y-6">
            <Card gradient className="space-y-6">
              <h3 className="text-xl font-bold text-white mb-4">
                {isAr ? "معلومات الاتصال المباشر" : "Direct Contact Info"}
              </h3>

              <div className="space-y-4 text-sm text-slate-300">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">{isAr ? "البريد الإلكتروني" : "Email Inquiry"}</span>
                    <span className="font-semibold text-white">enterprise@erbcloud.io</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">{isAr ? "الهاتف والمبيعات" : "Phone Sales"}</span>
                    <span className="font-semibold text-white">+20 (100) 000-0000 / +966 11 000 0000</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">{isAr ? "المقر الرئيسي" : "Headquarters"}</span>
                    <span className="font-semibold text-white">Cairo Financial District • Riyadh Digital City</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Interactive Form */}
          <div className="lg:col-span-7">
            <Card gradient className="border-indigo-500/30">
              {submitted ? (
                <div className="p-8 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-bold text-white">
                    {isAr ? "تم استلام طلبك بنجاح!" : "Inquiry Received Successfully!"}
                  </h3>
                  <p className="text-sm text-slate-300">
                    {isAr
                      ? "سيقوم أحد مهندسي الحلول بالاتصال بك خلال ساعة عمل واحدة لتنسيق العرض الحي."
                      : "One of our enterprise solution architects will contact you within 1 business hour."}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        {isAr ? "الاسم الكامل" : "Full Name"}
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="John Doe"
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        {isAr ? "البريد الإلكتروني للعمل" : "Work Email"}
                      </label>
                      <input
                        required
                        type="email"
                        placeholder="john@company.com"
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        {isAr ? "اسم الشركة" : "Company Name"}
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="Acme Enterprise"
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        {isAr ? "عدد الموظفين" : "Employee Count"}
                      </label>
                      <SearchableSelect
                        variant="dark"
                        searchable={false}
                        options={[
                          { value: "1-50", label: "1 - 50 employees" },
                          { value: "51-200", label: "51 - 200 employees" },
                          { value: "201-1000", label: "201 - 1,000 employees" },
                          { value: "1000+", label: "1,000+ employees" },
                        ]}
                        value={employeeCount}
                        onChange={(val) => setEmployeeCount(String(val))}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      {isAr ? "تفاصيل الاستفسار" : "Inquiry Details"}
                    </label>
                    <textarea
                      rows={4}
                      placeholder={isAr ? "كيف يمكننا مساعدتك؟" : "Describe your current HR & Payroll requirements..."}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:border-indigo-500 focus:outline-none resize-none"
                    />
                  </div>

                  <Button variant="primary" fullWidth size="lg" iconRight={<Send className="w-4 h-4 rtl:rotate-180" />}>
                    {isAr ? "إرسال الاستفسار" : "Submit Enterprise Inquiry"}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </div>

      <Footer />
    </main>
  );
}
