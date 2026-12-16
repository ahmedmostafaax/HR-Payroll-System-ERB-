"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Save } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import {
  DocumentLinesEditor,
  createEmptyDocumentLine,
  type DocumentLineInput,
} from "@/components/wms/DocumentLinesEditor";
import { useEmployeeOptions } from "@/lib/hooks/useEmployeeOptions";
import {
  departmentService,
  wmsIssueService,
  wmsProductService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
  type WmsWarehouseLocation,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsNewStockIssuePage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const { options: employeeOptions } = useEmployeeOptions();
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [issuePurpose, setIssuePurpose] = useState<
    "internal_consumption" | "department_issuance" | "employee_issuance" | "scrap_damage"
  >("internal_consumption");
  const [employeeId, setEmployeeId] = useState<number | "">("");
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [projectRef, setProjectRef] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DocumentLineInput[]>([createEmptyDocumentLine()]);

  useEffect(() => {
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
      departmentService.getAll({ limit: 500 }),
    ])
      .then(([whRes, prodRes, unitRes, convRes, deptRes]) => {
        const whList = (whRes.data || []).filter((w) => w.is_active !== false);
        setWarehouses(whList);
        setProducts((prodRes.data || []).filter((p) => p.is_active !== false));
        setUnits(unitRes.data || []);
        setConversions(convRes.data || []);
        setDepartments(deptRes.data || []);
        if (whList.length === 1) setWarehouseId(whList[0].id);
      })
      .catch(() => notify.error(isAr ? "تعذر تحميل البيانات الأساسية" : "Failed to load master data"))
      .finally(() => setLoadingMaster(false));
  }, [isAr]);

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

  const handleWarehouseChange = (nextId: string | number) => {
    const idNum = nextId ? Number(nextId) : "";
    setWarehouseId(idNum);
    const nextWh = warehouses.find((w) => w.id === Number(idNum));
    const locs = (nextWh?.locations || []).filter((l) => l.is_active !== false);
    const defLoc = locs.find((l) => l.is_default)?.id ?? locs[0]?.id ?? "";
    setLines((prev) => prev.map((l) => ({ ...l, location_id: defLoc })));
  };

  const handleSubmit = async (andConfirm: boolean) => {
    if (!warehouseId) {
      notify.error(isAr ? "يرجى اختيار المخزن" : "Select warehouse");
      return;
    }

    let items;
    try {
      items = lines.map((line, i) => {
        if (!line.product_id || !line.input_unit_id) {
          throw new Error(isAr ? `حدد الصنف والوحدة في السطر ${i + 1}` : `Select product and unit on line ${i + 1}`);
        }
        const qty = Number(line.input_qty);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(isAr ? `الكمية غير صالحة في السطر ${i + 1}` : `Invalid qty on line ${i + 1}`);
        }
        return {
          product_id: Number(line.product_id),
          location_id: line.location_id ? Number(line.location_id) : defaultLocationId,
          input_unit_id: Number(line.input_unit_id),
          input_qty: qty,
          notes: line.notes.trim() || null,
        };
      });
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Validation error"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await wmsIssueService.create({
        warehouse_id: Number(warehouseId),
        issue_date: issueDate,
        issue_purpose: issuePurpose,
        employee_id: employeeId ? Number(employeeId) : null,
        department_id: departmentId ? Number(departmentId) : null,
        project_ref: projectRef.trim() || null,
        notes: notes.trim() || null,
        items,
      });

      if (andConfirm) {
        await wmsIssueService.confirm(created.id);
        notify.success(isAr ? "تم إنشاء وتأكيد إذن الصرف بنجاح" : "Stock issue created & confirmed");
      } else {
        notify.success(isAr ? "تم حفظ مسودة إذن الصرف" : "Draft stock issue saved");
      }
      router.push(`/${locale}/wms/issues/${created.id}`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل حفظ إذن الصرف" : "Failed to save issue"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:stockIssues">
      <div className="p-6 space-y-6">
        <PageHeader
          title={isAr ? "إنشاء إذن صرف مخزني" : "Create Stock Issue"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أذون الصرف" : "Stock Issues", href: `/${locale}/wms/issues` },
            { label: isAr ? "إذن صرف جديد" : "New Issue" },
          ]}
        />

        <div className="-mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Link
            href={`/${locale}/wms/issues`}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isAr ? "العودة لأذون الصرف" : "Back to Stock Issues"}
          </Link>
        </div>

        {loadingMaster ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري التحميل..." : "Loading..."}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المخزن *" : "Warehouse *"}
                </label>
                <SearchableSelect
                  options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                  value={warehouseId}
                  onChange={handleWarehouseChange}
                  placeholder={isAr ? "اختر المخزن..." : "Select warehouse..."}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "تاريخ الصرف *" : "Issue Date *"}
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
                  {isAr ? "غرض الصرف *" : "Issue Purpose *"}
                </label>
                <SearchableSelect
                  searchable={false}
                  options={[
                    {
                      value: "internal_consumption",
                      label: isAr ? "استهلاك داخلي (54001)" : "Internal Consumption (54001)",
                    },
                    {
                      value: "department_issuance",
                      label: isAr ? "صرف لقسم (54001)" : "Department Issuance (54001)",
                    },
                    {
                      value: "employee_issuance",
                      label: isAr ? "صرف لموظف (54001)" : "Employee Issuance (54001)",
                    },
                    {
                      value: "scrap_damage",
                      label: isAr ? "تلف / هالك (54002)" : "Scrap / Damage (54002)",
                    },
                  ]}
                  value={issuePurpose}
                  onChange={(v) => setIssuePurpose(String(v) as typeof issuePurpose)}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "الموظف المستلم (اختياري)" : "Employee (Optional)"}
                </label>
                <SearchableSelect
                  options={employeeOptions}
                  value={employeeId}
                  onChange={(v) => setEmployeeId(v ? Number(v) : "")}
                  allowClear
                  clearLabel={isAr ? "بدون موظف" : "None"}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "القسم (اختياري)" : "Department (Optional)"}
                </label>
                <SearchableSelect
                  options={departments.map((d) => ({ value: d.id, label: d.name }))}
                  value={departmentId}
                  onChange={(v) => setDepartmentId(v ? Number(v) : "")}
                  allowClear
                  clearLabel={isAr ? "— اختياري —" : "— Optional —"}
                  placeholder={isAr ? "— اختياري —" : "— Optional —"}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "مرجع المشروع (اختياري)" : "Project Ref (Optional)"}
                </label>
                <input
                  type="text"
                  value={projectRef}
                  onChange={(e) => setProjectRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <DocumentLinesEditor
              lines={lines}
              onChange={setLines}
              products={products}
              locations={warehouseLocations}
              units={units}
              conversions={conversions}
              locale={locale}
              defaultLocationId={defaultLocationId}
              showUnitCost={false}
            />

            <p className="text-xs text-slate-500">
              {isAr
                ? "ملاحظة: عند تأكيد الصرف يتم احتساب التكلفة تلقائياً وفق متوسط التكلفة المرجح الحالي في المخزن."
                : "Note: Unit cost and total cost are snapshotted automatically from current warehouse weighted average cost upon confirmation."}
            </p>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isAr ? "حفظ كمسودة" : "Save Draft"}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 shadow-xs"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {isAr ? "حفظ وتأكيد الصرف" : "Save & Confirm Issue"}
              </button>
            </div>
          </div>
        )}
      </div>
    </WmsRoleGuard>
  );
}
