"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Boxes, ImagePlus, Plus, Ruler } from "lucide-react";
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
  wmsProductService,
  wmsStockService,
  wmsUnitConversionService,
  wmsUnitService,
  type WmsProduct,
  type WmsProductStockDetails,
  type WmsUnitConversion,
} from "@/lib/services";
import { wmsUnitConversionSchema } from "@/lib/validations/wms/wmsSchemas";
import Loading from "@/components/ui/Loading";
import { z } from "zod";

export default function WmsProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const locale = params?.locale as string;
  const productId = Number(params?.id);
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    void loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:products");
  const canReadStock = canWithWmsAccess(user, wmsAccess, "read:stock");

  const [product, setProduct] = useState<WmsProduct | null>(null);
  const [stockDetails, setStockDetails] = useState<WmsProductStockDetails | null>(null);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [unitOptions, setUnitOptions] = useState<{ label: string; value: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WmsUnitConversion | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!productId) return;
    if (!hasFreshApiCache(`/wms/products/${productId}`)) setLoading(true);
    try {
      const [prod, convRes, unitsRes, stockRes] = await Promise.all([
        wmsProductService.getById(productId),
        wmsUnitConversionService.getAll({ product_id: productId }),
        wmsUnitService.getAll({ limit: 500 }),
        canReadStock
          ? wmsStockService.getProductStockDetails(productId).catch(() => null)
          : Promise.resolve(null),
      ]);
      setProduct(prod);
      setConversions(convRes.data ?? []);
      setStockDetails(stockRes);
      setUnitOptions(
        (unitsRes.data ?? []).map((u) => ({
          label: `${u.name} (${u.code})`,
          value: u.id,
        }))
      );
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setLoading(false);
    }
  }, [productId, canReadStock]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !product) return;
    if (file.size > 2 * 1024 * 1024) {
      notify.error(isAr ? "الحد الأقصى للصورة 2 ميجابايت" : "Max image size is 2MB");
      return;
    }
    setUploadingImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const uploaded = await wmsProductService.uploadImage(dataUrl);
      await wmsProductService.update(product.id, { image_url: uploaded.image_url });
      notify.success(isAr ? "تم تحديث صورة المنتج" : "Product image updated");
      await loadData();
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setUploadingImg(false);
    }
  };

  const fields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "from_unit_id",
        label: isAr ? "الوحدة البديلة (من) *" : "Alternate Unit (From) *",
        type: "select",
        options: unitOptions,
      },
      {
        name: "to_unit_id",
        label: isAr ? "إلى الوحدة *" : "To Unit *",
        type: "select",
        options: unitOptions,
      },
      {
        name: "conversion_factor",
        label: isAr ? "المعامل (1 من = كم إلى) *" : "Conversion Factor *",
        type: "number",
        colSpan: 2,
      },
    ],
    [isAr, unitOptions]
  );

  const columns: DataTableColumn<WmsUnitConversion>[] = [
    {
      key: "fromUnit",
      label: isAr ? "من وحدة" : "From Unit",
      render: (row) => `${row.fromUnit?.name ?? ""} (${row.fromUnit?.code ?? ""})`,
    },
    {
      key: "conversion_factor",
      label: isAr ? "المعامل" : "Factor",
      render: (row) => (
        <span className="font-mono font-bold text-indigo-700">{Number(row.conversion_factor)}</span>
      ),
    },
    {
      key: "toUnit",
      label: isAr ? "إلى وحدة" : "To Unit",
      render: (row) => `${row.toUnit?.name ?? ""} (${row.toUnit?.code ?? ""})`,
    },
  ];

  const actions: RowAction<WmsUnitConversion>[] = canManage
    ? [{ type: "delete", onClick: (row) => setDeleteTarget(row) }]
    : [];

  return (
    <WmsRoleGuard permission="read:products">
      <div className="p-6 space-y-6">
        <PageHeader
          title={product ? `${product.name} (${product.sku})` : isAr ? "تفاصيل المنتج" : "Product Details"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "المنتجات" : "Products", href: `/${locale}/wms/products` },
            { label: product?.sku ?? `#${productId}` },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push(`/${locale}/wms/products`)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>{isAr ? "العودة لدليل المنتجات" : "Back to products"}</span>
          </button>
          {canReadStock && (
            <Link
              href={`/${locale}/wms/stock/${productId}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Boxes className="h-3.5 w-3.5" />
              <span>{isAr ? "عرض بطاقة المخزون والتكلفة وإعادة التقييم" : "Open Stock & Cost Card"}</span>
            </Link>
          )}
        </div>

        {loading && !product ? (
          <Loading className="min-h-[240px]" />
        ) : product ? (
          <>
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-5">
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-28 w-28 rounded-lg object-cover border border-slate-200"
                  />
                ) : (
                  <ImagePlus className="h-10 w-10 text-slate-300" />
                )}
                {canManage && (
                  <label className="mt-3 cursor-pointer rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    {uploadingImg
                      ? isAr
                        ? "جاري الرفع..."
                        : "Uploading..."
                      : isAr
                      ? "رفع / تغيير الصورة"
                      : "Upload Image"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleImageFile}
                      disabled={uploadingImg}
                    />
                  </label>
                )}
              </div>

              <div className="md:col-span-3 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-400">SKU</p>
                  <p className="font-mono text-sm font-bold text-indigo-600">{product.sku}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isAr ? "الباركود" : "Barcode"}</p>
                  <p className="font-mono text-sm font-semibold text-slate-800">{product.barcode || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isAr ? "التصنيف" : "Category"}</p>
                  <p className="text-sm font-bold text-slate-800">{product.category?.name ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isAr ? "الوحدة الأساسية" : "Base Unit"}</p>
                  <p className="text-sm font-bold text-slate-800">{product.baseUnit?.name ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isAr ? "سعر البيع" : "Selling Price"}</p>
                  <p className="text-sm font-bold text-emerald-700">
                    {Number(product.selling_price ?? 0).toLocaleString()} EGP
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">{isAr ? "حد إعادة الطلب / الأدنى" : "Reorder / Min"}</p>
                  <p className="text-sm font-bold text-slate-800">
                    {Number(product.reorder_point ?? 0)} / {Number(product.min_stock_qty ?? 0)}
                  </p>
                </div>
              </div>
            </div>

            {canReadStock && stockDetails && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Boxes className="h-5 w-5 text-emerald-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      {isAr ? "الأرصدة والتكلفة الحالية عبر المخازن" : "Current Stock Across Warehouses"}
                    </h2>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span>
                      {isAr ? "إجمالي الكمية:" : "Total Qty:"}{" "}
                      <strong className="font-mono text-slate-900">
                        {Number(stockDetails.summary.total_on_hand_qty || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
                        {product.baseUnit?.code || ""}
                      </strong>
                    </span>
                    <span>
                      {isAr ? "إجمالي القيمة:" : "Total Value:"}{" "}
                      <strong className="font-mono text-indigo-700">
                        {Number(stockDetails.summary.total_inventory_value || 0).toFixed(2)}
                      </strong>
                    </span>
                  </div>
                </div>

                {stockDetails.warehouseCosts.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {isAr ? "لا توجد أرصدة لهذا المنتج في المخازن بعد (قم بعمل إذن استلام أو رصيد افتتاحي)." : "No warehouse balances for this SKU yet."}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2 text-start">{isAr ? "المخزن" : "Warehouse"}</th>
                          <th className="px-3 py-2 text-start">{isAr ? "الكمية" : "Qty"}</th>
                          <th className="px-3 py-2 text-start">{isAr ? "متوسط التكلفة" : "WAC Cost"}</th>
                          <th className="px-3 py-2 text-start">{isAr ? "القيمة" : "Value"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {stockDetails.warehouseCosts.map((wc) => (
                          <tr key={wc.id}>
                            <td className="px-3 py-2 font-medium text-slate-800">
                              <Link href={`/${locale}/wms/warehouses/${wc.warehouse_id}`} className="text-indigo-600 hover:underline">
                                {wc.warehouse?.code} — {wc.warehouse?.name}
                              </Link>
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">
                              {Number(wc.total_on_hand_qty || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-600">
                              {Number(wc.current_unit_cost || 0).toFixed(4)}
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-indigo-700">
                              {Number(wc.total_value || 0).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Ruler className="h-5 w-5 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    {isAr ? "تحويلات الوحدات الخاصة بالمنتج" : "Product Unit Conversions"}
                  </h2>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? "إضافة تحويل وحدة" : "Add Conversion"}</span>
                  </button>
                )}
              </div>

              <DataTable
                columns={columns}
                data={conversions}
                loading={loading}
                actions={actions}
                emptyMessage={isAr ? "لا توجد تحويلات مخصصة لهذا المنتج" : "No custom unit conversions"}
              />
            </div>

            <FormModal
              isOpen={modalOpen}
              onClose={() => setModalOpen(false)}
              mode="create"
              entityName={isAr ? "تحويل وحدة" : "Unit Conversion"}
              schema={wmsUnitConversionSchema as z.ZodTypeAny}
              defaultValues={{
                from_unit_id: "",
                to_unit_id: product.base_unit_id,
                conversion_factor: 1,
              }}
              fields={fields}
              onSubmit={async (formData) => {
                await wmsUnitConversionService.create({
                  ...formData,
                  product_id: productId,
                });
                notify.success(isAr ? "تمت إضافة معامل التحويل" : "Conversion added");
                setModalOpen(false);
                await loadData();
              }}
              createTitle={isAr ? "إضافة تحويل وحدة للمنتج" : "Add Product Conversion"}
            />

            <ConfirmDialog
              open={!!deleteTarget}
              title={isAr ? "حذف التحويل" : "Delete Conversion"}
              description={isAr ? "هل تريد حذف معامل التحويل هذا؟" : "Delete this conversion rule?"}
              confirmLabel={isAr ? "حذف" : "Delete"}
              cancelLabel={isAr ? "إلغاء" : "Cancel"}
              loading={deleting}
              onConfirm={async () => {
                if (!deleteTarget) return;
                setDeleting(true);
                try {
                  await wmsUnitConversionService.delete(deleteTarget.id);
                  setDeleteTarget(null);
                  await loadData();
                } catch (err) {
                  notify.handleApiError(err as ApiErrorLike);
                } finally {
                  setDeleting(false);
                }
              }}
              onCancel={() => setDeleteTarget(null)}
            />
          </>
        ) : null}
      </div>
    </WmsRoleGuard>
  );
}
