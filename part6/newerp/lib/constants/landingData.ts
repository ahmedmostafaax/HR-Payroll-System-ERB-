export interface FeatureItem {
  id: string;
  iconName: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  badgeEn?: string;
  badgeAr?: string;
  highlight?: boolean;
}

export interface ModuleItem {
  id: string;
  iconName: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  descEn: string;
  descAr: string;
  featuresEn: string[];
  featuresAr: string[];
  gradient: string;
}

export interface WorkflowStep {
  step: number;
  id: string;
  iconName: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  badgeEn: string;
  badgeAr: string;
}

export interface PricingPlan {
  id: string;
  nameEn: string;
  nameAr: string;
  taglineEn: string;
  taglineAr: string;
  monthlyPrice: number;
  annualPrice: number;
  badgeEn?: string;
  badgeAr?: string;
  isPopular?: boolean;
  featuresEn: string[];
  featuresAr: string[];
  ctaEn: string;
  ctaAr: string;
}

export interface FAQItem {
  id: string;
  category: 'general' | 'payroll' | 'security' | 'accounting';
  questionEn: string;
  questionAr: string;
  answerEn: string;
  answerAr: string;
}

export interface TestimonialItem {
  id: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
  companyEn: string;
  companyAr: string;
  avatar: string;
  contentEn: string;
  contentAr: string;
  statsEn: string;
  statsAr: string;
}

export interface TechStackCategory {
  categoryEn: string;
  categoryAr: string;
  items: {
    name: string;
    version?: string;
    descEn: string;
    descAr: string;
    icon: string;
    color: string;
  }[];
}

export const HERO_STATS = [
  { value: 99.99, suffix: '%', labelEn: 'Uptime SLA', labelAr: 'معدل الجاهزية' },
  { value: 50, suffix: 'k+', labelEn: 'Employees Managed', labelAr: 'موظف تحت الإدارة' },
  { value: 120, suffix: 'M+$', labelEn: 'Payroll Processed', labelAr: 'رواتب مجهزة سنوياً' },
  { value: 0.2, suffix: 's', labelEn: 'API Latency', labelAr: 'سرعة الاستجابة' }
];

export const TRUSTED_COMPANIES = [
  { name: 'TechCorp Enterprise', logo: 'Building2' },
  { name: 'Global Logistics', logo: 'Ship' },
  { name: 'Fintech Capital', logo: 'Landmark' },
  { name: 'Omni Retail', logo: 'Store' },
  { name: 'HealthCare Plus', logo: 'Activity' },
  { name: 'Apex Solutions', logo: 'Zap' },
];

