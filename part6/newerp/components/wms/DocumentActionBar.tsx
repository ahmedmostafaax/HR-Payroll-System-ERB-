"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/shared";

interface DocumentActionBarProps {
  status: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  locale: string;
  canEdit?: boolean;
  canConfirm?: boolean;
  canReverse?: boolean;
  canDelete?: boolean;
  isEditing?: boolean;
  busy?: boolean;
  onToggleEdit?: () => void;
  onSaveEdit?: () => void;
  onConfirm?: () => Promise<void> | void;
  onReverse?: (reason: string) => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
}

export function DocumentActionBar({
  status,
  locale,
  canEdit = false,
  canConfirm = false,
  canReverse = false,
  canDelete = false,
  isEditing = false,
  busy = false,
  onToggleEdit,
  onSaveEdit,
  onConfirm,
  onReverse,
  onDelete,
}: DocumentActionBarProps) {
  const isAr = locale === "ar";
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reversalReason, setReversalReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  const statusMeta = {
    draft: {
      label: isAr ? "مسودة" : "Draft",
      cls: "bg-slate-100 text-slate-700 border-slate-200",
    },
    pending_approval: {
      label: isAr ? "بانتظار الاعتماد" : "Pending Approval",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    },
    confirmed: {
      label: isAr ? "مؤكد" : "Confirmed",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    rejected: {
      label: isAr ? "مرفوض" : "Rejected",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
    },
    reversed: {
      label: isAr ? "معكوس" : "Reversed",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
    },
  }[status];

  const handleReverseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reversalReason.trim();
    if (trimmed.length < 2) {
      setReasonError(isAr ? "يرجى كتابة سبب العكس (حرفين على الأقل)" : "Enter a reversal reason");
      return;
    }
    setReasonError("");
    await onReverse?.(trimmed);
    setReverseOpen(false);
    setReversalReason("");
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.cls}`}
        >
          {statusMeta.label}
        </span>

        {status === "draft" && (
          <>
            {canEdit && onToggleEdit && !isEditing && (
              <button
                type="button"
                disabled={busy}
                onClick={onToggleEdit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                {isAr ? "تعديل المسودة" : "Edit Draft"}
              </button>
            )}

            {canEdit && isEditing && onSaveEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={onSaveEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {isAr ? "حفظ التعديلات" : "Save Changes"}
              </button>
            )}

            {canEdit && isEditing && onToggleEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={onToggleEdit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition disabled:opacity-50"
              >
                {isAr ? "إلغاء التعديل" : "Cancel"}
              </button>
            )}

            {canConfirm && onConfirm && !isEditing && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isAr ? "تأكيد وترحيل" : "Confirm & Post"}
              </button>
            )}

            {canDelete && onDelete && !isEditing && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isAr ? "حذف" : "Delete"}
              </button>
            )}
          </>
        )}

        {status === "confirmed" && canReverse && onReverse && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setReverseOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isAr ? "عكس المستند" : "Reverse Document"}
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          setConfirmOpen(false);
          await onConfirm?.();
        }}
        title={isAr ? "تأكيد وترحيل المستند" : "Confirm & Post Document"}
        description={
          isAr
            ? "سيتم تحديث أرصدة المخزون وحساب التكلفة المتوسطة المرجحة وإنشاء القيد المحاسبي. لا يمكن تعديل المستند بعد التأكيد."
            : "This updates stock balances, recalculates moving weighted average cost, and posts a journal entry. Confirmed receipts cannot be edited."
        }
        confirmLabel={isAr ? "تأكيد الترحيل" : "Confirm"}
        cancelLabel={isAr ? "إلغاء" : "Cancel"}
        variant="warning"
        loading={busy}
      />

      <ConfirmDialog
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          setDeleteOpen(false);
          await onDelete?.();
        }}
        title={isAr ? "حذف المسودة" : "Delete Draft"}
        description={
          isAr
            ? "هل أنت متأكد من حذف مسودة إذن الاستلام؟"
            : "Are you sure you want to delete this draft receipt?"
        }
        confirmLabel={isAr ? "حذف" : "Delete"}
        cancelLabel={isAr ? "إلغاء" : "Cancel"}
        variant="danger"
        loading={busy}
      />

      {reverseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            dir={isAr ? "rtl" : "ltr"}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "عكس إذن الاستلام المؤكد" : "Reverse Confirmed Receipt"}
              </h3>
              <button
                type="button"
                onClick={() => setReverseOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleReverseSubmit} className="space-y-4">
              <p className="text-xs text-slate-500">
                {isAr
                  ? "سيتم عكس حركات المخزون وإعادة حساب متوسط التكلفة وإنشاء قيد محاسبي عكسي مع الاحتفاظ بسجل المستند الأصلي."
                  : "This reverses stock movements, restores weighted average cost, and creates an accounting reversal entry while keeping the original document immutable."}
              </p>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "سبب العكس *" : "Reversal Reason *"}
                </label>
                <textarea
                  rows={3}
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder={
                    isAr
                      ? "مثال: خطأ في الكمية المستلمة أو اسم المورد..."
                      : "Example: Incorrect received quantity or supplier..."
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                />
                {reasonError && <p className="mt-1 text-xs text-rose-600">{reasonError}</p>}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReverseOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isAr ? "تنفيذ العكس" : "Execute Reversal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
