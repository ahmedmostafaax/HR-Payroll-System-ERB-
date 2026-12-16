import { create } from "zustand";
import {
  departmentService,
  shiftService,
  leaveTypeService,
  absenceTypeService,
  bonusTypeService,
  allowanceTypeService,
  insuranceSettingsService,
  companyService,
} from "./services";
import { registerCacheMutationListener } from "./apiCache";
import { getUser, type UserRole } from "./auth";

interface Lookup {
  id: number;
  name: string;
  [key: string]: unknown;
}

interface LookupStore {
  companies: Lookup[];
  departments: Lookup[];
  shifts: Lookup[];
  leaveTypes: Lookup[];
  absenceTypes: Lookup[];
  bonusTypes: Lookup[];
  allowanceTypes: Lookup[];
  insuranceSettings: Lookup[];
  loaded: boolean;
  load: () => Promise<void>;
  reset: () => void;
}

const ADMIN_LOOKUP_ROLES: UserRole[] = [
  "SUPER-ADMIN",
  "ADMIN",
  "HR",
  "ACCOUNTING",
];

let inFlightLookupPromise: Promise<void> | null = null;

export const useLookupStore = create<LookupStore>((set, get) => ({
  companies: [],
  departments: [],
  shifts: [],
  leaveTypes: [],
  absenceTypes: [],
  bonusTypes: [],
  allowanceTypes: [],
  insuranceSettings: [],
  loaded: false,

  load: async () => {
    if (get().loaded) return;
    if (inFlightLookupPromise) return inFlightLookupPromise;

    inFlightLookupPromise = (async () => {
      const role = getUser()?.role;
      const isEmployeePortal = role === "EMPLOYEE";

      if (isEmployeePortal) {
        const leaveTypes = await leaveTypeService.getAll({ limit: 100 }).catch(() => null);
        set({
          leaveTypes: leaveTypes ? (leaveTypes.data as unknown as Lookup[]) : [],
          loaded: true,
        });
        return;
      }

      if (!role || !ADMIN_LOOKUP_ROLES.includes(role)) {
        set({ loaded: true });
        return;
      }

      const [depts, shifts, leaveTypes, absenceTypes, bonusTypes, allowanceTypes, insurance, comps] =
        await Promise.allSettled([
          departmentService.getAll({ limit: 200 }),
          shiftService.getAll({ limit: 50 }),
          leaveTypeService.getAll({ limit: 50 }),
          absenceTypeService.getAll({ limit: 50 }),
          bonusTypeService.getAll({ limit: 50 }),
          allowanceTypeService.getAll({ limit: 50 }),
          insuranceSettingsService.getAll({ limit: 10 }),
          companyService.getAll({ limit: 100 }),
        ]);

      set({
        companies:
          comps.status === "fulfilled" ? (comps.value.data as unknown as Lookup[]) : [],
        departments:
          depts.status === "fulfilled" ? (depts.value.data as unknown as Lookup[]) : [],
        shifts: shifts.status === "fulfilled" ? (shifts.value.data as unknown as Lookup[]) : [],
        leaveTypes:
          leaveTypes.status === "fulfilled" ? (leaveTypes.value.data as unknown as Lookup[]) : [],
        absenceTypes:
          absenceTypes.status === "fulfilled"
            ? (absenceTypes.value.data as unknown as Lookup[])
            : [],
        bonusTypes:
          bonusTypes.status === "fulfilled" ? (bonusTypes.value.data as unknown as Lookup[]) : [],
        allowanceTypes:
          allowanceTypes.status === "fulfilled"
            ? (allowanceTypes.value.data as unknown as Lookup[])
            : [],
        insuranceSettings:
          insurance.status === "fulfilled" ? (insurance.value.data as unknown as Lookup[]) : [],
        loaded: true,
      });
    })().finally(() => {
      inFlightLookupPromise = null;
    });

    return inFlightLookupPromise;
  },

  reset: () => {
    inFlightLookupPromise = null;
    set({
      companies: [],
      departments: [],
      shifts: [],
      leaveTypes: [],
      absenceTypes: [],
      bonusTypes: [],
      allowanceTypes: [],
      insuranceSettings: [],
      loaded: false,
    });
  },
}));

const LOOKUP_MUTATION_PREFIXES = [
  "/company",
  "/department",
  "/shift",
  "/leavetype",
  "/absencetype",
  "/bonustype",
  "/allowancetype",
  "/insurancesetting",
];

if (typeof window !== "undefined") {
  registerCacheMutationListener((path) => {
    if (LOOKUP_MUTATION_PREFIXES.some((p) => path.includes(p))) {
      useLookupStore.setState({ loaded: false });
    }
  });
}
