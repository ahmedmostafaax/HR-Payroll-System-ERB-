"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  Mail,
  FileText,
  Globe,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Loader2,
  Navigation,
  ExternalLink,
} from "lucide-react";

import { RoleGuard, ConfirmDialog } from "@/components/shared";
import { getUser } from "@/lib/auth";
import { companyService } from "@/lib/services/companyService";
import type { Company } from "@/lib/services/entities";
import MapPicker from "@/components/map/MapPicker";
import CompanyMapModal from "@/components/map/CompanyMapModal";
import { toast } from "sonner";

export default function CompaniesPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";
  const currentUser = getUser();
  const isSuperAdmin = currentUser?.role === "SUPER-ADMIN";

  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Map viewer modal state
  const [viewMapCompany, setViewMapCompany] = useState<Company | null>(null);

  // Delete confirm state
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form Fields state
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    latitude: null as number | null,
    longitude: null as number | null,
    phone: "",
    email: "",
    commercial_register: "",
    tax_number: "",
    website: "",
    notes: "",
    geofence_radius_meters: 500 as number | null,
    isActive: true,
  });

  // Fetch Companies list
  const fetchCompanies = async () => {
    setIsLoading(true);
    try {
      const res = await companyService.getAll();
      if (res && res.data) {
        setCompanies(res.data);
      }
    } catch (err: any) {
      console.error("Error fetching companies:", err);
      toast.error(isAr ? "حدث خطأ أثناء تحميل الشركات" : "Failed to load companies");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  // Filtered companies list
  const filteredCompanies = useMemo(() => {
    return companies.filter((comp) => {
      const matchesSearch =
        !searchQuery ||
        comp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (comp.address && comp.address.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (comp.phone && comp.phone.includes(searchQuery)) ||
        (comp.email && comp.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (comp.commercial_register && comp.commercial_register.includes(searchQuery));

      const matchesStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "active"
          ? comp.isActive
          : !comp.isActive;

      return matchesSearch && matchesStatus;
    });
  }, [companies, searchQuery, statusFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = companies.length;
    const active = companies.filter((c) => c.isActive).length;
    const withGps = companies.filter((c) => c.latitude && c.longitude).length;
    return { total, active, withGps };
  }, [companies]);

  // Open Form Modal for Create / Edit
  const handleOpenForm = (company?: Company) => {
    if (company) {
      setSelectedCompany(company);
      setFormData({
        name: company.name || "",
        address: company.address || "",
        latitude: company.latitude !== undefined && company.latitude !== null ? Number(company.latitude) : null,
        longitude: company.longitude !== undefined && company.longitude !== null ? Number(company.longitude) : null,
        phone: company.phone || "",
        email: company.email || "",
        commercial_register: company.commercial_register || "",
        tax_number: company.tax_number || "",
        website: company.website || "",
        notes: company.notes || "",
        geofence_radius_meters:
          company.geofence_radius_meters !== undefined && company.geofence_radius_meters !== null
            ? Number(company.geofence_radius_meters)
            : 500,
        isActive: company.isActive ?? true,
      });
    } else {
      setSelectedCompany(null);
      setFormData({
        name: "",
        address: "",
        latitude: null,
        longitude: null,
        phone: "",
        email: "",
        commercial_register: "",
        tax_number: "",
        website: "",
        notes: "",
        geofence_radius_meters: 500,
        isActive: true,
      });
    }
    setIsFormOpen(true);
  };

  // Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error(isAr ? "يرجى إدخال اسم الشركة" : "Company name is required");
      return;
    }

    setIsSubmitting(true);
    try {
      if (selectedCompany) {
        await companyService.update(selectedCompany.id, formData);
        toast.success(isAr ? "تم تحديث بيانات الشركة بنجاح" : "Company updated successfully");
      } else {
        await companyService.create(formData);
        toast.success(isAr ? "تم إضافة الشركة بنجاح" : "Company created successfully");
      }
      setIsFormOpen(false);
      fetchCompanies();
    } catch (err: any) {
      console.error("Submit error:", err);
      toast.error(err?.response?.data?.message || (isAr ? "حدث خطأ أثناء الحفظ" : "Save failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete action
  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await companyService.delete(deleteId);
      toast.success(isAr ? "تم حذف الشركة بنجاح" : "Company deleted successfully");
      setDeleteId(null);
      fetchCompanies();
    } catch (err: any) {
      console.error("Delete error:", err);
      toast.error(isAr ? "فشل في حذف الشركة" : "Failed to delete company");
    } finally {
      setIsDeleting(false);
    }
  };

  // Handle location update from map picker
  const handleLocationSelect = (lat: number, lng: number, address?: string) => {
    setFormData((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      address: address || prev.address,
    }));
  };

  return (
    <RoleGuard permission="read:settings">
      <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Building2 className="w-7 h-7 text-blue-600 dark:text-blue-400" />
              <span>إدارة الشركات والفروع</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              إضافة وتعديل بيانات الشركات وتحديد موقعها الجغرافي عبر خريطة الـ GPS التفاعلية
            </p>
          </div>

          {isSuperAdmin && (
            <button
              onClick={() => handleOpenForm()}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة شركة جديدة</span>
            </button>
          )}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">إجمالي الشركات</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">{stats.total}</h3>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">الشركات النشطة</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">{stats.active}</h3>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 rounded-xl">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">محددة على الخريطة (GPS)</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">{stats.withGps}</h3>
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[260px] relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الشركة، العنوان، الهاتف، أو السجل التجاري..."
              className="w-full text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pr-9 pl-4 py-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3.5" />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setStatusFilter("all")}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                statusFilter === "all"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              الكل ({stats.total})
            </button>
            <button
              onClick={() => setStatusFilter("active")}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                statusFilter === "active"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              نشط ({stats.active})
            </button>
            <button
              onClick={() => setStatusFilter("inactive")}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                statusFilter === "inactive"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200"
              }`}
            >
              غير نشط ({stats.total - stats.active})
            </button>
          </div>
        </div>

        {/* Companies Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-16 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm font-medium">جاري تحميل جدول الشركات...</p>
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="py-16 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
              <Building2 className="w-12 h-12 stroke-[1.2] text-slate-400" />
              <p className="text-base font-semibold text-slate-700 dark:text-slate-300">لا توجد شركات مضافة</p>
              <p className="text-xs text-slate-400 max-w-sm">
                لم يتم العثور على أي نتائج طابقة للبحث. يمكنك إضافة أول شركة بالضغط على زر إضافة.
              </p>
              <button
                onClick={() => handleOpenForm()}
                className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-xl transition-colors"
              >
                إضافة شركة جديدة
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 text-xs font-semibold uppercase border-b border-slate-200/80 dark:border-slate-800">
                  <tr>
                    <th className="py-3.5 px-4">#</th>
                    <th className="py-3.5 px-4">اسم الشركة</th>
                    <th className="py-3.5 px-4">العنوان و GPS</th>
                    <th className="py-3.5 px-4">الهاتف والبريد</th>
                    <th className="py-3.5 px-4">السجل / الرقم الضريبي</th>
                    <th className="py-3.5 px-4">الحالة</th>
                    <th className="py-3.5 px-4 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredCompanies.map((company, index) => {
                    const hasGps = company.latitude && company.longitude;
                    return (
                      <tr
                        key={company.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-4 px-4 font-medium text-slate-400 text-xs">{index + 1}</td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-base shrink-0 border border-blue-200 dark:border-blue-800">
                              {company.name.charAt(0)}
                            </div>
                            <div>
                              <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                                {company.name}
                              </h4>
                              {company.website && (
                                <a
                                  href={company.website.startsWith("http") ? company.website : `https://${company.website}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 mt-0.5"
                                >
                                  <Globe className="w-3 h-3" />
                                  <span>{company.website}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="space-y-1 max-w-xs">
                            <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-1">
                              {company.address || "غير محدد"}
                            </p>
                            {hasGps ? (
                              <button
                                onClick={() => setViewMapCompany(company)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-[11px] font-mono rounded-lg border border-blue-200 dark:border-blue-800 transition-colors"
                                title="عرض الموقع المكتشف على الخريطة التفاعلية"
                              >
                                <MapPin className="w-3 h-3 text-blue-600" />
                                <span>
                                  [{Number(company.latitude).toFixed(4)}, {Number(company.longitude).toFixed(4)}]
                                </span>
                                <ExternalLink className="w-3 h-3 ml-0.5" />
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> بدون إحداثيات GPS
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600 dark:text-slate-300">
                          <div className="space-y-1">
                            {company.phone && (
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                <span className="font-mono">{company.phone}</span>
                              </div>
                            )}
                            {company.email && (
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-slate-400" />
                                <span>{company.email}</span>
                              </div>
                            )}
                            {!company.phone && !company.email && <span className="text-slate-400">—</span>}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-xs text-slate-600 dark:text-slate-300">
                          <div className="space-y-1">
                            {company.commercial_register && (
                              <div>
                                <span className="text-slate-400">سجل: </span>
                                <span className="font-mono font-medium">{company.commercial_register}</span>
                              </div>
                            )}
                            {company.tax_number && (
                              <div>
                                <span className="text-slate-400">ضريبي: </span>
                                <span className="font-mono font-medium">{company.tax_number}</span>
                              </div>
                            )}
                            {!company.commercial_register && !company.tax_number && (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          {company.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>نشط</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>غير نشط</span>
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {hasGps && (
                              <button
                                onClick={() => setViewMapCompany(company)}
                                className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
                                title="معاينة الموقع على الخريطة"
                              >
                                <Navigation className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenForm(company)}
                              className="p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                              title="تعديل الشركة"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {isSuperAdmin && (
                              <button
                                onClick={() => setDeleteId(company.id)}
                                className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                                title="حذف الشركة"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Form for Add/Edit Company with Interactive Map */}
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl my-8 overflow-hidden flex flex-col">
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">
                      {selectedCompany ? "تعديل بيانات الشركة" : "إضافة شركة جديدة"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      أدخل تفاصيل الشركة وحدد عنوانها وإحداثيات الـ GPS من الخريطة
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
                {/* Basic Info */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                    البيانات الأساسية
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        اسم الشركة <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="مثال: شركة الحلول التقنية المتقدمة"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        رقم الهاتف
                      </label>
                      <input
                        type="text"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="مثال: 01012345678"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        البريد الإلكتروني
                      </label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="info@company.com"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        الموقع الإلكتروني
                      </label>
                      <input
                        type="text"
                        value={formData.website}
                        onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                        placeholder="www.company.com"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Legal & Registration */}
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                    بيانات السجل والضرائب
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        رقم السجل التجاري
                      </label>
                      <input
                        type="text"
                        value={formData.commercial_register}
                        onChange={(e) => setFormData({ ...formData, commercial_register: e.target.value })}
                        placeholder="مثال: 1029384"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        الرقم الضريبي
                      </label>
                      <input
                        type="text"
                        value={formData.tax_number}
                        onChange={(e) => setFormData({ ...formData, tax_number: e.target.value })}
                        placeholder="مثال: 394-827-109"
                        className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Map & Location section */}
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-4 h-4" />
                      <span>تحديد العنوان وموقع الجي بي إس (GPS) من الخريطة</span>
                    </h4>
                  </div>

                  {/* Text address */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      العنوان المكتوب
                    </label>
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      placeholder="العنوان تفصيلياً (يتم تحديثه تلقائياً عند النقر على الخريطة)..."
                      className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {/* Coordinates & Geofence Radius manual edit */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        خط العرض (Latitude)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={formData.latitude ?? ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            latitude: e.target.value !== "" ? parseFloat(e.target.value) : null,
                          })
                        }
                        placeholder="30.0444"
                        className="w-full text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        خط الطول (Longitude)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={formData.longitude ?? ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            longitude: e.target.value !== "" ? parseFloat(e.target.value) : null,
                          })
                        }
                        placeholder="31.2357"
                        className="w-full text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        نصف قطر نطاق التسجيل المسموح (بالمتر)
                      </label>
                      <input
                        type="number"
                        min={10}
                        step={10}
                        value={formData.geofence_radius_meters ?? 500}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            geofence_radius_meters: e.target.value !== "" ? parseInt(e.target.value, 10) : 500,
                          })
                        }
                        placeholder="500"
                        className="w-full text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Interactive Map Picker Component */}
                  <MapPicker
                    latitude={formData.latitude}
                    longitude={formData.longitude}
                    address={formData.address}
                    radiusMeters={formData.geofence_radius_meters}
                    onLocationSelect={handleLocationSelect}
                    height="280px"
                  />
                </div>

                {/* Notes & Status */}
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ملاحظات إضافة
                    </label>
                    <textarea
                      rows={2}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="أي ملاحظات تفصيلية أو تعليمات إضافية للمقر..."
                      className="w-full text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="isActive"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                    />
                    <label htmlFor="isActive" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      شركة نشطة وتظهر في الخيارات والنظام
                    </label>
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-xl transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-2 shadow-lg shadow-blue-500/20"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{selectedCompany ? "حفظ التعديلات" : "إضافة الشركة"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View Map Modal */}
        <CompanyMapModal
          company={viewMapCompany}
          isOpen={!!viewMapCompany}
          onClose={() => setViewMapCompany(null)}
        />

        {/* Delete Confirmation Dialog */}
        <ConfirmDialog
          open={!!deleteId}
          title="حذف الشركة"
          description="هل أنت تأكد من رغبتك في حذف هذه الشركة؟ لا يمكن التراجع عن هذا الإجراء."
          onConfirm={handleDelete}
          onCancel={() => setDeleteId(null)}
          loading={isDeleting}
        />
      </div>
    </RoleGuard>
  );
}
