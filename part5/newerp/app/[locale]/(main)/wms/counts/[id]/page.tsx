"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, FilePlus2, Loader2, Save } from "lucide-react";
import { PageHeader } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { wmsPhysicalCountService, type WmsPhysicalCount } from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsPhysicalCountDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const countId = params?.id as string;
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);
  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:stockAdjustments");

  const [count, setCount] = useState<WmsPhysicalCount | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [countedEdits, setCountedEdits] = useState<Record<number, string>>({});

  const loadCount = useCallback(async () => {
    if (!countId) return;
    setLoading(true);
    try {
      const doc = await wmsPhysicalCountService.getById(countId);
      setCount(doc);
      const map: Record<number, string> = {};
      for (const it of doc.items || []) {
        if (it.id) map[it.id] = String(it.counted_qty);
      }
      setCountedEdits(map);
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to load count"));
    } finally {
      setLoading(false);
    }
  }, [countId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadCount();
    });
    return () => {
      active = false;
    };
  }, [loadCount]);

  if (loading) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري التحميل..." : "Loading..."}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  if (!count) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {isAr ? "مستند الجرد غير موجود" : "Physical count not found"}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  const handleSaveCounts = async () => {
    setBusy(true);
    try {
      const updated = await wmsPhysicalCountService.update(count.id, {
        items: (count.items || []).map((it) => ({
          product_id: it.product_id,
          location_id: it.location_id,
          counted_qty: Number(it.id ? countedEdits[it.id] ?? it.counted_qty : it.counted_qty),
          notes: it.notes || null,
        })),
      });
      setCount(updated);
      notify.success(isAr ? "تم تحديث كميات الجرد واحتساب الفروقات" : "Count quantities updated");
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Update failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={`${isAr ? "مستند جرد فعلي" : "Physical Count"} — ${count.count_number}`}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "الجرد الفعلي" : "Physical Counts", href: `/${locale}/wms/counts` },
            { label: count.count_number },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}/wms/counts`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>{isAr ? "العودة للجرد الفعلي" : "Back to Physical Counts"}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {count.status}
            </span>
            {count.status === "draft" && canManage && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveCounts}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {isAr ? "حفظ العد الفعلي" : "Save Counts"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const upd = await wmsPhysicalCountService.complete(count.id);
                      setCount(upd);
                      notify.success(isAr ? "تم إنهاء الجرد" : "Count completed");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isAr ? "إنهاء الجرد" : "Complete"}
                </button>
              </>
            )}
            {(count.status === "draft" || count.status === "completed") && canManage && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const res = await wmsPhysicalCountService.generateAdjustment(count.id);
                    notify.success(isAr ? "تم توليد مستند تسوية الفروقات بنجاح" : "Adjustment created from count");
                    router.push(`/${locale}/wms/adjustments/${res.adjustment.id}`);
                  } catch (err) {
                    notify.error(getApiErrorMessage(err, "Failed"));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                {isAr ? "توليد مستند تسوية فروقات" : "Generate Adjustment"}
              </button>
            )}
            {count.generatedAdjustment && (
              <Link
                href={`/${locale}/wms/adjustments/${count.generatedAdjustment.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                {isAr ? "فتح التسوية:" : "View Adjustment:"} {count.generatedAdjustment.adjustment_number}
              </Link>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الصنف" : "Product"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الموقع" : "Location"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الرصيد الدفتري" : "Expected Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "العد الفعلي" : "Counted Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الفرق" : "Variance"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "قيمة الفرق" : "Variance Value"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(count.items || []).map((item, idx) => {
                  const v = Number(item.variance_qty || 0);
                  return (
                    <tr key={item.id || idx}>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-slate-900">{item.product?.name}</span>
                        <div className="font-mono text-[11px] text-slate-400">{item.product?.sku}</div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">{item.location?.code}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{Number(item.expected_qty)}</td>
                      <td className="px-3 py-2.5">
                        {count.status === "draft" && canManage && item.id ? (
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={countedEdits[item.id] ?? String(item.counted_qty)}
                            onChange={(e) => setCountedEdits({ ...countedEdits, [item.id!]: e.target.value })}
                            className="w-28 rounded-xl border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                          />
                        ) : (
                          <span className="font-mono text-xs font-bold text-slate-900">{Number(item.counted_qty)}</span>
                        )}
                      </td>
                      <td className={`px-3 py-2.5 font-mono text-xs font-bold ${v > 0 ? "text-emerald-600" : v < 0 ? "text-rose-600" : "text-slate-400"}`}>
                        {v > 0 ? "+" : ""}
                        {v}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{Number(item.variance_value || 0).toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </WmsRoleGuard>
  );
}
