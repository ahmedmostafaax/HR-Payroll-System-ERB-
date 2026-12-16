"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Boxes, MapPin, PackagePlus, Plus, Star } from "lucide-react";
import {
  PageHeader,
  DataTable,
  FormModal,
  ConfirmDialog,
  type DataTableColumn,
  type RowAction,
  type FormFieldConfig,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { hasFreshApiCache } from "@/lib/apiCache";
import { notify, type ApiErrorLike } from "@/lib/toast";
import {
  wmsLocationService,
  wmsStockService,
  wmsWarehouseService,
  type WmsStockBalance,
  type WmsWarehouse,
  type WmsWarehouseLocation,
} from "@/lib/services";
import { wmsLocationSchema } from "@/lib/validations/wms/wmsSchemas";
import Loading from "@/components/ui/Loading";
import { z } from "zod";

export default function WmsWarehouseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const locale = params?.locale as string;
  const warehouseId = Number(params?.id);
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    void loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:warehouses");
  const canReadStock = canWithWmsAccess(user, wmsAccess, "read:stock");
  const canReceiveStock = canWithWmsAccess(user, wmsAccess, "manage:stockReceipts");

  const [warehouse, setWarehouse] = useState<WmsWarehouse | null>(null);
  const [locations, setLocations] = useState<WmsWarehouseLocation[]>([]);
  const [warehouseStock, setWarehouseStock] = useState<WmsStockBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLoc, setSelectedLoc] = useState<WmsWarehouseLocation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WmsWarehouseLocation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!warehouseId) return;
    const isCached = hasFreshApiCache(`/wms/warehouses/${warehouseId}`);
    if (!isCached) setLoading(true);
    try {
      const [wh, locRes, stockRes] = await Promise.all([
        wmsWarehouseService.getById(warehouseId),
        wmsLocationService.getAll({ warehouse_id: warehouseId, limit: 200 }),
        canReadStock
          ? wmsStockService.listBalances({
              view: "warehouse",
              warehouse_id: warehouseId,
              limit: 100,
            })
          : Promise.resolve({ data: [] as WmsStockBalance[] }),
      ]);
      setWarehouse(wh);
      setLocations(locRes.data ?? []);
      setWarehouseStock(stockRes.data ?? []);
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setLoading(false);
    }
  }, [warehouseId, canReadStock]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const locationTypeOptions = useMemo(
    () => [
      { label: isAr ? "تخزين (Storage)" : "Storage", value: "storage" },
      { label: isAr ? "استلام (Receiving)" : "Receiving", value: "receiving" },
      { label: isAr ? "تجهيز وصرف (Picking)" : "Picking", value: "picking" },
      { label: isAr ? "فرز وتجهيز (Staging)" : "Staging", value: "staging" },
      { label: isAr ? "حجر وفحص (Quarantine)" : "Quarantine", value: "quarantine" },
      { label: isAr ? "توالف (Damaged)" : "Damaged", value: "damaged" },
    ],
    [isAr]
  );

  const parentLocationOptions = useMemo(
    () =>
      locations
        .filter((l) => l.id !== selectedLoc?.id)
        .map((l) => ({ label: `${l.code} - ${l.name}`, value: l.id })),
    [locations, selectedLoc?.id]
  );

  const fields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "code",
        label: isAr ? "كود الموقع *" : "Location Code *",
        type: "text",
        placeholder: "Z1-A01-B01",
      },
      {
        name: "name",
        label: isAr ? "اسم الموقع *" : "Location Name *",
        type: "text",
        placeholder: isAr ? "منطقة A - رف 1" : "Zone A - Rack 1",
      },
      {
        name: "name_en",
        label: isAr ? "الاسم بالإنجليزية" : "English Name",
        type: "text",
      },
      {
        name: "location_type",
        label: isAr ? "نوع الموقع" : "Location Type",
        type: "select",
        options: locationTypeOptions,
      },
      {
        name: "parent_location_id",
        label: isAr ? "الموقع الأب (اختياري)" : "Parent Location",
        type: "select",
        options: parentLocationOptions,
      },
      {
        name: "is_default",
        label: isAr ? "الموقع الافتراضي للمخزن" : "Default Warehouse Location",
        type: "checkbox",
      },
      {
        name: "is_pickable",
        label: isAr ? "متاح للسحب والصرف" : "Pickable",
        type: "checkbox",
      },
      {
        name: "is_active",
        label: isAr ? "نشط" : "Active",
        type: "checkbox",
      },
    ],
    [isAr, locationTypeOptions, parentLocationOptions]
  );

  const columns: DataTableColumn<WmsWarehouseLocation>[] = [
    {
      key: "code",
      label: isAr ? "الكود" : "Code",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs font-bold text-indigo-600">{row.code}</span>
          {row.is_default && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"
              title={isAr ? "الموقع الافتراضي" : "Default Location"}
            >
              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
              {isAr ? "افتراضي" : "Default"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "name",
      label: isAr ? "اسم الموقع" : "Location Name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          {row.parentLocation && (
            <p className="text-xs text-slate-400">
              {isAr ? "تابع لـ:" : "Under:"} {row.parentLocation.code} - {row.parentLocation.name}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "location_type",
      label: isAr ? "النوع" : "Type",
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
          {locationTypeOptions.find((t) => t.value === row.location_type)?.label ?? row.location_type}
        </span>
      ),
    },
    {
      key: "is_pickable",
      label: isAr ? "قابل للصرف" : "Pickable",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.is_pickable ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No"}
        </span>
      ),
    },
    {
      key: "is_active",
      label: isAr ? "الحالة" : "Status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
          }`}
        >
          {row.is_active ? (isAr ? "نشط" : "Active") : isAr ? "موقوف" : "Inactive"}
        </span>
      ),
    },
  ];

  const actions: RowAction<WmsWarehouseLocation>[] = canManage
    ? [
        {
          type: "edit",
          onClick: (row) => {
            setSelectedLoc(row);
            setModalOpen(true);
          },
        },
        {
          type: "delete",
          onClick: (row) => setDeleteTarget(row),
        },
      ]
    : [];

  const handleSaveLocation = async (formData: Record<string, unknown>) => {
    const payload = {
      ...formData,
      warehouse_id: warehouseId,
    } as Partial<WmsWarehouseLocation>;

    if (selectedLoc) {
      await wmsLocationService.update(selectedLoc.id, payload);
      notify.success(isAr ? "تم تحديث الموقع بنجاح" : "Location updated");
    } else {
      await wmsLocationService.create(payload);
      notify.success(isAr ? "تمت إضافة الموقع بنجاح" : "Location created");
    }
    setModalOpen(false);
    setSelectedLoc(null);
    await loadData();
  };

  const handleDeleteLocation = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await wmsLocationService.delete(deleteTarget.id);
      notify.success(isAr ? "تم حذف الموقع" : "Location deleted");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setDeleting(false);
    }
  };

  const defaultValues = selectedLoc
    ? {
        code: selectedLoc.code,
        name: selectedLoc.name,
        name_en: selectedLoc.name_en ?? "",
        location_type: selectedLoc.location_type,
        parent_location_id: selectedLoc.parent_location_id ?? "",
        is_default: selectedLoc.is_default,
        is_pickable: selectedLoc.is_pickable,
        is_active: selectedLoc.is_active,
      }
    : {
        code: "",
        name: "",
        name_en: "",
        location_type: "storage",
        parent_location_id: "",
        is_default: false,
        is_pickable: true,
        is_active: true,
      };

  return (
    <WmsRoleGuard permission="read:warehouses">
      <div className="p-6 space-y-6">
        <PageHeader
          title={warehouse ? `${warehouse.name} (${warehouse.code})` : isAr ? "تفاصيل المخزن" : "Warehouse Details"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "المخازن" : "Warehouses", href: `/${locale}/wms/warehouses` },
            { label: warehouse?.code ?? `#${warehouseId}` },
          ]}
        />

        <div>
          <button
            type="button"
            onClick={() => router.push(`/${locale}/wms/warehouses`)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>{isAr ? "العودة لقائمة المخازن" : "Back to warehouses"}</span>
          </button>
        </div>

        {loading && !warehouse ? (
          <Loading className="min-h-[240px]" />
        ) : warehouse ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-semibold text-slate-400">{isAr ? "الشركة / الفرع" : "Company"}</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{warehouse.company?.name ?? "—"}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{isAr ? "الهاتف / العنوان" : "Phone / Address"}</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {warehouse.phone || "—"} {warehouse.address ? `· ${warehouse.address}` : ""}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400">{isAr ? "المسؤول" : "Manager"}</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {warehouse.managerEmployee?.full_name ?? "—"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    {isAr ? "مواقع التخزين والأرفف (Storage Locations / Bins)" : "Storage Locations / Bins"}
                  </h2>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLoc(null);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? "إضافة موقع تخزين" : "Add Location"}</span>
                  </button>
                )}
              </div>

              <DataTable
                columns={columns}
                data={locations}
                loading={loading}
                actions={actions}
                emptyMessage={isAr ? "لا توجد مواقع تخزين بعد" : "No locations found"}
              />
            </div>

            {canReadStock && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Boxes className="h-5 w-5 text-indigo-600" />
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {isAr ? "المنتجات والأرصدة داخل هذا المخزن" : "Products & Stock in This Warehouse"}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {isAr
                          ? "الأصناف المستلمة والمتوفرة حالياً في المخزن ومتوسط تكلفتها"
                          : "Currently stocked items and unit costs inside this warehouse"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/${locale}/wms/stock?warehouse_id=${warehouseId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {isAr ? "فتح شاشة أرصدة المخزن" : "View Full Stock"}
                    </Link>
                    {canReceiveStock && (
                      <Link
                        href={`/${locale}/wms/receipts/new?warehouse_id=${warehouseId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        <span>{isAr ? "استلام بضاعة للمخزن" : "Receive Goods"}</span>
                      </Link>
                    )}
                  </div>
                </div>

                {warehouseStock.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500 space-y-2">
                    <p>
                      {isAr
                        ? "لا توجد أرصدة منتجات مسجلة في هذا المخزن حتى الآن. يمكنك تعريف المنتجات من دليل المنتجات ثم عمل إذن استلام أو رصيد افتتاحي."
                        : "No stocked products in this warehouse yet. Define products in the catalog then post a Goods Receipt or Opening Balance."}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <Link
                        href={`/${locale}/wms/products`}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        {isAr ? "دليل المنتجات (SKUs)" : "Products Catalog"}
                      </Link>
                      {canReceiveStock && (
                        <Link
                          href={`/${locale}/wms/receipts/new?warehouse_id=${warehouseId}`}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                        >
                          {isAr ? "إذن استلام جديد" : "New Receipt"}
                        </Link>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5 text-start">SKU</th>
                          <th className="px-3 py-2.5 text-start">{isAr ? "المنتج" : "Product"}</th>
                          <th className="px-3 py-2.5 text-start">{isAr ? "الكمية المتوفرة" : "On-Hand Qty"}</th>
                          <th className="px-3 py-2.5 text-start">{isAr ? "متوسط التكلفة" : "Unit Cost"}</th>
                          <th className="px-3 py-2.5 text-start">{isAr ? "إجمالي القيمة" : "Total Value"}</th>
                          <th className="px-3 py-2.5 text-end">{isAr ? "الروابط" : "Links"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {warehouseStock.map((row) => (
                          <tr key={`${row.warehouse_id}-${row.product_id}`} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-600">
                              {row.product?.sku}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-800">
                              {isAr ? row.product?.name : row.product?.name_en || row.product?.name}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-900">
                              {Number(row.on_hand_qty || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
                              <span className="font-sans text-[11px] font-normal text-slate-400">
                                {row.product?.baseUnit?.code || ""}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                              {Number(row.avg_unit_cost || 0).toFixed(4)}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-700">
                              {Number(row.total_value || 0).toFixed(2)}
                            </td>
                            <td className="px-3 py-2.5 text-end">
                              <div className="inline-flex items-center gap-2 text-xs">
                                <Link
                                  href={`/${locale}/wms/stock/${row.product_id}`}
                                  className="font-semibold text-indigo-600 hover:underline"
                                >
                                  {isAr ? "بطاقة المخزون" : "Stock Card"}
                                </Link>
                                <span className="text-slate-300">|</span>
                                <Link
                                  href={`/${locale}/wms/products/${row.product_id}`}
                                  className="font-semibold text-slate-600 hover:text-indigo-600 hover:underline"
                                >
                                  {isAr ? "بيانات الصنف" : "Product Setup"}
                                </Link>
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

            <FormModal
              isOpen={modalOpen}
              onClose={() => {
                setModalOpen(false);
                setSelectedLoc(null);
              }}
              mode={selectedLoc ? "edit" : "create"}
              entityName={isAr ? "موقع التخزين" : "Location"}
              schema={wmsLocationSchema as z.ZodTypeAny}
              defaultValues={defaultValues}
              fields={fields}
              onSubmit={handleSaveLocation}
              createTitle={isAr ? "إضافة موقع تخزين جديد" : "New Storage Location"}
              editTitle={isAr ? "تعديل موقع التخزين" : "Edit Storage Location"}
            />

            <ConfirmDialog
              open={!!deleteTarget}
              title={isAr ? "حذف موقع التخزين" : "Delete Location"}
              description={
                isAr
                  ? `هل أنت متأكد من حذف الموقع "${deleteTarget?.name}"؟`
                  : `Are you sure you want to delete "${deleteTarget?.name}"?`
              }
              confirmLabel={isAr ? "حذف" : "Delete"}
              cancelLabel={isAr ? "إلغاء" : "Cancel"}
              loading={deleting}
              onConfirm={handleDeleteLocation}
              onCancel={() => setDeleteTarget(null)}
            />
          </>
        ) : null}
      </div>
    </WmsRoleGuard>
  );
}
