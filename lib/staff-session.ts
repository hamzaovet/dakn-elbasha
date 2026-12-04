export interface StaffUserSession {
  id: string;
  name: string;
  username: string;
  role: string;
  branchId?: string | null;
  branchName?: string | null;
  branchCode?: string | null;
  specialistId?: string | null;
  chairNumber?: number | null;
  permissions?: string[];
}

export interface KioskBranchBinding {
  branchId: string;
  branchName: string;
  branchCode?: string | null;
  boundBy?: string;
  boundAt?: string;
}

const STORAGE_KEYS = ["basha_staff_user", "saddam_staff_user"] as const;
const COOKIE_NAME = "basha_staff_session";
const KIOSK_BRANCH_KEY = "basha_kiosk_branch";
const KIOSK_BRANCH_COOKIE = "basha_kiosk_branch_cookie";
const KIOSK_MODE_KEY = "basha_kiosk_mode_active";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function saveStaffSession(user: StaffUserSession): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(user);

  for (const key of STORAGE_KEYS) {
    try {
      window.localStorage.setItem(key, serialized);
    } catch {}
    try {
      window.sessionStorage.setItem(key, serialized);
    } catch {}
  }

  try {
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(serialized)}; path=/; max-age=604800; SameSite=Lax`;
  } catch {}
}

export function readStaffSession(): StaffUserSession | null {
  if (typeof window === "undefined") return null;

  const candidates: (string | null)[] = [];
  for (const key of STORAGE_KEYS) {
    try {
      candidates.push(window.localStorage.getItem(key));
    } catch {}
  }
  for (const key of STORAGE_KEYS) {
    try {
      candidates.push(window.sessionStorage.getItem(key));
    } catch {}
  }
  try {
    candidates.push(readCookie(COOKIE_NAME));
  } catch {}

  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as StaffUserSession;
      if (parsed && parsed.id && parsed.role) {
        // Ensure localStorage stays hydrated if recovered from sessionStorage or cookie
        try {
          if (!window.localStorage.getItem("basha_staff_user")) {
            window.localStorage.setItem("basha_staff_user", raw);
          }
        } catch {}
        return parsed;
      }
    } catch {}
  }

  return null;
}

export function clearStaffSession(): void {
  if (typeof window === "undefined") return;

  for (const key of STORAGE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {}
    try {
      window.sessionStorage.removeItem(key);
    } catch {}
  }

  try {
    document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
  } catch {}
}

export function getDefaultRouteForRole(role: string): string {
  if (
    role === "owner" ||
    role === "general_manager" ||
    role === "operations_manager" ||
    role === "manager" ||
    role === "warehouse_manager" ||
    role === "marketing"
  ) {
    return "/admin";
  }
  if (role === "cashier") {
    return "/pos";
  }
  if (
    role === "sales" ||
    role === "booking_dispatcher" ||
    role === "coordinator" ||
    role === "receptionist"
  ) {
    return "/coordinator";
  }
  if (role === "buffet") {
    return "/buffet";
  }
  if (role === "specialist") {
    return "/chair";
  }
  return "/admin";
}

export const BIG_FOUR_ROLES = ["owner", "general_manager", "operations_manager"] as const;

export function isBigFourRole(role?: string | null): boolean {
  if (!role) return false;
  return (BIG_FOUR_ROLES as readonly string[]).includes(role);
}

export function saveKioskBranchBinding(binding: KioskBranchBinding): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(binding);
  try {
    window.localStorage.setItem(KIOSK_BRANCH_KEY, serialized);
    window.localStorage.setItem(KIOSK_MODE_KEY, "1");
  } catch {}
  try {
    document.cookie = `${KIOSK_BRANCH_COOKIE}=${encodeURIComponent(serialized)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {}
}

export function readKioskBranchBinding(): KioskBranchBinding | null {
  if (typeof window === "undefined") return null;
  const sources: (string | null)[] = [];
  try {
    sources.push(window.localStorage.getItem(KIOSK_BRANCH_KEY));
  } catch {}
  try {
    sources.push(readCookie(KIOSK_BRANCH_COOKIE));
  } catch {}

  for (const raw of sources) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as KioskBranchBinding;
      if (parsed && parsed.branchId && parsed.branchName) {
        return parsed;
      }
    } catch {}
  }
  return null;
}

export function clearKioskBranchBinding(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KIOSK_BRANCH_KEY);
    window.localStorage.removeItem(KIOSK_MODE_KEY);
  } catch {}
  try {
    document.cookie = `${KIOSK_BRANCH_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  } catch {}
}

export function setKioskModeActive(active: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (active) {
      window.localStorage.setItem(KIOSK_MODE_KEY, "1");
    } else {
      window.localStorage.removeItem(KIOSK_MODE_KEY);
    }
  } catch {}
}

export function isKioskModeActive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.localStorage.getItem(KIOSK_MODE_KEY) === "1" ||
      Boolean(readKioskBranchBinding())
    );
  } catch {
    return false;
  }
}
