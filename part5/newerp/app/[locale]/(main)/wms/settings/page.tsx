"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Loader2, Plus, Save, ShieldAlert, ShieldCheck, Trash2, Edit2 } from "lucide-react";
import {
  PageHeader,
  CompanyFilterSelect,
  ConfirmDialog,
  SearchableSelect,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useWmsAccessStore, type WmsPermissionCatalogItem } from "@/lib/wmsAuthStore";
import { hasFreshApiCache } from "@/lib/apiCache";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { notify, type ApiErrorLike } from "@/lib/toast";
import {
  userService,
  wmsAssignmentService,
  wmsSettingsService,
  wmsWarehouseService,
  type WmsPostingAccount,
  type WmsSettings,
  type WmsWarehouse,
  type WmsWarehouseAssignment,
} from "@/lib/services";
import Loading from "@/components/ui/Loading";

export default function WmsSettingsPage() {
  const params = useParams();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManageAssignments = canWithWmsAccess(user, wmsAccess, "manage:wmsAssignments");
  const canManageSettings = canWithWmsAccess(user, wmsAccess, "manage:wmsSettings");
  const companyFilter = useCompanyFilter(isAr);

  const [tab, setTab] = useState<"settings" | "managers">("settings");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Settings form state
  const [form, setForm] = useState<Partial<WmsSettings>>({});
  const [postingAccounts, setPostingAccounts] = useState<WmsPostingAccount[]>([]);

  // Warehouse Manager Assignments state
  const [assignments, setAssignments] = useState<WmsWarehouseAssignment[]>([]);
  const [usersList, setUsersList] = useState<{ id: number; name: string; email?: string; role: string }[]>([]);
  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [catalog, setCatalog] = useState<WmsPermissionCatalogItem[]>([]);
  const [defaultPerms, setDefaultPerms] = useState<string[]>([]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editingAssign, setEditingAssign] = useState<WmsWarehouseAssignment | null>(null);
  const [assignUserId, setAssignUserId] = useState("");
  const [assignWarehouseId, setAssignWarehouseId] = useState("");
  const [assignAllWh, setAssignAllWh] = useState(false);
  const [assignPerms, setAssignPerms] = useState<string[]>([]);
  const [assignActive, setAssignActive] = useState(true);
  const [assignNotes, setAssignNotes] = useState("");
  const [assignSaving, setAssignSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WmsWarehouseAssignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!hasFreshApiCache("/wms/settings", companyFilter.companyParam)) setLoading(true);
    try {
      const data = await wmsSettingsService.get(companyFilter.companyParam);
      setForm(data.settings);
      setPostingAccounts(data.postingAccounts ?? []);
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setLoading(false);
    }
  }, [companyFilter.companyParam]);

  const loadManagers = useCallback(async () => {
    if (!canManageAssignments) return;
    try {
      const [assignRes, presetRes, whRes, usrRes] = await Promise.all([
        wmsAssignmentService.getAll({ limit: 200, ...companyFilter.companyParam }),
        wmsAssignmentService.getPresets(),
        wmsWarehouseService.getAll({ limit: 200, ...companyFilter.companyParam }),
        userService.getAll({ limit: 500 }),
      ]);
      setAssignments(assignRes.data ?? []);
      setCatalog(presetRes.permissionCatalog ?? []);
      setDefaultPerms(presetRes.defaultPermissions ?? []);
      setWarehouses(whRes.data ?? []);
      setUsersList(usrRes.data ?? []);
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    }
  }, [canManageAssignments, companyFilter.companyParam]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadSettings();
    });
    return () => {
      active = false;
    };
  }, [loadSettings]);

  useEffect(() => {
    let active = true;
    if (tab === "managers") {
      Promise.resolve().then(() => {
        if (active) void loadManagers();
      });
    }
    return () => {
      active = false;
    };
  }, [tab, loadManagers]);

  const accountOptions = useMemo(
    () => postingAccounts.map((a) => ({ label: `${a.code} - ${a.name}`, value: a.code })),
    [postingAccounts]
  );

  const userOptions = useMemo(
    () =>
      usersList
        .filter((u) => u.role !== "SUPER-ADMIN")
        .map((u) => ({
          label: `${u.name} (${u.role}${u.email ? ` · ${u.email}` : ""})`,
          value: String(u.id),
        })),
    [usersList]
  );

  const warehouseOptions = useMemo(
    () =>
      warehouses.map((w) => ({
        label: `${w.code} - ${w.name}`,
        value: String(w.id),
      })),
    [warehouses]
  );

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await wmsSettingsService.update({
        ...form,
        ...(companyFilter.isSuperAdmin && companyFilter.selectedCompanyId
          ? { company_id: Number(companyFilter.selectedCompanyId) }
          : {}),
      });
      notify.success(isAr ? "تم حفظ إعدادات المخازن بنجاح" : "WMS settings saved");
      await loadSettings();
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setSaving(false);
    }
  };

  const openCreateAssign = () => {
    setEditingAssign(null);
    setAssignUserId("");
    setAssignWarehouseId("");
    setAssignAllWh(false);
    setAssignPerms([...defaultPerms]);
    setAssignActive(true);
    setAssignNotes("");
    setAssignModalOpen(true);
  };

  const openEditAssign = (row: WmsWarehouseAssignment) => {
    setEditingAssign(row);
    setAssignUserId(String(row.user_id));
    setAssignWarehouseId(row.warehouse_id ? String(row.warehouse_id) : "");
    setAssignAllWh(row.all_warehouses);
    setAssignPerms(Array.isArray(row.permissions_json) ? row.permissions_json : []);
    setAssignActive(row.is_active);
    setAssignNotes(row.notes ?? "");
    setAssignModalOpen(true);
  };

  const toggleAssignPerm = (key: string) => {
    setAssignPerms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleSaveAssignment = async () => {
    if (!editingAssign && !assignUserId) {
      notify.error(isAr ? "اختر المستخدم أولاً" : "Select a user first");
      return;
    }
    if (!assignAllWh && !assignWarehouseId) {
      notify.error(isAr ? "اختر المخزن أو فعّل الوصول لجميع المخازن" : "Select a warehouse or enable all warehouses");
      return;
    }
    setAssignSaving(true);
    try {
      if (editingAssign) {
        await wmsAssignmentService.update(editingAssign.id, {
          all_warehouses: assignAllWh,
          warehouse_id: assignAllWh ? null : Number(assignWarehouseId),
          permissions_json: assignPerms,
          is_active: assignActive,
          notes: assignNotes || null,
        });
        notify.success(isAr ? "تم تحديث صلاحيات مدير المخزن" : "Assignment updated");
      } else {
        await wmsAssignmentService.create({
          user_id: Number(assignUserId),
          all_warehouses: assignAllWh,
          warehouse_id: assignAllWh ? null : Number(assignWarehouseId),
          wms_role: "WAREHOUSE_MANAGER",
          permissions_json: assignPerms,
          is_active: assignActive,
          notes: assignNotes || null,
        });
        notify.success(isAr ? "تم تعيين مدير المخزن بنجاح" : "Warehouse manager assigned");
      }
      setAssignModalOpen(false);
      await loadManagers();
      await loadWmsAccess(true);
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setAssignSaving(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:wmsSettings">
      <div className="p-6 space-y-6">
        <PageHeader
          title={isAr ? "إعدادات المخازن ومديرو المخازن" : "WMS Settings & Warehouse Managers"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "الإعدادات" : "Settings" },
          ]}
        />
        <p className="text-sm text-slate-500 -mt-3">
          {isAr
            ? "إعداد سياسات التكلفة والحسابات المحاسبية وتعيين صلاحيات مدير مخزن (WAREHOUSE_MANAGER)"
            : "Configure costing & GL mapping and manage WAREHOUSE_MANAGER scoped assignments"}
        </p>

        <CompanyFilterSelect
          visible={companyFilter.isSuperAdmin}
          options={companyFilter.companyOptions}
          value={companyFilter.selectedCompanyId}
          onChange={companyFilter.setSelectedCompanyId}
          isAr={isAr}
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "settings"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {isAr ? "السياسات والحسابات المحاسبية" : "Operational & GL Settings"}
          </button>
          {canManageAssignments && (
            <button
              type="button"
              onClick={() => setTab("managers")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                tab === "managers"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              {isAr ? "مديرو المخازن (WAREHOUSE_MANAGER)" : "Warehouse Managers & Scoping"}
            </button>
          )}
        </div>

        {tab === "settings" ? (
          loading ? (
            <Loading className="min-h-[240px]" />
          ) : (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  {isAr ? "السياسات التشغيلية وتقييم التكلفة" : "Operational & Costing Policies"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      {isAr ? "طريقة حساب التكلفة" : "Costing Method"}
                    </label>
                    <SearchableSelect
                      searchable={false}
                      options={[
                        {
                          value: "weighted_average",
                          label: isAr
                            ? "المتوسط المرجح المتحرك (Weighted Average Cost)"
                            : "Moving Weighted Average (WAC)",
                        },
                        { value: "fifo", label: "FIFO" },
                      ]}
                      value={form.default_costing_method ?? "weighted_average"}
                      onChange={(val) =>
                        setForm((p) => ({
                          ...p,
                          default_costing_method: val === "fifo" ? "fifo" : "weighted_average",
                        }))
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      {isAr ? "نمط القيد المحاسبي عند الاستلام" : "GRN Accounting Mode"}
                    </label>
                    <SearchableSelect
                      searchable={false}
                      options={[
                        { value: "grni", label: "GRNI (2102)" },
                        {
                          value: "ap",
                          label: isAr ? "ذمم الموردين مباشرة (2101)" : "Direct Supplier AP (2101)",
                        },
                      ]}
                      value={form.grn_accounting_mode ?? "grni"}
                      onChange={(val) =>
                        setForm((p) => ({
                          ...p,
                          grn_accounting_mode: val === "ap" ? "ap" : "grni",
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                  {(
                    [
                      {
                        key: "allow_negative_stock",
                        ar: "السماح بالرصيد السالب",
                        en: "Allow Negative Stock",
                      },
                      {
                        key: "require_issue_approval",
                        ar: "يتطلب اعتماد أذون الصرف",
                        en: "Require Issue Approval",
                      },
                      {
                        key: "require_adjustment_approval",
                        ar: "يتطلب اعتماد تسويات الجرد",
                        en: "Require Adjustment Approval",
                      },
                      {
                        key: "two_step_transfer",
                        ar: "تحويل على خطوتين (صرف ← استلام)",
                        en: "Two-Step Inter-Warehouse Transfer",
                      },
                      {
                        key: "auto_post_gl",
                        ar: "ترحيل القيود المحاسبية تلقائياً",
                        en: "Auto-Post GL Journal Entries",
                      },
                    ] as const
                  ).map((item) => {
                    const checked = Boolean(form[item.key]);
                    return (
                      <label
                        key={item.key}
                        className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 cursor-pointer hover:bg-slate-100/70"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, [item.key]: e.target.checked }))
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                        <span className="text-xs font-semibold text-slate-800">
                          {isAr ? item.ar : item.en}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  {isAr ? "ربط حسابات دليل الحسابات (GL Mapping)" : "GL Accounts Mapping"}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(
                    [
                      { key: "inventory_account_code", ar: "حساب أصل المخزون (1301)", en: "Inventory Asset" },
                      { key: "in_transit_account_code", ar: "حساب بضائع في الطريق (1302)", en: "Goods In Transit" },
                      { key: "grni_account_code", ar: "حساب بضائع مستلمة غير مفوترة (2102)", en: "GRNI Liability" },
                      { key: "ap_account_code", ar: "حساب ذمم الموردين (2101)", en: "Supplier Payables" },
                      { key: "cogs_account_code", ar: "حساب تكلفة المنصرف (54001)", en: "COGS / Issue Expense" },
                      { key: "adjustment_loss_account_code", ar: "حساب خسائر الجرد والتالف (54002)", en: "Adjustment Loss" },
                      { key: "adjustment_gain_account_code", ar: "حساب أرباح الجرد (42001)", en: "Adjustment Gain" },
                      { key: "opening_balance_equity_code", ar: "حساب الأرصدة الافتتاحية (3201)", en: "Opening Balance Equity" },
                    ] as const
                  ).map((acc) => (
                    <div key={acc.key}>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        {isAr ? acc.ar : acc.en}
                      </label>
                      <SearchableSelect
                        options={accountOptions}
                        value={String(form[acc.key] ?? "")}
                        onChange={(val) => setForm((p) => ({ ...p, [acc.key]: String(val) }))}
                        placeholder={isAr ? "اختر الحساب..." : "Select GL account..."}
                        searchPlaceholder={isAr ? "بحث برقم الحساب أو الاسم..." : "Search code or name..."}
                      />
                    </div>
                  ))}
                </div>

                {canManageSettings && (
                  <div className="flex justify-end pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveSettings}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      <span>{isAr ? "حفظ الإعدادات" : "Save Settings"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isAr
                    ? "تعيينات مديري المخازن (مدير مخزن - WAREHOUSE_MANAGER)"
                    : "Warehouse Manager Assignments (WAREHOUSE_MANAGER)"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAr
                    ? "يصل مدير المخزن فقط إلى المخازن المخصصة له والصلاحيات المحددة هنا دون تغيير دوره العام في النظام."
                    : "Assigned warehouse managers can only access their designated warehouses and granted permissions."}
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateAssign}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                <span>{isAr ? "تعيين مدير مخزن" : "Assign Manager"}</span>
              </button>
            </div>

            {assignments.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                {isAr ? "لا توجد تعيينات لمديري المخازن بعد" : "No warehouse manager assignments yet"}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-start font-semibold">{isAr ? "المستخدم" : "User"}</th>
                      <th className="px-4 py-3 text-start font-semibold">{isAr ? "الدور المخزني" : "WMS Profile"}</th>
                      <th className="px-4 py-3 text-start font-semibold">{isAr ? "نطاق المخازن" : "Warehouse Scope"}</th>
                      <th className="px-4 py-3 text-start font-semibold">{isAr ? "الصلاحيات" : "Permissions"}</th>
                      <th className="px-4 py-3 text-start font-semibold">{isAr ? "الحالة" : "Status"}</th>
                      <th className="px-4 py-3 text-end font-semibold">{isAr ? "إجراءات" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignments.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{row.user?.name ?? `#${row.user_id}`}</p>
                          <p className="text-xs text-slate-400">
                            {row.user?.email} · {row.user?.role}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {isAr ? "مدير مخزن" : "WAREHOUSE_MANAGER"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {row.all_warehouses ? (
                            <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                              {isAr ? "جميع مخازن الشركة" : "All Company Warehouses"}
                            </span>
                          ) : (
                            <span className="font-semibold text-slate-800">
                              {row.warehouse ? `${row.warehouse.code} - ${row.warehouse.name}` : "—"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {(row.permissions_json ?? []).length}{" "}
                          {isAr ? "صلاحية" : "permissions"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {row.is_active ? (isAr ? "نشط" : "Active") : isAr ? "موقوف" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditAssign(row)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                              title={isAr ? "تعديل" : "Edit"}
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title={isAr ? "إزالة" : "Remove"}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Assignment Modal */}
        {assignModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <h3 className="text-base font-bold text-slate-900">
                  {editingAssign
                    ? isAr
                      ? "تعديل صلاحيات مدير المخزن"
                      : "Edit Warehouse Manager"
                    : isAr
                    ? "تعيين مدير مخزن جديد (WAREHOUSE_MANAGER)"
                    : "Assign Warehouse Manager"}
                </h3>
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
                {!editingAssign && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      {isAr ? "المستخدم *" : "User *"}
                    </label>
                    <SearchableSelect
                      options={userOptions}
                      value={assignUserId}
                      onChange={(v) => setAssignUserId(String(v))}
                      placeholder={isAr ? "اختر المستخدم..." : "Select user..."}
                    />
                  </div>
                )}

                <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignAllWh}
                    onChange={(e) => setAssignAllWh(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    {isAr
                      ? "منح صلاحية شاملة لجميع مخازن الشركة (بدلاً من مخزن محدد)"
                      : "Grant access across all company warehouses"}
                  </span>
                </label>

                {!assignAllWh && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      {isAr ? "المخزن المخصص *" : "Assigned Warehouse *"}
                    </label>
                    <SearchableSelect
                      options={warehouseOptions}
                      value={assignWarehouseId}
                      onChange={(v) => setAssignWarehouseId(String(v))}
                      placeholder={isAr ? "اختر المخزن..." : "Select warehouse..."}
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700">
                      {isAr ? "الصلاحيات التفصيلية لمدير المخزن" : "Granular WMS Permissions"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAssignPerms([...defaultPerms])}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      {isAr ? "استعادة الصلاحيات الافتراضية" : "Reset to defaults"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {catalog.map((perm) => {
                      const active = assignPerms.includes(perm.key);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() => toggleAssignPerm(perm.key)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-start text-xs transition-colors ${
                            active
                              ? "border-indigo-300 bg-indigo-50 text-indigo-900 font-semibold"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                active ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300"
                              }`}
                            >
                              {active && <Check className="h-3 w-3 stroke-[3]" />}
                            </span>
                            <span className="truncate">{isAr ? perm.labelAr : perm.labelEn}</span>
                          </span>
                          {perm.sensitive && (
                            <span
                              className="inline-flex items-center gap-0.5 shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
                              title={isAr ? "صلاحية حساسة" : "Sensitive permission"}
                            >
                              <ShieldAlert className="h-3 w-3" />
                              {isAr ? "حساس" : "Sensitive"}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignActive}
                    onChange={(e) => setAssignActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span>{isAr ? "التعيين نشط" : "Assignment Active"}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={assignSaving}
                  onClick={handleSaveAssignment}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {assignSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{isAr ? "حفظ التعيين" : "Save Assignment"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={!!deleteTarget}
          title={isAr ? "إزالة تعيين مدير المخزن" : "Remove Assignment"}
          description={
            isAr
              ? `هل تريد إزالة صلاحيات "${deleteTarget?.user?.name ?? ""}"؟`
              : `Remove assignment for "${deleteTarget?.user?.name ?? ""}"?`
          }
          confirmLabel={isAr ? "إزالة" : "Remove"}
          cancelLabel={isAr ? "إلغاء" : "Cancel"}
          loading={deleting}
          onConfirm={async () => {
            if (!deleteTarget) return;
            setDeleting(true);
            try {
              await wmsAssignmentService.delete(deleteTarget.id);
              setDeleteTarget(null);
              await loadManagers();
              await loadWmsAccess(true);
            } catch (err) {
              notify.handleApiError(err as ApiErrorLike);
            } finally {
              setDeleting(false);
            }
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </WmsRoleGuard>
  );
}
