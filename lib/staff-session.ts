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

const STORAGE_KEYS = ["basha_staff_user", "saddam_staff_user"] as const;
const COOKIE_NAME = "basha_staff_session";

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
  if (role === "specialist" || role === "buffet") {
    return "/chair";
  }
  return "/admin";
}
