"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Send, XCircle } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { DocumentActionBar } from "@/components/wms/DocumentActionBar";
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import {
  DocumentLinesEditor,
  createEmptyDocumentLine,
  type DocumentLineInput,
} from "@/components/wms/DocumentLinesEditor";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import {
  wmsIssueService,
  wmsProductService,
  wmsSettingsService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsStockIssue,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
  type WmsWarehouseLocation,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsStockIssueDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const issueId = params?.id as string;
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);
  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:stockIssues");
  const canApprove = canWithWmsAccess(user, wmsAccess, "approve:stockIssues");
  const canReverse = canWithWmsAccess(user, wmsAccess, "reverse:wmsDocuments");

  const [issue, setIssue] = useState<WmsStockIssue | null>(null);
  const [requireIssueApproval, setRequireIssueApproval] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);

  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [issueDate, setIssueDate] = useState("");
  const [issuePurpose, setIssuePurpose] = useState<
    "internal_consumption" | "department_issuance" | "employee_issuance" | "scrap_damage"
  >("internal_consumption");
  const [projectRef, setProjectRef] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DocumentLineInput[]>([]);

  const hydrateEdit = (doc: WmsStockIssue) => {
    setWarehouseId(doc.warehouse_id);
    setIssueDate(doc.issue_date);
    setIssuePurpose(doc.issue_purpose);
    setProjectRef(doc.project_ref || "");
    setNotes(doc.notes || "");
    setLines(
      (doc.items || []).map((item, i) => ({
        key: `${item.id || i}-${Date.now()}`,
        product_id: item.product_id,
        location_id: item.location_id ?? "",
        input_unit_id: item.input_unit_id,
        input_qty: String(item.input_qty),
        unit_cost: String(item.unit_cost || 0),
        notes: item.notes || "",
      }))
    );
  };

  const loadIssue = useCallback(async () => {
    if (!issueId) return;
    setLoading(true);
    try {
      const doc = await wmsIssueService.getById(issueId);
      setIssue(doc);
      hydrateEdit(doc);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "تعذر تحميل إذن الصرف" : "Failed to load issue"));
    } finally {
      setLoading(false);
    }
  }, [issueId, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadIssue();
    });
    return () => {
      active = false;
    };
  }, [loadIssue]);

  useEffect(() => {
    wmsSettingsService
      .get()
      .then((res) => setRequireIssueApproval(Boolean(res.settings?.require_issue_approval)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!canManage) return;
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
    ])
      .then(([whRes, prodRes, unitRes, convRes]) => {
        setWarehouses((whRes.data || []).filter((w) => w.is_active !== false));
        setProducts((prodRes.data || []).filter((p) => p.is_active !== false));
        setUnits(unitRes.data || []);
        setConversions(convRes.data || []);
      })
      .catch(() => {});
  }, [canManage]);

  const selectedWarehouse = useMemo(
    () => warehouses.find((w) => w.id === Number(warehouseId)),
    [warehouses, warehouseId]
  );

  const warehouseLocations: WmsWarehouseLocation[] = useMemo(
    () => (selectedWarehouse?.locations || []).filter((l) => l.is_active !== false),
    [selectedWarehouse]
  );

  const defaultLocationId = useMemo(
    () => warehouseLocations.find((l) => l.is_default)?.id ?? warehouseLocations[0]?.id ?? null,
    [warehouseLocations]
  );

  const handleSaveEdit = async () => {
    if (!issue || !warehouseId) return;
    setBusy(true);
    try {
      const updated = await wmsIssueService.update(issue.id, {
        warehouse_id: Number(warehouseId),
        issue_date: issueDate,
        issue_purpose: issuePurpose,
        project_ref: projectRef.trim() || null,
        notes: notes.trim() || null,
        items: lines.map((l) => ({
          product_id: Number(l.product_id),
          location_id: l.location_id ? Number(l.location_id) : defaultLocationId,
          input_unit_id: Number(l.input_unit_id),
          input_qty: Number(l.input_qty),
          notes: l.notes.trim() || null,
        })),
      });
      setIssue(updated);
      hydrateEdit(updated);
      setIsEditing(false);
      notify.success(isAr ? "تم تحديث المسودة" : "Draft updated");
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل تحديث المسودة" : "Update failed"));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري تحميل إذن الصرف..." : "Loading issue..."}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  if (!issue) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {isAr ? "إذن الصرف غير موجود" : "Stock issue not found"}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={`${isAr ? "إذن صرف مخزني" : "Stock Issue"} — ${issue.issue_number}`}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أذون الصرف" : "Stock Issues", href: `/${locale}/wms/issues` },
            { label: issue.issue_number },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}/wms/issues`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>{isAr ? "العودة لأذون الصرف" : "Back to Stock Issues"}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <DocumentActionBar
              status={issue.status}
              locale={locale}
              canEdit={canManage}
              canConfirm={canManage && !requireIssueApproval}
              canReverse={canReverse}
              canDelete={canManage}
              isEditing={isEditing}
              busy={busy}
              onToggleEdit={() => {
                if (isEditing) {
                  hydrateEdit(issue);
                  setIsEditing(false);
                } else {
                  setIsEditing(true);
                }
              }}
              onSaveEdit={handleSaveEdit}
              onConfirm={async () => {
                setBusy(true);
                try {
                  const confirmed = await wmsIssueService.confirm(issue.id);
                  setIssue(confirmed);
                  notify.success(isAr ? "تم تأكيد إذن الصرف" : "Stock issue confirmed");
                } catch (err) {
                  notify.error(getApiErrorMessage(err, "Failed"));
                } finally {
                  setBusy(false);
                }
              }}
              onReverse={async (reason) => {
                setBusy(true);
                try {
                  const reversed = await wmsIssueService.reverse(issue.id, reason);
                  setIssue(reversed);
                  notify.success(isAr ? "تم عكس إذن الصرف" : "Stock issue reversed");
                } catch (err) {
                  notify.error(getApiErrorMessage(err, "Failed"));
                } finally {
                  setBusy(false);
                }
              }}
              onDelete={async () => {
                setBusy(true);
                try {
                  await wmsIssueService.delete(issue.id);
                  notify.success(isAr ? "تم حذف المسودة" : "Draft deleted");
                  router.push(`/${locale}/wms/issues`);
                } catch (err) {
                  notify.error(getApiErrorMessage(err, "Failed"));
                  setBusy(false);
                }
              }}
            />

            {issue.status === "draft" && requireIssueApproval && canManage && !isEditing && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const submitted = await wmsIssueService.submit(issue.id);
                    setIssue(submitted);
                    notify.success(isAr ? "تم تقديم إذن الصرف للاعتماد" : "Issue submitted for approval");
                  } catch (err) {
                    notify.error(getApiErrorMessage(err, "Failed"));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {isAr ? "تقديم للاعتماد" : "Submit for Approval"}
              </button>
            )}

            {issue.status === "pending_approval" && canApprove && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const approved = await wmsIssueService.approve(issue.id);
                      setIssue(approved);
                      notify.success(isAr ? "تم اعتماد وصرف الإذن" : "Issue approved & posted");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Approval failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isAr ? "اعتماد وصرف" : "Approve & Confirm"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRejectModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {isAr ? "رفض" : "Reject"}
                </button>
              </>
            )}
          </div>
        </div>

        {(issue.journal_entry_id || issue.reversal_journal_entry_id) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <span className="text-xs font-semibold text-slate-600">
              {isAr ? "القيود المحاسبية:" : "Journal Entries:"}
            </span>
            <JournalEntryLinkBadge
              journalEntry={issue.journalEntry}
              journalEntryId={issue.journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "قيد الصرف:" : "Issue JE:"}
            />
            <JournalEntryLinkBadge
              journalEntry={issue.reversalJournalEntry}
              journalEntryId={issue.reversal_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "قيد العكس:" : "Reversal JE:"}
              variant="reversal"
            />
          </div>
        )}

        {isEditing ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المخزن *" : "Warehouse *"}
                </label>
                <SearchableSelect
                  options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                  value={warehouseId}
                  onChange={(v) => setWarehouseId(v ? Number(v) : "")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "التاريخ *" : "Issue Date *"}
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "الغرض" : "Purpose"}
                </label>
                <SearchableSelect
                  searchable={false}
                  options={[
                    { value: "internal_consumption", label: isAr ? "استهلاك داخلي" : "Internal Consumption" },
                    { value: "department_issuance", label: isAr ? "صرف لقسم" : "Department Issuance" },
                    { value: "employee_issuance", label: isAr ? "صرف لموظف" : "Employee Issuance" },
                    { value: "scrap_damage", label: isAr ? "تلف / هالك" : "Scrap / Damage" },
                  ]}
                  value={issuePurpose}
                  onChange={(v) => setIssuePurpose(String(v) as typeof issuePurpose)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "مرجع المشروع" : "Project Ref"}
                </label>
                <input
                  type="text"
                  value={projectRef}
                  onChange={(e) => setProjectRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <DocumentLinesEditor
              lines={lines.length ? lines : [createEmptyDocumentLine(defaultLocationId)]}
              onChange={setLines}
              products={products}
              locations={warehouseLocations}
              units={units}
              conversions={conversions}
              locale={locale}
              defaultLocationId={defaultLocationId}
              showUnitCost={false}
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div>
                <div className="text-slate-400">{isAr ? "المخزن" : "Warehouse"}</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {issue.warehouse?.code} — {issue.warehouse?.name}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "تاريخ الصرف" : "Issue Date"}</div>
                <div className="mt-1 font-mono font-semibold text-slate-900">{issue.issue_date}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "الغرض" : "Purpose"}</div>
                <div className="mt-1 font-semibold text-slate-800">{issue.issue_purpose}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "التكلفة الإجمالية" : "Total Cost"}</div>
                <div className="mt-1 font-mono text-sm font-bold text-indigo-700">
                  {Number(issue.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "الموظف" : "Employee"}</div>
                <div className="mt-1 text-slate-700">{issue.employee?.full_name || "—"}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "القسم" : "Department"}</div>
                <div className="mt-1 text-slate-700">{issue.department?.name || "—"}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "مرجع المشروع" : "Project Ref"}</div>
                <div className="mt-1 text-slate-700">{issue.project_ref || "—"}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "أنشئ بواسطة" : "Created By"}</div>
                <div className="mt-1 text-slate-700">{issue.creator?.name || "—"}</div>
              </div>
              {issue.approvedByUser && (
                <div>
                  <div className="text-slate-400">{isAr ? "اعتمد بواسطة" : "Approved By"}</div>
                  <div className="mt-1 text-slate-700">{issue.approvedByUser.name}</div>
                </div>
              )}
              {issue.status === "rejected" && (
                <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800">
                  <span className="font-semibold">{isAr ? "سبب الرفض:" : "Rejection Reason:"}</span>{" "}
                  {issue.rejection_reason || (isAr ? "غير محدد" : "Not specified")}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                {isAr ? "الأصناف المنصرفة" : "Issued Items"}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الصنف" : "Product"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الموقع" : "Location"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "بالوحدة الأساسية" : "Base Qty"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "المرتجع" : "Returned"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "تكلفة الوحدة" : "Unit Cost"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الإجمالي" : "Line Total"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(issue.items || []).map((item, idx) => (
                      <tr key={item.id || idx}>
                        <td className="px-3 py-2.5">
                          <Link href={`/${locale}/wms/stock/${item.product_id}`} className="font-semibold text-indigo-600 hover:underline">
                            {item.product?.name || `#${item.product_id}`}
                          </Link>
                          <div className="font-mono text-[11px] text-slate-400">{item.product?.sku}</div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">
                          {item.location ? `${item.location.code} — ${item.location.name}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-800">
                          {Number(item.input_qty)} {item.inputUnit?.code || ""}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-900">
                          {Number(item.base_qty || item.input_qty)}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-amber-700">
                          {Number(item.returned_base_qty || 0)}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                          {Number(item.base_unit_cost || item.unit_cost || 0).toFixed(4)}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-700">
                          {Number(item.line_total || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {issue.movements && issue.movements.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  {isAr ? "حركات المخزون المسجلة" : "Stock Movements"}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5 text-start">{isAr ? "رقم الحركة" : "Movement #"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "النوع" : "Type"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "التكلفة" : "Cost"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {issue.movements.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold">{m.movement_number}</td>
                          <td className="px-3 py-2.5 text-xs">{m.movement_type}</td>
                          <td className="px-3 py-2.5 font-mono text-xs font-bold">{m.signed_qty_base}</td>
                          <td className="px-3 py-2.5 font-mono text-xs">{Number(m.total_cost).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {rejectModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" dir={isAr ? "rtl" : "ltr"}>
              <h3 className="mb-3 text-base font-bold text-slate-900">
                {isAr ? "رفض إذن الصرف" : "Reject Stock Issue"}
              </h3>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={isAr ? "سبب الرفض (اختياري)..." : "Rejection reason (optional)..."}
                className="mb-4 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRejectModalOpen(false);
                    setRejectionReason("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rejected = await wmsIssueService.reject(
                        issue.id,
                        rejectionReason.trim() || undefined
                      );
                      setIssue(rejected);
                      setRejectModalOpen(false);
                      setRejectionReason("");
                      notify.success(isAr ? "تم رفض إذن الصرف" : "Stock issue rejected");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  {isAr ? "تأكيد الرفض" : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </WmsRoleGuard>
  );
}