export const CORE_MODULES: ModuleItem[] = [
  {
    id: 'hr-core',
    iconName: 'Users',
    titleEn: 'Human Resources Core',
    titleAr: 'إدارة الموارد البشرية المركزية',
    subtitleEn: 'Comprehensive 360° Employee Lifecycle Management',
    subtitleAr: 'إدارة شاملة 360 درجة لدورة حياة الموظف',
    descEn: 'Centralize employee records, contracts, departments, hierarchy, and digital documents with strict RBAC access.',
    descAr: 'مركزية سجلات الموظفين والعقود والأقسام والهيكل التنظيمي والمستندات الرقمية مع صلاحيات وصول دقيقة.',
    featuresEn: [
      'Digital Employee Profile & 360 Records',
      'Organizational Chart & Department Hierarchy',
      'Contract Lifecycle & Custom Allowances',
      'Secure Document Vault with Expiry Alerts'
    ],
    featuresAr: [
      'ملف موظف رقمي كامل وسجلات 360 درجة',
      'هيكل تنظيمي شجري وتوزيع الأقسام',
      'إدارة عقود العمل والبدلات المخصصة',
      'مخزن مستندات آمن مع تنبيهات صلاحية الوثائق'
    ],
    gradient: 'from-indigo-500/20 via-purple-500/20 to-pink-500/20'
  },
  {
    id: 'attendance-shifts',
    iconName: 'Clock',
    titleEn: 'Smart Attendance & Shifts',
    titleAr: 'الحضور والانصراف الذكي والورديات',
    subtitleEn: 'Automated Real-Time Tracking & Shift Rules',
    subtitleAr: 'تتبع لحظي مؤتمت وقواعد ورديات مرنة',
    descEn: 'Support QR check-ins, multi-shifts, flexible grace minutes, late hours tracking, and automated overtime rules.',
    descAr: 'دعم تسجيل الحضور عبر QR، الورديات المتعددة، فترات السماح المرنة، تتبع التأخيرات، وقواعد ساعات الإضافي التلقائية.',
    featuresEn: [
      'QR Code & Location Verified Check-in',
      'Multi-shift & Flexible Working Hours',
      'Configurable Grace Minutes & Late Rules',
      'Real-time Overtime Calculation'
    ],
    featuresAr: [
      'تسجيل حضور عبر QR وتأكيد الموقع',
      'ورديات متعددة وساعات عمل مرنة',
      'دقائق سماح وقواعد تأخير قابلة للتخصيص',
      'احتساب آلي وسريع لساعات العمل الإضافي'
    ],
    gradient: 'from-blue-500/20 via-cyan-500/20 to-teal-500/20'
  },
  {
    id: 'leaves-absences',
    iconName: 'CalendarOff',
    titleEn: 'Leaves & Absence Engine',
    titleAr: 'إدارة الإجازات والغياب والعطلات',
    subtitleEn: 'Seamless Approval Workflows & Balance Tracking',
    subtitleAr: 'دورات موافقات سلسة وتتبع أرصدة الإجازات',
    descEn: 'Manage annual, sick, and custom leave types with automated balance deduction and penalty rules for unauthorized absences.',
    descAr: 'إدارة الإجازات السنوية والمرَضية والتخصيصية مع خصم تلقائي من الأرصدة وقواعد الخصم للغياب بدون إذن.',
    featuresEn: [
      'Automated Leave Balance Deductions',
      'Multi-tier Manager Approval Workflow',
      'Official Holidays Calendar Sync',
      'Unauthorized Absence Deduction Multipliers'
    ],
    featuresAr: [
      'خصم تلقائي ودقيق من رصيد الإجازات',
      'دورة موافقات متعددة المستويات',
      'مزامنة تقويم العطلات والإجازات الرسمية',
      'مُعاملات خصم الغياب بدون إذن'
    ],
    gradient: 'from-emerald-500/20 via-teal-500/20 to-green-500/20'
  },
  {
    id: 'payroll-engine',
    iconName: 'Calculator',
    titleEn: 'Next-Gen Payroll Engine',
    titleAr: 'محرك الرواتب والتعويضات المتقدم',
    subtitleEn: 'Zero-Error Gross-to-Net Calculations',
    subtitleAr: 'احتساب دقيق ومعدوم الأخطاء لصافي الراتب',
    descEn: 'Process monthly payroll runs with social insurance, tax brackets, allowances, overtime, and loan installments seamlessly.',
    descAr: 'معالجة دورات الرواتب الشهرية مع حساب التأمينات والشرائح الضريبية والبدلات والمكافآت وأقساط السُلف بسهولة.',
    featuresEn: [
      'Gross-to-Net Automated Calculation',
      'Social Insurance & Tax Brackets Compliance',
      'Automated Loan & Advance Deduction',
      'One-click Payslip Generation & Lock'
    ],
    featuresAr: [
      'حساب آلي كامل للراتب الإجمالي والصافي',
      'التزام كامل بالشرائح الضريبية والتأمينات',
      'استقطاع آلي لأقساط السُلف والقروض',
      'إصدار كشوف الرواتب وقفل الدورة بنقرة واحدة'
    ],
    gradient: 'from-amber-500/20 via-orange-500/20 to-red-500/20'
  },
  {
    id: 'financial-accounting',
    iconName: 'BookOpen',
    titleEn: 'General Ledger Accounting',
    titleAr: 'المحاسبة المالية ودفتر الاستاد العامة',
    subtitleEn: 'Automatic Journal Entries & Period Governance',
    subtitleAr: 'قيود يومية تلقائية وحوكمة الفترات المالية',
    descEn: 'Fully integrated General Ledger creating automatic balanced journal entries for payroll, bonuses, and loans instantly.',
    descAr: 'دفتر استاد عام متكامل يُولد قيود يومية متوازنة تلقائياً لمستحقات الرواتب والمكافآت والسُلف فور اعتمادها.',
    featuresEn: [
      'Multi-level Hierarchical Chart of Accounts',
      'Auto-generated Balanced Journal Entries',
      'Accounting Period Open & Lock Governance',
      'Multi-Branch & Multi-Company Ledger'
    ],
    featuresAr: [
      'دليل حسابات شجري متعدد المستويات',
      'إنشاء آلي لقيود اليومية المتوازنة',
      'حوكمة فتح وإغلاق الفترات المحاسبية',
      'دعم تعدد الشركات والفروع المحاسبية'
    ],
    gradient: 'from-violet-500/20 via-purple-500/20 to-fuchsia-500/20'
  },
  {
    id: 'employee-portal',
    iconName: 'UserCheck',
    titleEn: 'Employee Self-Service Portal',
    titleAr: 'بوابة الخدمة الذاتية للموظفين',
    subtitleEn: 'Empower Staff with Direct Requests & Mobile Access',
    subtitleAr: 'تمكين الموظفين من متابعة مستحقاتهم وتقديم الطلبات',
    descEn: 'Dedicated portal for staff to view contract terms, download payslips, submit leave/loan requests, and check attendance.',
    descAr: 'بوابة مخصصة للموظف لاستعراض تفاصيل العقد، تحميل كشوف الرواتب، تقديم طلبات الإجازات والسُلف، وتتبع الحضور.',
    featuresEn: [
      'Personal Profile & Contract Overview',
      'Download PDF Payslips Anytime',
      'One-tap Leave & Loan Submissions',
      'Instant In-app & Email Notifications'
    ],
    featuresAr: [
      'استعراض الملف الشخصي وتفاصيل العقد',
      'تحميل كشوف الرواتب PDF في أي وقت',
      'تقديم طلبات الإجازات والسُلف بنقرة',
      'إشعارات فورية عبر التطبيق والبريد'
    ],
    gradient: 'from-sky-500/20 via-blue-500/20 to-indigo-500/20'
  }
];

