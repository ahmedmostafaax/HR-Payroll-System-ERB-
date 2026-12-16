"use client";

import React from "react";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { SolutionCard } from "@/components/solutions/SolutionCard";
import { CTA } from "@/components/sections/CTA";

export default function SolutionsPage() {
  const locale = useLocale();
  const isAr = locale === "ar";

  const solutionsData = [
    {
      iconName: "Users",
      titleEn: "Human Resources Automation",
      titleAr: "حلول إدارة الموارد البشرية",
      problemEn: "Scattered paper documents, untracked employee contracts, and lost employee records across emails and spreadsheets.",
      problemAr: "ملفات ورقية متناثرة، عقود عمل غير موثقة، وفقدان بيانات الموظفين داخل ملفات إكسل بريدية.",
      solutionEn: "Centralized 360-degree digital profiles, contract lifecycle manager, custom allowance rules, and automated document expiration alerts.",
      solutionAr: "ملف موظف رقمي 360 درجة، إدارة عقود العمل والبدلات، وتنبيهات تلقائية لانتهاء صلاحية المستندات.",
      benefitsEn: ["90% Reduction in HR Admin Work", "Zero Lost Employee Documents", "Instant Contract Auditing"],
      benefitsAr: ["تقليل 90% من المعاملات الورقية", "عدم فقدان أي وثيقة موظف", "تدقيق إلكتروني فوري للعقود"]
    },
    {
      iconName: "Calculator",
      titleEn: "Payroll Calculation Automation",
      titleAr: "حلول أتمتة الرواتب والضرائب",
      problemEn: "Human errors during gross-to-net salary math, miscalculated social insurance tiers, and delayed payslip distribution.",
      problemAr: "أخطاء بشرية متكررة عند تصفية الراتب الصافي، حساب خاطئ للتأمينات والضرائب، وتأخير كشوف الرواتب.",
      solutionEn: "Automated Payroll Engine calculating exact gross-to-net salary runs with social insurance, tax brackets, and automated loan deductions.",
      solutionAr: "محرك رواتب آلي يحسب صافي الراتب بدقة متناهية مع استقطاع التأمينات والضرائب وأقساط السُلف تلقائياً.",
      benefitsEn: ["100% Tax & Insurance Compliance", "Zero Payroll Math Errors", "One-Click Payslips Issuance"],
      benefitsAr: ["التزام ضريبي وتأميني 100%", "تصفية رواتب خالية من الأخطاء", "إصدار كشوف الرواتب بنقرة واحدة"]
    },
    {
      iconName: "Clock",
      titleEn: "Smart Attendance Tracking",
      titleAr: "حلول الحضور والانصراف والورديات",
      problemEn: "Buddy punching, untracked grace periods, manual attendance entry, and disputed overtime hours.",
      problemAr: "حضور وهمي، عدم دقة تتبع دقائق السماح، إدخال يدوي لبصمات الحضور، وخلافات على ساعات الإضافي.",
      solutionEn: "Dynamic QR code verification, location check-ins, shift grace minute rules, automated late hours calculation, and overtime tracking.",
      solutionAr: "حضور رقمي ذكي عبر QR وتأكيد الموقع الجغرافي، قواعد سماح دقيقة للورديات، واحتساب آلي للتأخير والإضافي.",
      benefitsEn: ["Eliminate Proxy Attendance", "Automated Late Hours Deductions", "Transparent Overtime Records"],
      benefitsAr: ["القضاء التام على الحضور الوهمي", "احتساب آلي وتلقائي للتأخيرات", "سجلات إضافي شفافة ومحسوبة"]
    },
    {
      iconName: "BookOpen",
      titleEn: "Financial Accounting Integration",
      titleAr: "حلول التكامل المحاسبي والقيود",
      problemEn: "Finance teams spending days manually writing debit/credit journal entries from HR payroll sheets into General Ledger.",
      problemAr: "قضاء فريق المالية أياماً في كتابة قيود اليومية يدوياً ونقل مبالغ الرواتب والسُلف إلى شجرة الحسابات.",
      solutionEn: "Automatic double-entry balanced Journal Entry generation posted directly to Chart of Accounts upon payroll batch approval.",
      solutionAr: "توليد قيود يومية متوازنة وتسكينها آلياً في شجرة الحسابات فور اعتماد دورة الرواتب دون إدخال يدوي.",
      benefitsEn: ["Save 40+ Finance Hours Monthly", "Balanced Ledger Account Sync", "Instant Audit Readiness"],
      benefitsAr: ["توفير 40+ ساعة محاسبية شهرياً", "مزامنة لحظية للجانبين المدين والدائن", "جاهزية تامة للمراجعة المالية"]
    },
    {
      iconName: "Smartphone",
      titleEn: "Employee Self-Service Portal",
      titleAr: "حلول الخدمة الذاتية للموظفين",
      problemEn: "Employees constantly interrupting HR staff for leave balance checks, loan status updates, and payslip requests.",
      problemAr: "تعطيل طاقم الـ HR يومياً بسؤال الموظفين عن رصيد الإجازات، أقساط السُلف، وكشوف الرواتب الورقية.",
      solutionEn: "Dedicated mobile and web portal empowering employees to check contract details, submit leave/loan requests, and download payslips.",
      solutionAr: "بوابة سحابية مخصصة تتيح للموظف تقديم طلبات الإجازات والسُلف ومتابعة الحضور وتحميل الكشوفات بنفسه.",
      benefitsEn: ["Empowered Workforce", "Instant In-App Notifications", "Zero HR Interruption"],
      benefitsAr: ["تمكين وتسهيل معاملة الموظف", "إشعارات فورية عبر التطبيق", "توفير وقت طاقم الـ HR"]
    },
    {
      iconName: "Building",
      titleEn: "Enterprise & Multi-Branch Management",
      titleAr: "حلول إدارة الشركات والفروع المتعددة",
      problemEn: "Inability to manage separate branches or child companies under one central consolidated administrative dashboard.",
      problemAr: "صعوبة إدارة فروع وشركات متعددة ورؤية بياناتها المجمعة أو إعطاء صلاحيات مخصصة لكل فرع.",
      solutionEn: "Multi-Tenant enterprise architecture supporting parent holding companies, sub-branches, and consolidated reporting with RBAC.",
      solutionAr: "بنية مؤسسية سحابية تُدير الفروع والشركات التابعة مع تقارير مجمعة وصلاحيات وصول RBAC دقيقة.",
      benefitsEn: ["Consolidated Group Dashboard", "Granular Multi-Branch RBAC", "Scalable Enterprise Stack"],
      benefitsAr: ["لوحة تحكم مجمّعة للمجموعة", "صلاحيات دقيقة للفروع", "بنية قابلة للتوسع اللامحدود"]
    }
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-white pt-24 pb-20">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <SectionTitle
          badge={isAr ? "الحلول المؤسسية" : "ENTERPRISE SOLUTIONS"}
          badgeVariant="primary"
          title={isAr ? "حلول مبتكرة تُعالج أعقد" : "Transforming Business Operations with"}
          titleGradient={isAr ? "تحديات الموارد والمالية" : "SaaS Automation Solutions"}
          subtitle={isAr
            ? "استكشف كيف تُعالج ERB Cloud التحديات الإدارية والمالية في المؤسسات وتُحولها إلى فرص نمو وكفاءة عالية."
            : "Focusing on tangible business value, ROI, and elimination of operational friction."}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {solutionsData.map((sol, idx) => (
            <SolutionCard
              key={idx}
              iconName={sol.iconName}
              titleEn={sol.titleEn}
              titleAr={sol.titleAr}
              problemEn={sol.problemEn}
              problemAr={sol.problemAr}
              solutionEn={sol.solutionEn}
              solutionAr={sol.solutionAr}
              benefitsEn={sol.benefitsEn}
              benefitsAr={sol.benefitsAr}
              index={idx}
            />
          ))}
        </div>
      </div>

      <CTA />
      <Footer />
    </main>
  );
}
