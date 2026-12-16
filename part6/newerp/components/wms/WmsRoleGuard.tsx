"use client";

import { ReactNode, useEffect, useSyncExternalStore } from "react";
import { getUser } from "@/lib/auth";
import { can, canWithWmsAccess, Permission } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { useLocale } from "next-intl";

const emptySubscribe = () => () => {};

interface WmsRoleGuardProps {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}

export function WmsRoleGuard({ permission, children, fallback }: WmsRoleGuardProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const locale = useLocale();
  const isAr = locale === "ar";
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const wmsLoading = useWmsAccessStore((s) => s.loading);
  const loadedForUserId = useWmsAccessStore((s) => s.loadedForUserId);
  const loadWms = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    void loadWms();
  }, [loadWms]);

  if (!mounted) return null;

  const user = getUser();
  if (!user) {
    return (
      fallback ?? (
        <div className="p-6">
          <div className="flex items-center justify-center h-64 text-rose-600 font-medium">
            {isAr ? "يرجى تسجيل الدخول للمتابعة" : "Please sign in to continue"}
          </div>
        </div>
      )
    );
  }

  // Wait for WMS assignment check only if global role doesn't already grant access
  if (!can(user.role, permission) && (wmsLoading || loadedForUserId !== user.id)) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
          {isAr ? "جاري التحقق من صلاحيات المخازن..." : "Checking WMS permissions..."}
        </div>
      </div>
    );
  }

  if (!canWithWmsAccess(user, wmsAccess, permission)) {
    return (
      fallback ?? (
        <div className="p-6">
          <div className="flex items-center justify-center h-64 text-rose-600 font-medium">
            {isAr
              ? "ليس لديك صلاحية للوصول إلى هذا القسم في نظام المخازن"
              : "You do not have permission to access this WMS section"}
          </div>
        </div>
      )
    );
  }

  return <>{children}</>;
}