export const DETAILED_FEATURES: FeatureItem[] = [
  {
    id: 'f-1',
    iconName: 'ShieldCheck',
    titleEn: 'Enterprise RBAC & Security',
    titleAr: 'نظام الصلاحيات والحماية للمؤسسات',
    descEn: 'Granular role-based authorization for Super-Admins, HR Managers, Accountants, and Employees.',
    descAr: 'تحكم دقيق في الصلاحيات بناءً على الأدوار للمدراء الفائقين، مدراء الموارد البشرية، المحاسبين، والموظفين.',
    badgeEn: 'Security',
    badgeAr: 'الأمان',
    highlight: true
  },
  {
    id: 'f-2',
    iconName: 'History',
    titleEn: 'Comprehensive Audit Logs',
    titleAr: 'سجل التدقيق والمراجعة الشامل',
    descEn: 'Track every single action, modification, deletion, and login attempt with user timestamps.',
    descAr: 'تتبع وتوثيق كل عملية إضافة أو تعديل أو حذف أو محاولة دخول بالتاريخ والوقت وهُوية المستخدم.',
    badgeEn: 'Governance',
    badgeAr: 'الحوكمة'
  },
  {
    id: 'f-3',
    iconName: 'QrCode',
    titleEn: 'QR & Geo Attendance',
    titleAr: 'حضور رقمي عبر QR والموقع',
    descEn: 'Prevent proxy attendance using dynamic QR generation and location-verified check-ins.',
    descAr: 'منع الحضور الوهمي عبر توليد رموز QR ديناميكية وتأكيد الموقع الجغرافي.',
    badgeEn: 'Attendance',
    badgeAr: 'الحضور'
  },
  {
    id: 'f-4',
    iconName: 'Building',
    titleEn: 'Multi-Tenant & Multi-Branch',
    titleAr: 'تعدد الشركات والفروع والقطاعات',
    descEn: 'Manage multiple branches and entities under one single consolidated Cloud workspace.',
    descAr: 'إدارة فروع وشركات متعددة تحت بيئة سحابية واحدة ومجمّعة.',
    badgeEn: 'Enterprise',
    badgeAr: 'المؤسسات'
  },
  {
    id: 'f-5',
    iconName: 'Globe',
    titleEn: 'Full Arabic & English i18n',
    titleAr: 'دعم كامل للغة العربية والإنجليزية',
    descEn: 'Native RTL and LTR support with localized date formats, tax standards, and localized labels.',
    descAr: 'دعم أصلي متكامل للاتجاهات RTL و LTR مع تنسيق التواريخ والضرائب باللغتين.',
    badgeEn: 'Global',
    badgeAr: 'عالمي'
  },
  {
    id: 'f-6',
    iconName: 'Workflow',
    titleEn: 'Automated Accounting Sync',
    titleAr: 'ربط آلي مع القيود المحاسبية',
    descEn: 'Automated double-entry posting to debit and credit General Ledger accounts upon payroll approval.',
    descAr: 'ترحيل آلي مزدوج للقيود المحاسبية للجانبين المدين والدائن فور اعتماد الرواتب.',
    badgeEn: 'Accounting',
    badgeAr: 'المحاسبة',
    highlight: true
  }
];

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    step: 1,
    id: 'att-step',
    iconName: 'Clock',
    titleEn: '1. Attendance & Shift Tracking',
    titleAr: '1. تتبع الحضور والورديات',
    descEn: 'System collects daily check-in/out logs, calculating grace minutes, late hours, and overtime.',
    descAr: 'يجمع النظام سجلات الدخول والخروج اليومية، ويحسب دقائق السماح، التأخير، والإضافي.',
    badgeEn: 'Daily Data',
    badgeAr: 'بيانات يومية'
  },
  {
    step: 2,
    id: 'leave-step',
    iconName: 'CalendarCheck',
    titleEn: '2. Leaves & Absences Consolidation',
    titleAr: '2. دمج الإجازات والغياب',
    descEn: 'Approved leave requests are synced; unauthorized absences trigger penalty multipliers.',
    descAr: 'تُزامن الإجازات المعتمدة، وتُطبق معاملات الخصم التلقائي على الغياب بدون إذن.',
    badgeEn: 'Absence Rules',
    badgeAr: 'قواعد الغياب'
  },
  {
    step: 3,
    id: 'loan-step',
    iconName: 'Banknote',
    titleEn: '3. Loans & Advance Deductions',
    titleAr: '3. استقطاع قروض وسُلف الموظفين',
    descEn: 'Active loan installment schedules are retrieved and set for deduction in monthly summary.',
    descAr: 'استرجاع جداول أقساط السُلف المفتوحة وتجهيزها للخصم في التلخيص الشهري.',
    badgeEn: 'Financial Deductions',
    badgeAr: 'خصومات مالية'
  },
  {
    step: 4,
    id: 'bonus-step',
    iconName: 'Sparkles',
    titleEn: '4. Bonuses & Custom Allowances',
    titleAr: '4. المكافآت والبدلات المخصصة',
    descEn: 'Approved performance bonuses and contractual allowances are credited to earnings.',
    descAr: 'إضافة المكافآت المعتمدة والبدلات التعاقدية إلى إجمالي استحقاقات الموظف.',
    badgeEn: 'Earnings',
    badgeAr: 'المستحقات'
  },
  {
    step: 5,
    id: 'payroll-step',
    iconName: 'Cpu',
    titleEn: '5. Automated Payroll Processing',
    titleAr: '5. معالجة وتصفية الرواتب',
    descEn: 'The Payroll Engine runs Gross-to-Net formulas, subtracting insurance, taxes, and penalties.',
    descAr: 'ينفذ محرك الرواتب معادلات الصافي بعد استقطاع التأمينات والضرائب والجزاءات.',
    badgeEn: 'Engine Run',
    badgeAr: 'تشغيل المحرك'
  },
  {
    step: 6,
    id: 'approval-step',
    iconName: 'FileCheck',
    titleEn: '6. HR & Financial Approval',
    titleAr: '6. الاعتماد الإداري والمالي',
    descEn: 'Management reviews breakdown reports and approves the payroll batch to lock period.',
    descAr: 'يراجع المدراء التارير المفصلة ويعتمدون دورة الرواتب لقفل الفترة وحظر التعديل.',
    badgeEn: 'Approval',
    badgeAr: 'الاعتماد'
  },
  {
    step: 7,
    id: 'journal-step',
    iconName: 'FileSpreadsheet',
    titleEn: '7. Automatic Journal Entries',
    titleAr: '7. قيد اليومية التلقائي',
    descEn: 'System posts balanced Debit & Credit journal entries directly into the Chart of Accounts.',
    descAr: 'ينشئ النظام قيود يومية متوازنة في شجرة الحسابات دون أي تدخل يدوي.',
    badgeEn: 'GL Posting',
    badgeAr: 'ترحيل الاستاد'
  },
  {
    step: 8,
    id: 'report-step',
    iconName: 'PieChart',
    titleEn: '8. Financial Reports & Payslips',
    titleAr: '8. التقارير المالية وكشوف الموظفين',
    descEn: 'Generates bank transfer sheets, PDF payslips, and cost-center accounting analytical reports.',
    descAr: 'إصدار كشوفات تحويل البنوك، كشوف الرواتب PDF، وتقارير مراكز التكلفة المحاسبية.',
    badgeEn: 'Final Output',
    badgeAr: 'المخرجات النهائية'
  }
];

