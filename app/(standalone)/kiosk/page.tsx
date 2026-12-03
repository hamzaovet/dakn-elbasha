"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  Lock,
  KeyRound,
  User,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  Delete,
  CheckCircle2,
  Clock,
  Sparkles,
  Building2,
  X,
  AlertCircle,
  Unlock,
} from "lucide-react";
import {
  clearKioskBranchBinding,
  clearStaffSession,
  KioskBranchBinding,
  readKioskBranchBinding,
  saveKioskBranchBinding,
  saveStaffSession,
  setKioskModeActive,
} from "@/lib/staff-session";

interface KioskStaffItem {
  userId: string;
  name: string;
  role: string;
  branchId: string | null;
  branchName: string | null;
  specialistId: string | null;
  photo: string | null;
  title: string;
  chairNumber: number | null;
  status: string;
  activeCustomer: string | null;
  waitingCount: number;
  pinLength: number;
}

interface BranchOption {
  id: string;
  name: string;
  code: string;
}

export default function SharedTabletKioskPage() {
  const router = useRouter();

  const [binding, setBinding] = useState<KioskBranchBinding | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [staffList, setStaffList] = useState<KioskStaffItem[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);

  // First-time binding state (strictly zero autofill)
  const [bindUsername, setBindUsername] = useState("");
  const [bindPassword, setBindPassword] = useState("");
  const [bindPin, setBindPin] = useState("");
  const [bindLoading, setBindLoading] = useState(false);
  const [bindError, setBindError] = useState("");
  const [pendingBranchPick, setPendingBranchPick] = useState<{
    user: any;
    branches: BranchOption[];
  } | null>(null);

  // Selected specialist touch PIN modal state
  const [selectedStaff, setSelectedStaff] = useState<KioskStaffItem | null>(null);
  const [enteredPin, setEnteredPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinSubmitting, setPinSubmitting] = useState(false);

  // Manager unbind modal state
  const [showUnbindModal, setShowUnbindModal] = useState(false);
  const [unbindUsername, setUnbindUsername] = useState("");
  const [unbindPassword, setUnbindPassword] = useState("");
  const [unbindPin, setUnbindPin] = useState("");
  const [unbindError, setUnbindError] = useState("");
  const [unbindLoading, setUnbindLoading] = useState(false);

  const loadKioskStaff = useCallback(async (branchId: string, silent = true) => {
    try {
      if (!silent) setLoadingStaff(true);
      const res = await fetch(`/api/kiosk?branchId=${encodeURIComponent(branchId)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setStaffList(data.staff || []);
        setBranches(data.branches || []);
      }
    } catch {} finally {
      if (!silent) setLoadingStaff(false);
    }
  }, []);

  useEffect(() => {
    // Entering the shared kiosk always locks any previous personal specialist session
    clearStaffSession();
    setBindUsername("");
    setBindPassword("");
    setBindPin("");

    const savedBinding = readKioskBranchBinding();
    if (savedBinding) {
      setBinding(savedBinding);
      setKioskModeActive(true);
      loadKioskStaff(savedBinding.branchId, false);
    }
    setInitializing(false);
  }, [loadKioskStaff]);

  useEffect(() => {
    if (!binding?.branchId) return;
    const interval = setInterval(() => {
      loadKioskStaff(binding.branchId, true);
    }, 10000);
    return () => clearInterval(interval);
  }, [binding?.branchId, loadKioskStaff]);

  const handleBindTablet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindUsername.trim() || !bindPassword.trim()) {
      setBindError("يرجى إدخال اسم المستخدم وكلمة المرور");
      return;
    }

    try {
      setBindLoading(true);
      setBindError("");
      const res = await fetch("/api/kiosk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "BIND_TABLET",
          username: bindUsername.trim(),
          password: bindPassword.trim(),
          pin: bindPin.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success || !data.user) {
        setBindError(data.error || "بيانات التحقق غير صحيحة");
        return;
      }

      const u = data.user;
      const availableBranches: BranchOption[] = data.branches || [];
      setBranches(availableBranches);

      // Multi-branch manager chooses which branch this tablet serves
      if (!u.branchId && availableBranches.length > 0) {
        setPendingBranchPick({ user: u, branches: availableBranches });
        setBindUsername("");
        setBindPassword("");
        setBindPin("");
        return;
      }

      const targetBranch = availableBranches.find((b) => b.id === u.branchId);
      const newBinding: KioskBranchBinding = {
        branchId: u.branchId,
        branchName: u.branchName || targetBranch?.name || "الفرع المربوط",
        branchCode: u.branchCode || targetBranch?.code || null,
        boundBy: u.name,
        boundAt: new Date().toISOString(),
      };
      saveKioskBranchBinding(newBinding);
      setBinding(newBinding);
      setBindUsername("");
      setBindPassword("");
      setBindPin("");
      loadKioskStaff(newBinding.branchId, false);
    } catch {
      setBindError("تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى");
    } finally {
      setBindLoading(false);
    }
  };

  const handlePickBranchForTablet = (branch: BranchOption) => {
    const newBinding: KioskBranchBinding = {
      branchId: branch.id,
      branchName: branch.name,
      branchCode: branch.code,
      boundBy: pendingBranchPick?.user?.name || "الإدارة",
      boundAt: new Date().toISOString(),
    };
    saveKioskBranchBinding(newBinding);
    setPendingBranchPick(null);
    setBinding(newBinding);
    loadKioskStaff(branch.id, false);
  };

  const submitPinUnlock = useCallback(
    async (staff: KioskStaffItem, pinCode: string) => {
      if (!pinCode.trim() || pinSubmitting) return;
      try {
        setPinSubmitting(true);
        setPinError("");
        const res = await fetch("/api/kiosk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "PIN_UNLOCK",
            userId: staff.userId,
            branchId: binding?.branchId,
            pin: pinCode.trim(),
          }),
        });
        const data = await res.json();
        if (data.success && data.user) {
          saveStaffSession(data.user);
          setKioskModeActive(true);
          router.push("/chair");
        } else {
          setPinError(data.error || "رمز الـ PIN غير صحيح");
          setEnteredPin("");
        }
      } catch {
        setPinError("تعذر الاتصال بالخادم");
      } finally {
        setPinSubmitting(false);
      }
    },
    [binding?.branchId, pinSubmitting, router]
  );

  const handleKeypadDigit = (digit: string) => {
    if (!selectedStaff || pinSubmitting) return;
    const maxLen = Math.max(4, Math.min(8, selectedStaff.pinLength || 6));
    if (enteredPin.length >= maxLen) return;
    const next = enteredPin + digit;
    setEnteredPin(next);
    setPinError("");
    if (next.length === maxLen) {
      submitPinUnlock(selectedStaff, next);
    }
  };

  const handleKeypadBackspace = () => {
    if (pinSubmitting) return;
    setEnteredPin((prev) => prev.slice(0, -1));
    setPinError("");
  };

  const handleKeypadClear = () => {
    if (pinSubmitting) return;
    setEnteredPin("");
    setPinError("");
  };

  const handleUnbindTablet = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setUnbindLoading(true);
      setUnbindError("");
      const res = await fetch("/api/kiosk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UNBIND_TABLET",
          username: unbindUsername.trim(),
          password: unbindPassword.trim(),
          pin: unbindPin.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setUnbindError(data.error || "بيانات الإدارة غير صحيحة");
        return;
      }
      clearKioskBranchBinding();
      clearStaffSession();
      setBinding(null);
      setStaffList([]);
      setShowUnbindModal(false);
      setUnbindUsername("");
      setUnbindPassword("");
      setUnbindPin("");
    } catch {
      setUnbindError("تعذر الاتصال بالخادم");
    } finally {
      setUnbindLoading(false);
    }
  };

  const isWomenBranch = Boolean(
    binding?.branchName?.includes("حمام") || binding?.branchName?.includes("حريمي")
  );
  const isClinicBranch = Boolean(
    binding?.branchName?.includes("Care") || binding?.branchName?.includes("كيف")
  );

  const accentText = isWomenBranch
    ? "text-rose-400"
    : isClinicBranch
    ? "text-teal-400"
    : "text-amber-400";
  const accentBorder = isWomenBranch
    ? "border-rose-500/35"
    : isClinicBranch
    ? "border-teal-500/35"
    : "border-amber-500/35";
  const accentBtn = isWomenBranch
    ? "bg-rose-500 hover:bg-rose-400 text-white"
    : isClinicBranch
    ? "bg-teal-500 hover:bg-teal-400 text-slate-950"
    : "bg-amber-500 hover:bg-amber-400 text-slate-950";

  if (initializing) {
    return (
      <div className="min-h-screen bg-[#07070b] flex items-center justify-center text-amber-400 font-bold" dir="rtl">
        جاري تهيئة شاشة المختصين...
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#07070b] text-slate-100 flex flex-col font-sans relative selection:bg-amber-500 selection:text-black"
      dir="rtl"
    >
      {/* Background Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className={`absolute -top-24 -right-24 w-[460px] h-[460px] rounded-full blur-[140px] ${
            isWomenBranch ? "bg-rose-600/15" : isClinicBranch ? "bg-teal-500/15" : "bg-amber-500/12"
          }`}
        />
        <div className="absolute -bottom-24 -left-24 w-[420px] h-[420px] rounded-full bg-amber-500/10 blur-[140px]" />
      </div>

      {/* Header */}
      <header className={`relative z-20 px-4 sm:px-8 py-4 border-b ${accentBorder} bg-[#0e0e16]/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl overflow-hidden border-2 ${accentBorder} bg-[#181715] p-1 shrink-0`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                isWomenBranch
                  ? "/hammam-login-logo.jpg"
                  : isClinicBranch
                  ? "/careincave-login-logo.jpg"
                  : "/dakn-login-logo.jpg"
              }
              alt="شعار الفرع"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div>
            <h1 className="text-base sm:text-xl font-black text-white flex items-center gap-2">
              <Users className={`w-5 h-5 ${accentText}`} />
              <span>شاشة المختصين المشتركة للتابلت 👑</span>
            </h1>
            <p className={`text-xs font-bold ${accentText}`}>
              {binding ? binding.branchName : "تفعيل التابلت للفرع لأول مرة فقط"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {binding && (
            <>
              <button
                type="button"
                onClick={() => loadKioskStaff(binding.branchId, false)}
                className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStaff ? "animate-spin" : ""}`} />
                <span>تحديث</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnbindUsername("");
                  setUnbindPassword("");
                  setUnbindPin("");
                  setUnbindError("");
                  setShowUnbindModal(true);
                }}
                className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-bold text-rose-300 flex items-center gap-1.5 cursor-pointer transition"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>تغيير الفرع</span>
              </button>
            </>
          )}
          <Link
            href="/login"
            className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-1.5 transition"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الدخول الكامل</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto p-4 sm:p-8 flex flex-col justify-center">
        {!binding && !pendingBranchPick && (
          <div className="max-w-md w-full mx-auto bg-[#12121a]/95 border-2 border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto text-amber-400">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-black text-white">تفعيل تابلت المختصين (مرة واحدة فقط)</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                سجّل الدخول ببيانات مدير الفرع أو أحد المختصين لأول مرة لربط هذا التابلت بالفرع، وبعدها كل مختص يدخل بلمس صورته + رمز PIN فقط!
              </p>
            </div>

            {bindError && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bindError}</span>
              </div>
            )}

            <form onSubmit={handleBindTablet} className="space-y-3.5" autoComplete="off">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span>اسم المستخدم:</span>
                </label>
                <input
                  type="text"
                  name="kiosk_bind_usr"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                  required
                  value={bindUsername}
                  onChange={(e) => setBindUsername(e.target.value)}
                  placeholder="مثال: ahmed-bibo أو hossam"
                  className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>كلمة المرور:</span>
                </label>
                <input
                  type="text"
                  name="kiosk_bind_pwd"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                  required
                  value={bindPassword}
                  onChange={(e) => setBindPassword(e.target.value)}
                  placeholder="•••••••••"
                  style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>رمز الـ PIN:</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  name="kiosk_bind_pin"
                  autoComplete="off"
                  data-lpignore="true"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                  maxLength={6}
                  value={bindPin}
                  onChange={(e) => setBindPin(e.target.value)}
                  placeholder="••••••"
                  style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-center text-xs text-amber-400 font-mono font-black tracking-widest focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                disabled={bindLoading}
                className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{bindLoading ? "جاري التفعيل..." : "تفعيل وربط التابلت بالفرع 🔒"}</span>
              </button>
            </form>
          </div>
        )}

        {/* Branch Picker for Multi-Branch Managers */}
        {!binding && pendingBranchPick && (
          <div className="max-w-lg w-full mx-auto bg-[#12121a]/95 border-2 border-amber-500/35 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-lg font-black text-white">اختار الفرع اللي التابلت ده شغال فيه 🏪</h2>
              <p className="text-xs text-slate-400">
                أهلاً {pendingBranchPick.user.name} — اختار الفرع لتظهر أيقونات مختصيه على هذا التابلت:
              </p>
            </div>
            <div className="space-y-3">
              {pendingBranchPick.branches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handlePickBranchForTablet(b)}
                  className="w-full p-4 rounded-2xl bg-white/5 hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/60 text-right flex items-center justify-between transition cursor-pointer"
                >
                  <div>
                    <div className="font-black text-sm text-white">{b.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{b.code}</div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-amber-400" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Shared Branch Specialists Grid */}
        {binding && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white">
                <Sparkles className={`w-4 h-4 ${accentText}`} />
                <span>اضغط على صورتك أو اسمك ثم أدخل رمز الـ PIN السريع لفتح الكرسي الخاص بك</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300 bg-black/40 px-3 py-1.5 rounded-xl border border-white/10">
                <Clock className={`w-3.5 h-3.5 ${accentText}`} />
                <span>قفل ورجوع تلقائي بعد دقيقتين من عدم الاستخدام</span>
              </div>
            </div>

            {staffList.length === 0 ? (
              <div className="p-10 rounded-3xl bg-[#12121a]/80 border border-white/10 text-center space-y-2">
                <p className="text-sm font-black text-white">لا يوجد مختصون مسجلون حالياً على هذا الفرع</p>
                <p className="text-xs text-slate-400">تأكد من ربط التابلت بالفرع الصحيح أو إضافة المختصين من لوحة الإدارة.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {staffList.map((staff) => {
                  const isBusy = staff.status === "WITH_CLIENT";
                  const isBreak = staff.status === "BREAK";
                  return (
                    <button
                      key={staff.userId}
                      type="button"
                      onClick={() => {
                        setSelectedStaff(staff);
                        setEnteredPin("");
                        setPinError("");
                      }}
                      className={`group relative text-center p-5 rounded-3xl bg-[#12121c]/95 border-2 transition-all duration-200 hover:-translate-y-1 active:scale-95 shadow-xl cursor-pointer flex flex-col items-center gap-3 ${
                        isBusy
                          ? "border-amber-500/45 hover:border-amber-400"
                          : isWomenBranch
                          ? "border-rose-500/25 hover:border-rose-400"
                          : "border-white/10 hover:border-amber-400"
                      }`}
                    >
                      {/* Chair number badge */}
                      {staff.chairNumber && (
                        <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/70 border border-white/15 text-[10px] font-mono font-black text-amber-300">
                          ك #{staff.chairNumber}
                        </span>
                      )}

                      {/* Waiting count badge */}
                      {staff.waitingCount > 0 && (
                        <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-[10px] font-black text-rose-300">
                          انتظار: {staff.waitingCount}
                        </span>
                      )}

                      {/* Avatar */}
                      <div
                        className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 p-0.5 transition group-hover:scale-105 ${
                          isBusy
                            ? "border-amber-400 shadow-lg shadow-amber-500/20"
                            : isWomenBranch
                            ? "border-rose-400/70"
                            : "border-emerald-400/70"
                        } bg-[#1b1b26] flex items-center justify-center`}
                      >
                        {staff.photo && staff.photo !== "/barber-placeholder.jpg" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={staff.photo}
                            alt={staff.name}
                            className="w-full h-full object-cover rounded-full"
                          />
                        ) : (
                          <span className={`text-2xl font-black ${accentText}`}>
                            {staff.name.replace(/^(مستر|كابتن)\s+/u, "").slice(0, 2)}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-sm sm:text-base font-black text-white leading-snug">
                          {staff.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-semibold line-clamp-1">
                          {staff.title}
                        </p>
                      </div>

                      <div
                        className={`w-full py-1.5 px-2.5 rounded-xl text-[10px] font-black border ${
                          isBusy
                            ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                            : isBreak
                            ? "bg-sky-500/15 text-sky-300 border-sky-500/35"
                            : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                        }`}
                      >
                        {isBusy
                          ? `معاه عميل (${staff.activeCustomer || "جاري العمل"})`
                          : isBreak
                          ? "في استراحة ☕"
                          : "متاح الآن 🟢"}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Touch Numeric PIN Modal (Strictly <button> controls, ZERO autofill inputs) */}
      {selectedStaff && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !pinSubmitting && setSelectedStaff(null)}
        >
          <div
            className={`w-full max-w-sm bg-[#12121a] border-2 ${accentBorder} rounded-3xl p-6 shadow-2xl space-y-5 relative`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedStaff(null)}
              disabled={pinSubmitting}
              className="absolute top-4 left-4 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-2">
              <div className={`w-16 h-16 rounded-full overflow-hidden border-2 ${accentBorder} mx-auto bg-[#1b1b26] flex items-center justify-center`}>
                {selectedStaff.photo && selectedStaff.photo !== "/barber-placeholder.jpg" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedStaff.photo} alt={selectedStaff.name} className="w-full h-full object-cover" />
                ) : (
                  <span className={`text-xl font-black ${accentText}`}>
                    {selectedStaff.name.slice(0, 2)}
                  </span>
                )}
              </div>
              <h3 className="text-base font-black text-white">{selectedStaff.name}</h3>
              <p className="text-xs text-slate-400">
                أدخل رمز الـ PIN السري ({selectedStaff.pinLength || 6} أرقام)
              </p>
            </div>

            {/* PIN Dots */}
            <div className="flex items-center justify-center gap-2.5 py-2" dir="ltr">
              {Array.from({ length: Math.max(4, Math.min(8, selectedStaff.pinLength || 6)) }).map((_, i) => {
                const filled = i < enteredPin.length;
                return (
                  <div
                    key={i}
                    className={`w-4 h-4 rounded-full border-2 transition-all ${
                      filled
                        ? isWomenBranch
                          ? "bg-rose-400 border-rose-300 scale-110"
                          : "bg-amber-400 border-amber-300 scale-110"
                        : "bg-black/50 border-white/25"
                    }`}
                  />
                );
              })}
            </div>

            {pinError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold text-center">
                {pinError}
              </div>
            )}

            {/* Touch Numeric Keypad (Buttons only -> No browser password save/autofill!) */}
            <div className="grid grid-cols-3 gap-2.5" dir="ltr">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={pinSubmitting}
                  onClick={() => handleKeypadDigit(d)}
                  className="py-3.5 rounded-2xl bg-white/5 hover:bg-white/15 active:scale-95 border border-white/10 text-xl font-mono font-black text-white transition cursor-pointer disabled:opacity-50"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={pinSubmitting}
                onClick={handleKeypadClear}
                className="py-3.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 border border-rose-500/25 text-xs font-black text-rose-300 transition cursor-pointer"
              >
                مسح
              </button>
              <button
                type="button"
                disabled={pinSubmitting}
                onClick={() => handleKeypadDigit("0")}
                className="py-3.5 rounded-2xl bg-white/5 hover:bg-white/15 active:scale-95 border border-white/10 text-xl font-mono font-black text-white transition cursor-pointer disabled:opacity-50"
              >
                0
              </button>
              <button
                type="button"
                disabled={pinSubmitting}
                onClick={handleKeypadBackspace}
                className="py-3.5 rounded-2xl bg-white/5 hover:bg-white/15 active:scale-95 border border-white/10 text-slate-200 flex items-center justify-center transition cursor-pointer"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              disabled={pinSubmitting || enteredPin.length < 4}
              onClick={() => submitPinUnlock(selectedStaff, enteredPin)}
              className={`w-full py-3.5 rounded-2xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 ${accentBtn}`}
            >
              <Unlock className="w-4 h-4" />
              <span>{pinSubmitting ? "جاري التحقق..." : "فتح حساب المختص 🔓"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Manager Unbind Branch Modal */}
      {showUnbindModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !unbindLoading && setShowUnbindModal(false)}
        >
          <div
            className="w-full max-w-sm bg-[#12121a] border border-rose-500/35 rounded-3xl p-6 shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowUnbindModal(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-base font-black text-white">إلغاء ربط التابلت بالفرع 🔒</h3>
            <p className="text-xs text-slate-400">
              أدخل بيانات المدير أو المالك لتغيير الفرع المربوط بهذا التابلت:
            </p>
            {unbindError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-bold">
                {unbindError}
              </div>
            )}
            <form onSubmit={handleUnbindTablet} className="space-y-3" autoComplete="off">
              <input
                type="text"
                name="unbind_usr_x"
                autoComplete="off"
                readOnly
                onFocus={(e) => e.target.removeAttribute("readonly")}
                required
                value={unbindUsername}
                onChange={(e) => setUnbindUsername(e.target.value)}
                placeholder="اسم مستخدم المدير"
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-xs text-white font-mono"
              />
              <input
                type="text"
                name="unbind_pwd_x"
                autoComplete="off"
                readOnly
                onFocus={(e) => e.target.removeAttribute("readonly")}
                required
                value={unbindPassword}
                onChange={(e) => setUnbindPassword(e.target.value)}
                placeholder="كلمة المرور"
                style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-xs text-white font-mono"
              />
              <input
                type="text"
                inputMode="numeric"
                name="unbind_pin_x"
                autoComplete="off"
                readOnly
                onFocus={(e) => e.target.removeAttribute("readonly")}
                maxLength={6}
                value={unbindPin}
                onChange={(e) => setUnbindPin(e.target.value)}
                placeholder="رمز الـ PIN"
                style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-xs text-amber-300 font-mono text-center tracking-widest"
              />
              <button
                type="submit"
                disabled={unbindLoading}
                className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer disabled:opacity-50"
              >
                {unbindLoading ? "جاري التحقق..." : "تأكيد إلغاء الربط"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
