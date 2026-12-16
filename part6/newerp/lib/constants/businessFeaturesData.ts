export interface BusinessCategory {
  id: string;
  iconName: string;
  badgeEn: string;
  badgeAr: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  subFeaturesEn: string[];
  subFeaturesAr: string[];
  benefitsEn: string[];
  benefitsAr: string[];
  accentColor: string;
}

export const BUSINESS_FEATURE_CATEGORIES: BusinessCategory[] = [
  {
    id: "hr-core",
    iconName: "Users",
    badgeEn: "Human Resources",
    badgeAr: "الموارد البشرية",
    titleEn: "Human Resources Core",
    titleAr: "إدارة الموارد البشرية المركزية",
    descEn: "Complete 360° employee lifecycle management from onboarding, department hierarchy, and contract allowances to digital document vault and asset management.",
    descAr: "إدارة شاملة 360 درجة لدورة حياة الموظف من التعيين والهيكل التنظيمي والعقود والبدلات حتى المستندات الرسمية وإدارة العُهد والأصول.",
    subFeaturesEn: [
      "Digital Employee Profiles & 360 Records",
      "Employee Lifecycle & Onboarding",
      "Organizational Structure & Hierarchy",
      "Departments & Job Positions Manager",
      "Digital Contract Terms & Allowances",
      "Secure Document Vault with Expiry Alerts",
      "Employee Custody & Asset Tracking"
    ],
    subFeaturesAr: [
      "سجلات رقمية مركزية 360 درجة للموظف",
      "إدارة تعيين ودورة حياة الموظف",
      "هيكل تنظيمي شجري وتوزيع الأقسام",
      "إدارة الأقسام والمسميات الوظيفية",
      "إدارة عقود العمل والبدلات التعاقدية",
      "مخزن مستندات آمن مع تنبيهات الصلاحية",
      "تتبع عُهد وأصول الموظف"
    ],
    benefitsEn: [
      "Eliminate paper records permanently",
      "100% Audit readiness for all staff contracts",
      "Automated document expiry notifications"
    ],
    benefitsAr: [
      "القضاء التام على السجلات الورقية",
      "جاهزية كاملة لمراجعة العقود رسمياً",
      "تنبيهات إلكترونية تلقائية لصلاحيات الوثائق"
    ],
    accentColor: "from-indigo-500/20 to-purple-500/20"
  },
  {
    id: "attendance",
    iconName: "Clock",
    badgeEn: "Attendance",
    badgeAr: "الحضور والورديات",
    titleEn: "Smart Attendance & Shifts",
    titleAr: "إدارة الحضور والانصراف والورديات",
    descEn: "Prevent proxy check-ins with dynamic QR generation and location verification. Automate multi-shift scheduling, grace minute rules, and late hours math.",
    descAr: "منع الحضور الوهمي عبر توليد رموز QR ديناميكية وتأكيد الموقع الجغرافي. أتمتة الورديات المتعددة، دقائق السماح، واحتساب التأخيرات.",
    subFeaturesEn: [
      "Dynamic QR Code Attendance Check-in",
      "Location-Verified Mobile Check-ins",
      "Multi-Shift & Flexible Hours Scheduling",
      "Configurable Grace Minutes Rules",
      "Automated Late Hours Calculation",
      "Real-time Overtime Calculation",
      "Comprehensive Attendance Reports"
    ],
    subFeaturesAr: [
      "تسجيل الحضور عبر رمز QR ديناميكي",
      "تأكيد الدخول عبر الموقع الجغرافي",
      "ورديات متعددة وساعات عمل مرنة",
      "قواعد دقائق سماح قابلة للتخصيص",
      "احتساب آلي وسريع لدقائق التأخير",
      "احتساب آلي لساعات العمل الإضافي",
      "تقارير حضور مجمعة ودقيقة"
    ],
    benefitsEn: [
      "Zero proxy attendance or buddy check-ins",
      "Instant overtime computation for payroll",
      "Flexible shift compliance across branches"
    ],
    benefitsAr: [
      "منع الحضور الوهمي أو الدخول بالنيابة",
      "احتساب آلي وسريع للإضافي لمسير الرواتب",
      "مرونة كاملة في إدارة ورديات الفروع"
    ],
    accentColor: "from-blue-500/20 to-cyan-500/20"
  },
  {
    id: "leave-mgmt",
    iconName: "CalendarOff",
    badgeEn: "Leave Management",
    badgeAr: "إدارة الإجازات",
    titleEn: "Leave Engine & Workflows",
    titleAr: "إدارة أنواع وأرصدة الإجازات",
    descEn: "Seamless multi-tier approval workflows for annual, sick, and emergency leave requests with automated balance deduction and balance history tracking.",
    descAr: "دورات موافقات سلسة متعددة المستويات لطلبات الإجازات السنوية والمرَضية والعارضة مع خصم آلي من الأرصدة وتتبع سجل الحركة.",
    subFeaturesEn: [
      "Annual, Sick & Emergency Leave Types",
      "Multi-level Approval Workflow Engine",
      "Real-time Leave Balance Deductions",
      "Leave Request History & Status Tracking",
      "Official Holidays Calendar Integration",
      "Leave Accrual & Rollover Policy Rules"
    ],
    subFeaturesAr: [
      "أنواع الإجازات السنوية والمرَضية والعارضة",
      "دورة موافقات إدارية متعددة المستويات",
      "خصم آلي ولحظي من أرصدة الإجازات",
      "سجل كامل لطلبات وحالات الإجازات",
      "مزامنة تقويم الإجازات والعطلات الرسمية",
      "قواعد استحقاق وتدويل أرصدة الإجازات"
    ],
    benefitsEn: [
      "Automated leave balance updates",
      "Eliminate manual leave tracking spreadsheets",
      "Transparent employee leave statements"
    ],
    benefitsAr: [
      "تحديث آلي وتلقائي لأرصدة الإجازات",
      "الاستغناء عن جداول تتبع الإجازات اليدوية",
      "شفافية كاملة للموظف والإدارة"
    ],
    accentColor: "from-emerald-500/20 to-teal-500/20"
  },
  {
    id: "absence-mgmt",
    iconName: "UserX",
    badgeEn: "Absence Control",
    badgeAr: "إدارة الغياب",
    titleEn: "Absence Control & Penalties",
    titleAr: "إدارة الغياب والخصومات الآلية",
    descEn: "Categorize excused versus unauthorized absences and trigger automated penalty deduction multipliers directly into monthly payroll summary.",
    descAr: "تصنيف الغياب بعذر وبدون عذر وتطبيق معُاملات الخصم التلقائية المعتمدة مباشرة في التلخيص الشهري للرواتب.",
    subFeaturesEn: [
      "Excused Absence Classification",
      "Unauthorized Absence Multiplier Rules",
      "Automated Salary Deduction Sync",
      "Absence Notice & Justification Upload",
      "Manager Penalty Review Workflow"
    ],
    subFeaturesAr: [
      "تصنيف الغياب بعذر مقبول",
      "قواعد خصم الغياب بدون إذن (مُعاملات اليوم)",
      "خصم آلي ومباشر من صافي الراتب",
      "رفع مبررات وأعذار الغياب إلكترونياً",
      "دورة مراجعة الخصومات والجزاءات"
    ],
    benefitsEn: [
      "Fair & transparent absence penalties",
      "Automatic deduction sync to payroll run",
      "Reduced unauthorized absenteeism"
    ],
    benefitsAr: [
      "خصومات عادلة وشفافة للغياب",
      "ترحيل آلي ومباشر للخصومات لمسير الرواتب",
      "حد من الغياب المفاجئ بدون إذن"
    ],
    accentColor: "from-rose-500/20 to-pink-500/20"
  },
  {
    id: "payroll-engine",
    iconName: "Calculator",
    badgeEn: "Payroll Engine",
    badgeAr: "محرك الرواتب",
    titleEn: "Next-Gen Payroll Engine",
    titleAr: "محرك حساب الرواتب والضرائب",
    descEn: "Zero-error automated Gross-to-Net payroll calculations with social insurance, tax brackets compliance, allowances, and automatic payslip lock.",
    descAr: "احتساب آلي ومعدوم الأخطاء لصافي الراتب من الإجمالي بعد خصم الضرائب والتأمينات الاجتماعية والسُلف وإصدار كشوف الرواتب PDF.",
    subFeaturesEn: [
      "Automated Gross-to-Net Salary Calculations",
      "Social Insurance Rate Compliance",
      "Tiered Tax Brackets Compliance",
      "Custom Allowances & Earnings Integration",
      "Automated Loan Installment Deductions",
      "One-click PDF Payslips Generation",
      "Payroll Batch Lock & Approval Security"
    ],
    subFeaturesAr: [
      "معالجة آلية دقيقة للراتب الإجمالي والصافي",
      "الالتزام بنسب التأمينات الاجتماعية",
      "تطبيق شرائح الضرائب المعتمدة",
      "إدراج البدلات والمستحقات التعاقدية",
      "استقطاع آلي لأقساط السُلف والقروض",
      "إصدار كشوف الرواتب PDF بنقرة واحدة",
      "اعتماد وتجميد دورة الرواتب الشهرية"
    ],
    benefitsEn: [
      "Zero manual computation errors",
      "100% Compliance with government tax laws",
      "Instant PDF payslips distributed to staff"
    ],
    benefitsAr: [
      "القضاء التام على أخطاء الحسابات اليدوية",
      "امتثال كامل بقوانين الضرائب والتأمينات",
      "إصدار وتوزيع آلي لكشوف الرواتب"
    ],
    accentColor: "from-amber-500/20 to-orange-500/20"
  },
  {
    id: "loans-advances",
    iconName: "Banknote",
    badgeEn: "Loans & Advances",
    badgeAr: "السُلف والقروض",
    titleEn: "Loans & Salary Advances",
    titleAr: "إدارة السُلف والقروض وسداد الأقساط",
    descEn: "Manage employee loan requests, custom repayment installment schedules, and automated payroll deduction until full loan settlement.",
    descAr: "إدارة طلبات السُلف والقروض، تحديد أقساط السداد الشهرية، والخصم التلقائي عند تصفية الراتب الشهري حتى تمام التسوية.",
    subFeaturesEn: [
      "Employee Loan & Advance Requests",
      "Custom Monthly Installment Plans",
      "Automated Monthly Payroll Deduction",
      "Loan Approval & Disbursement Workflow",
      "Settlement & Balance History Tracking"
    ],
    subFeaturesAr: [
      "تقديم طلبات السُلف والقروض",
      "جدولة الأقساط الشهرية المناسبة",
      "خصم تلقائي للقسط من مسير الرواتب",
      "دورة موافقة واعتماد صرف السُلفة",
      "تتبع رصيد المتبقي وتاريخ السداد"
    ],
    benefitsEn: [
      "Automated monthly loan recovery",
      "Zero missed loan installment deductions",
      "Full transparency for staff and management"
    ],
    benefitsAr: [
      "استرداد آلي لأقساط السُلف شهرياً",
      "عدم نسيان خصم أي قسط مستحق",
      "شفافية كاملة للموظف والإدارة"
    ],
    accentColor: "from-sky-500/20 to-blue-500/20"
  },
  {
    id: "bonuses-rewards",
    iconName: "Gift",
    badgeEn: "Bonuses & Rewards",
    badgeAr: "المكافآت والجوائز",
    titleEn: "Performance Bonuses & Rewards",
    titleAr: "إدارة المكافآت والبدلات الإضافية",
    descEn: "Grant instant cash or deferred performance bonuses, one-time rewards, and monthly incentives directly integrated with payroll processing.",
    descAr: "صرف مكافآت الأداء الفورية أو المؤجلة، البدلات الاستثنائية، والمكافآت الشهرية مع ربطها المباشر بدورة الرواتب والمحاسبة.",
    subFeaturesEn: [
      "Performance & Achievement Bonuses",
      "Monthly & Quarterly Incentives",
      "One-time Exceptional Rewards",
      "Instant Cash or Payroll-deferred Payouts",
      "Manager Approval & Budget Limits"
    ],
    subFeaturesAr: [
      "مكافآت الأداء والإنجاز الاستثنائي",
      "حوافز شهرية وربع سنوية",
      "مكافآت مقطوعة لمرة واحدة",
      "صرف كاش فوري أو مؤجل مع الراتب",
      "دورة اعتماد ومراقبة ميزانية المكافآت"
    ],
    benefitsEn: [
      "Boost workforce motivation & retention",
      "Seamless integration with monthly earnings",
      "Strict managerial bonus budget controls"
    ],
    benefitsAr: [
      "تحفيز طاقم العمل ورفع الولاء المؤسسي",
      "دمج سلس مع مستحقات الشهر",
      "رقابة محكمة على ميزانيات المكافآت"
    ],
    accentColor: "from-purple-500/20 to-pink-500/20"
  },
  {
    id: "financial-accounting",
    iconName: "BookOpen",
    badgeEn: "Financial Accounting",
    badgeAr: "المحاسبة المالية",
    titleEn: "General Ledger & Auto GL Posting",
    titleAr: "المحاسبة المالية ودفتر الاستاد العام",
    descEn: "Hierarchical Chart of Accounts, automatic balanced double-entry Journal Entry posting upon payroll approval, and accounting period open/lock governance.",
    descAr: "دليل حسابات شجري، إنشاء وتسكين آلي لقيود اليومية المتوازنة فور اعتماد الرواتب، وحوكمة فتح وإغلاق الفترات المحاسبية.",
    subFeaturesEn: [
      "Hierarchical Chart of Accounts Tree",
      "Auto-generated Balanced Journal Entries",
      "Debit Expense vs Credit Liability Sync",
      "General Ledger Posting Engine",
      "Accounting Period Open & Lock Governance",
      "Cost-Center & Analytical Financial Reports"
    ],
    subFeaturesAr: [
      "شجرة حسابات شجرية متعددة المستويات",
      "توليد آلي لقيود اليومية المتوازنة",
      "مزامنة الجانب المدين والدائن تلقائياً",
      "مُحرك ترحيل لدفتر الاستاد العام",
      "حوكمة فتح وإغلاق الفترات المالية",
      "تقارير مراكز التكلفة والتحليل المالي"
    ],
    benefitsEn: [
      "Save 40+ hours of manual accounting entry",
      "Zero GL posting discrepancies",
      "Period lock protects financial history"
    ],
    benefitsAr: [
      "توفير 40+ ساعة من الإدخال المحاسبي اليدوي",
      "تطابق تام وبدون فروقات في دفتر الاستاد",
      "حظر وإغلاق الفترات المالية يحمي الحسابات"
    ],
    accentColor: "from-violet-500/20 to-fuchsia-500/20"
  },
  {
    id: "enterprise-mgmt",
    iconName: "Building",
    badgeEn: "Enterprise Management",
    badgeAr: "إدارة المؤسسات",
    titleEn: "Multi-Company & Multi-Branch",
    titleAr: "إدارة الشركات والفروع المتعددة",
    descEn: "Consolidated multi-tenant architecture to manage parent holding entities, sub-branches, and department settings under one central workspace.",
    descAr: "إدارة فروع وشركات تابعة متعددة تحت مظلة شركة قابضة واحدة مع تقارير مجمعة وإعدادات مخصصة لكل فرع.",
    subFeaturesEn: [
      "Multi-Company Tenant Architecture",
      "Multi-Branch Regional Operations",
      "Parent & Child Entity Hierarchies",
      "Branch-Specific Working Rules & Shifts",
      "Consolidated Enterprise Dashboards"
    ],
    subFeaturesAr: [
      "بنية متعددة الشركات السحابية",
      "إدارة العمليات الإقليمية للفروع",
      "تبعية الشركات القابضة والتابعة",
      "ورديات وقواعد عمل مخصصة لكل فرع",
      "لوحات تحكم مجمعة لجميع الفروع"
    ],
    benefitsEn: [
      "Single consolidated workspace for group companies",
      "Flexible localized rules per branch",
      "Scalable infrastructure for global growth"
    ],
    benefitsAr: [
      "لوحة واحدة مجمعة لإدارة كل شركات المجموعة",
      "مرونة في تخصيص قواعد العمل لكل فرع",
      "بنية سحابية قابلة للتوسع اللامحدود"
    ],
    accentColor: "from-slate-500/20 to-slate-700/20"
  },
  {
    id: "employee-portal",
    iconName: "Smartphone",
    badgeEn: "Self-Service",
    badgeAr: "الخدمة الذاتية",
    titleEn: "Employee Self-Service Portal",
    titleAr: "بوابة الخدمة الذاتية للموظفين",
    descEn: "Web & Mobile self-service empowering staff to view contract terms, request leaves/loans, check daily attendance, and download PDF payslips.",
    descAr: "بوابة سحابية تتيح للموظف استعراض بيانات العقد، تقديم طلبات الإجازات والسُلف، تتبع الحضور، وتحميل كشوف الرواتب PDF.",
    subFeaturesEn: [
      "Personal Dashboard & Contract Overview",
      "One-tap Leave & Loan Submissions",
      "Download Official PDF Payslips Anytime",
      "Attendance History & Late Log Inspection",
      "Instant In-app & Push Notifications",
      "Personal Profile & Contact Updates"
    ],
    subFeaturesAr: [
      "لوحة شخصية وتفاصيل عقد الموظف",
      "تقديم طلبات الإجازات والسُلف بنقرة",
      "تحميل كشوف الرواتب PDF الرسمية",
      "متابعة سجل الحضور اليومي والتأخيرات",
      "إشعارات فورية عبر التطبيق والبريد",
      "تحديث البيانات الشخصية وطوارئ الاتصال"
    ],
    benefitsEn: [
      "Empower employees with direct access",
      "90% Less time spent by HR answering staff inquiries",
      "Instant push notifications on approvals"
    ],
    benefitsAr: [
      "تمكين الموظفين واستقلالية التعامل",
      "تقليل 90% من استفسارات الموظفين لطاقم الـ HR",
      "إشعارات فورية عند اعتماد أي طلب"
    ],
    accentColor: "from-emerald-500/20 to-indigo-500/20"
  },
  {
    id: "security-governance",
    iconName: "ShieldCheck",
    badgeEn: "Security & Governance",
    badgeAr: "الأمان والحوكمة",
    titleEn: "RBAC Security & Immutable Audit Logs",
    titleAr: "الأمان، الصلاحيات، وسجل التدقيق",
    descEn: "Granular 5-tier role-based access control (Super-Admin, Admin, HR, Accounting, Employee) backed by 24/7 timestamped user audit logging.",
    descAr: "صلاحيات خماسية المستويات محكمة للأدوار المختلفة مع سجل تدقيق أمني يوثق كل عملية إضافة، تعديل، أو حذف بالتاريخ والوقت.",
    subFeaturesEn: [
      "5-Tier Role-Based Access Control (RBAC)",
      "Granular Module Permission Assignments",
      "24/7 Immutable User Audit Logging",
      "User Session Governance & Security",
      "Password Reset & Password Change Policies"
    ],
    subFeaturesAr: [
      "صلاحيات RBAC خماسية المستويات محكمة",
      "تخصيص صلاحيات دقيقة لكل موديول",
      "سجل تدقيق Audit Log مؤرخ بالثانية",
      "حوكمة جلسات ومصادقة المستخدمين",
      "سياسات تغيير وإعادة تعيين كلمات السر"
    ],
    benefitsEn: [
      "Prevent unauthorized data access",
      "Complete historical audit trail for compliance",
      "Strict data privacy across departments"
    ],
    benefitsAr: [
      "حماية البيانات الحساسة من الوصول غير المصرح",
      "سجل تدقيق كامل ومؤرخ للمراجعة الرسمية",
      "خصوصية صارمة لبيانات الرواتب"
    ],
    accentColor: "from-indigo-500/20 to-purple-500/20"
  },
  {
    id: "localization",
    iconName: "Globe",
    badgeEn: "Localization",
    badgeAr: "التدقيق اللغوي والإقليمي",
    titleEn: "Native Arabic & English Localization",
    titleAr: "دعم أصلي للغة العربية والإنجليزية",
    descEn: "Full RTL and LTR user interfaces with localized date formats, regional social insurance formulas, tax brackets, and localized labels.",
    descAr: "واجهة مستخدم أصيلة تدعم اتجاهات RTL و LTR بالكامل مع تنسيق التواريخ والضرائب وتسهيل الاستخدام لكافة الموظفين.",
    subFeaturesEn: [
      "Native Arabic (RTL) Layout Engine",
      "Native English (LTR) Layout Engine",
      "Instant One-Click Language Switcher",
      "Localized Regional Date & Currency Formats",
      "Regional Tax & Insurance Rules Setup"
    ],
    subFeaturesAr: [
      "محرك واجهات أصيل باللغة العربية (RTL)",
      "محرك واجهات أصيل باللغة الإنجليزية (LTR)",
      "زر تبديل مباشر وسلس بين اللغتين",
      "تنسيق العملات والتواريخ الإقليمية",
      "ضبط قوانين الضرائب والتأمينات المحلية"
    ],
    benefitsEn: [
      "Seamless experience for regional workforces",
      "Instant language switching without data loss",
      "Full RTL support for Middle East enterprises"
    ],
    benefitsAr: [
      "تجربة استخدام مثالية لطاقم العمل الإقليمي",
      "تبديل سلس بين اللغتين دون فقدان البيانات",
      "دعم أصلي كامل للمؤسسات بالشرق الأوسط"
    ],
    accentColor: "from-cyan-500/20 to-teal-500/20"
  }
];