export const TECH_STACK_DATA: TechStackCategory[] = [
  {
    categoryEn: 'Frontend Architecture',
    categoryAr: 'بنية الواجهة الأمامية',
    items: [
      { name: 'Next.js 16', version: 'App Router', descEn: 'Server components, Turbopack, edge routing', descAr: 'مكونات السيرفر، التوجيه السريع، أداء فائق', icon: 'Zap', color: 'from-slate-100 to-slate-400' },
      { name: 'React 19', version: 'v19.2', descEn: 'Concurrent rendering, actions, optimistic UI', descAr: 'عرض متزامن، تفاعلات سريعة، واجهات فائقة', icon: 'Code', color: 'from-cyan-400 to-blue-500' },
      { name: 'Tailwind CSS v4', version: 'v4.0', descEn: 'Modern engine, container queries, sleek tokens', descAr: 'تنسيق عصري، تصميم مرن لكل الأجهزة', icon: 'Palette', color: 'from-sky-400 to-indigo-500' },
      { name: 'TypeScript', version: 'v5.0', descEn: 'Strict end-to-end type safety', descAr: 'أمان نمطي كامل يمنع الأخطاء البرمجية', icon: 'FileCode', color: 'from-blue-500 to-indigo-600' },
      { name: 'Framer Motion', version: 'v12.0', descEn: '60fps spring animations & scroll effects', descAr: 'تحريك سلس بمعدل 60 إطار في الثانية', icon: 'Layers', color: 'from-purple-400 to-pink-500' },
      { name: 'next-intl', version: 'i18n', descEn: 'Seamless Arabic RTL & English LTR switcher', descAr: 'تبديل سلس ومباشر بين العربية والإنجليزية', icon: 'Globe', color: 'from-emerald-400 to-teal-500' }
    ]
  },
  {
    categoryEn: 'Backend Architecture',
    categoryAr: 'بنية الخلفية والخوادم',
    items: [
      { name: 'Node.js', version: 'v20 LTS', descEn: 'High throughput event-driven engine', descAr: 'محرك عالي الأداء متعدد الطلبات', icon: 'Server', color: 'from-green-400 to-emerald-600' },
      { name: 'Express 5', version: 'v5.0', descEn: 'Modular API routing architecture', descAr: 'بنية API نمطية وقابلة للتوسع', icon: 'Cpu', color: 'from-slate-300 to-slate-500' },
      { name: 'PostgreSQL', version: 'v16', descEn: 'ACID compliant enterprise database', descAr: 'قاعدة بيانات عالية الأمان وموثوقة', icon: 'Database', color: 'from-blue-400 to-cyan-600' },
      { name: 'Sequelize ORM', version: 'v6', descEn: 'Relational model associations & transactions', descAr: 'إدارة النماذج والمعاملات المالية', icon: 'Box', color: 'from-indigo-400 to-purple-600' },
      { name: 'JWT & Bcrypt', version: 'Security', descEn: 'Stateless auth with salted passwords', descAr: 'تشفير عالي الأمان ومصادقة محمية', icon: 'Lock', color: 'from-amber-400 to-orange-500' },
      { name: 'Joi Engine', version: 'Validation', descEn: 'Strict API payload validation', descAr: 'تحقق محكم من بيانات الطلبات والمدخلات', icon: 'CheckCircle2', color: 'from-teal-400 to-cyan-500' }
    ]
  }
];

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    nameEn: 'Starter Cloud',
    nameAr: 'السحابي للبداءة',
    taglineEn: 'Ideal for growing teams needing core HR & Attendance.',
    taglineAr: 'مثالي للشركات الناشئة التي تحتاج لإدارة الموظفين والحضور.',
    monthlyPrice: 49,
    annualPrice: 39,
    featuresEn: [
      'Up to 25 Employees',
      'Employee Core Profiles & Documents',
      'QR Attendance & Shift Manager',
      'Basic Leave & Absence Tracking',
      'PDF Payslip Generation',
      'Email & Community Support'
    ],
    featuresAr: [
      'حتى 25 موظفاً',
      'إدارة الموظفين والمستندات',
      'حضور QR وإدارة الورديات',
      'تتبع الإجازات والغياب الأساسي',
      'إصدار كشوف الرواتب PDF',
      'دعم عبر البريد الإلكتروني'
    ],
    ctaEn: 'Start Free Trial',
    ctaAr: 'ابدأ التجربة المجانية'
  },
  {
    id: 'professional',
    nameEn: 'Professional HR & Payroll',
    nameAr: 'احترافي الموارد والرواتب',
    taglineEn: 'Complete Payroll Engine with Loan & Bonus Management.',
    taglineAr: 'محرك رواتب كامل مع إدارة السُلف والمكافآت.',
    monthlyPrice: 129,
    annualPrice: 99,
    isPopular: true,
    badgeEn: 'Most Popular',
    badgeAr: 'الأكثر طلباً',
    featuresEn: [
      'Up to 150 Employees',
      'All Starter Features Included',
      'Next-Gen Automated Payroll Engine',
      'Insurance & Tax Brackets Compliance',
      'Loan & Bonus Automated Deductions',
      'Employee Self-Service Mobile Portal',
      'Priority 24/7 Support'
    ],
    featuresAr: [
      'حتى 150 موظفاً',
      'جميع ميزات الخطة السحابية الأساسية',
      'محرك الرواتب الآلي المتقدم',
      'الالتزام بالتأمينات والشرائح الضريبية',
      'إدارة السُلف والمكافآت التلقائية',
      'بوابة الخدمة الذاتية للموظفين',
      'دعم فني أولوية 24/7'
    ],
    ctaEn: 'Upgrade to Pro',
    ctaAr: 'اشترك الآن في الاحترافية'
  },
  {
    id: 'enterprise',
    nameEn: 'Enterprise Suite',
    nameAr: 'باقة المؤسسات والشاملة',
    taglineEn: 'Full Accounting, General Ledger, Multi-Branch & Custom SLA.',
    taglineAr: 'المحاسبة المالية الكاملة، شجرة الحسابات، وتعدد الفروع.',
    monthlyPrice: 299,
    annualPrice: 249,
    featuresEn: [
      'Unlimited Employees',
      'All Professional Features Included',
      'General Ledger & Chart of Accounts',
      'Automatic Journal Entry Posting',
      'Multi-Company & Multi-Branch Support',
      'Role-Based RBAC & Audit Trail Logs',
      'Dedicated Account Manager & SLA'
    ],
    featuresAr: [
      'عدد موظفين غير محدود',
      'جميع ميزات الخطة الاحترافية',
      'دفتر الاستاد العام وشجرة الحسابات',
      'ترحيل القيود المحاسبية التلقائي',
      'دعم تعدد الشركات والفروع',
      'صلاحيات RBAC كاملة وسجلات التدقيق',
      'مدير حساب مخصص واتفاقية مستوى الخدمة'
    ],
    ctaEn: 'Contact Enterprise Sales',
    ctaAr: 'تواصل مع مبيعات المؤسسات'
  }
];

