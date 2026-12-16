import { create } from "zustand";
import api from "./api";
import { getUser } from "./auth";

export interface WmsPermissionCatalogItem {
  key: string;
  labelAr: string;
  labelEn: string;
  sensitive: boolean;
}

export interface WmsMyAccessData {
  userId: number;
  globalRole: string;
  wmsRole: "WAREHOUSE_MANAGER" | null;
  wmsRoleLabel: string | null;
  hasWmsAccess: boolean;
  isGlobalOrCompanyAdmin: boolean;
  hasBroadWarehouseAccess: boolean;
  allowedWarehouseIds: number[] | null;
  permissions: string[];
  permissionCatalog: WmsPermissionCatalogItem[];
}

interface WmsAccessStore {
  loadedForUserId: number | null;
  loading: boolean;
  data: WmsMyAccessData | null;
  load: (force?: boolean) => Promise<void>;
  reset: () => void;
}

export const useWmsAccessStore = create<WmsAccessStore>((set, get) => ({
  loadedForUserId: null,
  loading: false,
  data: null,

  load: async (force = false) => {
    const user = getUser();
    if (!user) {
      set({ loadedForUserId: null, data: null, loading: false });
      return;
    }

    const state = get();
    if (!force && state.loading) return;
    if (!force && state.loadedForUserId === user.id && state.data) return;

    set({ loading: true });
    try {
      const res = await api.get(
        "/wms/my-access",
        force ? { headers: { "x-skip-cache": "true" } } : undefined
      );
      const payload = res.data?.data ?? res.data;
      set({
        loadedForUserId: user.id,
        data: payload as WmsMyAccessData,
        loading: false,
      });
    } catch {
      set({ loadedForUserId: user.id, data: null, loading: false });
    }
  },

  reset: () => set({ loadedForUserId: null, data: null, loading: false }),
}));