export const TESTIMONIALS_DATA: TestimonialItem[] = [
  {
    id: 't-1',
    nameEn: 'Sari Mansour',
    nameAr: 'ساري منصور',
    roleEn: 'VP of People Operations',
    roleAr: 'نائب رئيس العمليات البشرية',
    companyEn: 'Apex Global Technologies',
    companyAr: 'تقنيات أيبكس العالمية',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    contentEn: 'ERB Cloud eliminated 95% of our monthly payroll computation errors. The automatic journal entry posting into our General Ledger saved our finance team over 40 hours every single month.',
    contentAr: 'قضى نظام ERB Cloud على 95% من أخطاء احتساب الرواتب الشهرية. كما وفر ترحيل القيود المحاسبية التلقائي لدفتر الاستاد أكثر من 40 ساعة عمل شهرياً لفريق المالية.',
    statsEn: 'Saved 40+ Hours / Month',
    statsAr: 'توفير 40+ ساعة شهرياً'
  },
  {
    id: 't-2',
    nameEn: 'Khaled Al-Otaibi',
    nameAr: 'خالد العتيبي',
    roleEn: 'Chief Financial Officer',
    roleAr: 'المدير المالي التنفيذي',
    companyEn: 'Gulf Horizon Holdings',
    companyAr: 'مجموعة أفق الخليج القابضة',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    contentEn: 'The seamless integration between Attendance, Leave Absences, Loans, and Payroll is pure engineering art. The compliance with local tax and insurance laws gives us total peace of mind.',
    contentAr: 'التكامل السلس بين الحضور والانصراف، الإجازات، السُلف، والرواتب هو تحفة هندسية. الامتثال الكامل لقوانين الضرائب والتأمينات يمنحنا راحة بال تامة.',
    statsEn: '100% Tax & Insurance Compliant',
    statsAr: 'امتثال ضريبي وتأميني 100%'
  },
  {
    id: 't-3',
    nameEn: 'Nour El-Din Hassan',
    nameAr: 'نور الدين حسن',
    roleEn: 'Lead HR Manager',
    roleAr: 'كبير مدراء الموارد البشرية',
    companyEn: 'Omni Retail Middle East',
    companyAr: 'أومني للتجزئة الشرق الأوسط',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200',
    contentEn: 'Our 1,200+ employees love the Employee Portal. Requesting leaves, checking attendance, and downloading PDF payslips takes literally seconds from any mobile device.',
    contentAr: 'أكثر من 1,200 موظف لدينا يعشقون بوابة الخدمة الذاتية. تقديم طلبات الإجازات، متابعة الحضور، وتحميل كشوف الرواتب يتم في ثوانٍ من الهاتف المحمول.',
    statsEn: '1,200+ Active Users',
    statsAr: 'أكثر من 1,200 موظف نشط'
  }
];

export const FAQ_DATA: FAQItem[] = [
  {
    id: 'faq-1',
    category: 'general',
    questionEn: 'How does ERB Cloud handle multi-branch companies?',
    questionAr: 'كيف يتعامل ERB Cloud مع الشركات ذات الفروع المتعددة؟',
    answerEn: 'ERB Cloud supports a consolidated multi-tenant and multi-branch architecture. You can set up parent companies, sub-branches, and department hierarchies while retaining centralized reporting and independent access permissions.',
    answerAr: 'يدعم ERB Cloud بنية متعددة الشركات والفروع بكفاءة عالية. يمكنك إعداد شركات قابضة وفروع تابعة مع تحديد الهيكل التنظيمي مع الاحتفاظ بالتقارير المجمّعة وصلاحيات الوصول المستقلة.'
  },
  {
    id: 'faq-2',
    category: 'payroll',
    questionEn: 'How are overtime, late hours, and absences calculated in payroll runs?',
    questionAr: 'كيف يتم احتساب الإضافي والتأخيرات والغياب في دورة الرواتب؟',
    answerEn: 'Our Payroll Engine automatically fetches data from the Monthly Payroll Summary. Late minutes past the shift grace period are converted into salary hourly deductions, overtime hours are multiplied by hourly rates, and unauthorized absences trigger configured day multipliers.',
    answerAr: 'يجلب محرك الرواتب البيانات تلقائياً من التلخيص الشهري. تُحول دقائق التأخير بعد فترة السماح لخصومات بالساعة، وتُضرب ساعات الإضافي في معمل الأجر، بينما يطبق الخصم المعتمد على أيام الغياب بدون إذن.'
  },
  {
    id: 'faq-3',
    category: 'accounting',
    questionEn: 'Does ERB Cloud automatically post Journal Entries into the General Ledger?',
    questionAr: 'هل يرحل ERB Cloud قيود اليومية تلقائياً لدفتر الاستاد العام؟',
    answerEn: 'Yes! Upon approving any monthly payroll run or disbursed loan/bonus, ERB Cloud generates balanced double-entry Journal Entries (Debit Expense accounts vs Credit Liability/Cash accounts) using codes from your configured Chart of Accounts.',
    answerAr: 'نعم! فور اعتماد أي دورة رواتب شهرية أو صرف سُلفة/مكافأة، ينشئ ERB Cloud قيود يومية متوازنة (مدين ودائن) وموجهة تلقائياً للأكواد في شجرة الحسابات المعتمدة.'
  },
  {
    id: 'faq-4',
    category: 'security',
    questionEn: 'How secure is our company data and audit tracking?',
    questionAr: 'ما مدى أمان بيانات الشركة وسجلات التدقيق والمراجعة؟',
    answerEn: 'Data is protected with enterprise JWT token authentication, Bcrypt password hashing, PostgreSQL ACID compliance, and a strict Audit Trail system that logs every creation, edit, or deletion timestamped by user IP and ID.',
    answerAr: 'البيانات محمية بمصادقة JWT المشفرة، وتشفير Bcrypt لكلمات السر، وامتثال PostgreSQL الشديد، بالإضافة لسجل تدقيق Audit Log يوثق كل إضافة أو تعديل بالتاريخ والوقت وعنوان IP.'
  },
  {
    id: 'faq-5',
    category: 'payroll',
    questionEn: 'Can we customize allowances, insurance rates, and tax brackets?',
    questionAr: 'هل يمكننا تخصيص البدلات، نسب التأمينات، والشرائح الضريبية؟',
    answerEn: 'Absolutely. You can define unlimited custom allowance types (housing, transportation, nature of work), configure percentage-based or flat social insurance rates, and adjust tax bracket formulas to match local government regulations.',
    answerAr: 'بالتأكيد. يمكنك تعريف أنواع بدلات غير محدودة (سكن، انتقال، طبيعة عمل)، وتخصيص نسب التأمينات الاجتماعية والشرائح الضريبية وفقاً للأنظمة واللوائح المحلية.'
  }
];
