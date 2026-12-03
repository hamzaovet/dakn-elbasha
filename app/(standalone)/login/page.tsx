"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PwaInstallButton from "@/components/PwaInstallButton";
import {
  Lock,
  User,
  KeyRound,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Scissors,
  CheckCircle2,
} from "lucide-react";

export default function StaffLoginPage() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Strictly prevent any browser or cache autofill on mount and after async autofill
    setUsername("");
    setPassword("");
    setPin("");
    const t1 = setTimeout(() => {
      setUsername("");
      setPassword("");
      setPin("");
    }, 150);
    const t2 = setTimeout(() => {
      setUsername("");
      setPassword("");
      setPin("");
    }, 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("برجاء إدخال اسم المستخدم وكلمة المرور");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          password: password.trim(),
          pin: pin.trim(),
        }),
      });

      const data = await res.json();
      if (data.success && data.user) {
        localStorage.setItem("basha_staff_user", JSON.stringify(data.user));
        localStorage.setItem("saddam_staff_user", JSON.stringify(data.user));

        // Route based on role
        if (
          data.user.role === "owner" ||
          data.user.role === "general_manager" ||
          data.user.role === "operations_manager" ||
          data.user.role === "manager"
        ) {
          router.push("/admin");
        } else if (data.user.role === "cashier") {
          router.push("/pos");
        } else if (
          data.user.role === "sales" ||
          data.user.role === "booking_dispatcher" ||
          data.user.role === "coordinator" ||
          data.user.role === "receptionist"
        ) {
          router.push("/coordinator");
        } else if (data.user.role === "specialist" || data.user.role === "buffet") {
          router.push("/chair");
        } else {
          router.push("/admin");
        }
      } else {
        setError(data.error || "بيانات الدخول غير صحيحة");
      }
    } catch {
      setError("تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#07070b] text-slate-100 flex flex-col items-center justify-center p-4 font-sans selection:bg-amber-500 selection:text-black relative"
      dir="rtl"
    >
      {/* Background Ambient Glows */}
      <div className="absolute w-96 h-96 bg-amber-500/10 blur-[120px] rounded-full pointer-events-none -top-10 -right-10" />
      <div className="absolute w-96 h-96 bg-rose-500/10 blur-[120px] rounded-full pointer-events-none -bottom-10 -left-10" />

      <div className="relative w-full max-w-md bg-[#12121a]/95 border-2 border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Triple Logos and Brand Header */}
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center gap-3">
            <div className="w-20 h-16 sm:w-22 sm:h-18 rounded-2xl overflow-hidden border-2 border-amber-400/80 bg-[#181715] shadow-xl shadow-amber-500/25 p-1 hover:scale-105 transition" title="صالون دقن الباشا (رجالي VIP)">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/dakn-login-logo.jpg" alt="دقن الباشا" className="w-full h-full object-contain rounded-xl" />
            </div>
            <div className="w-20 h-16 sm:w-22 sm:h-18 rounded-2xl overflow-hidden border-2 border-rose-400/80 bg-[#181715] shadow-xl shadow-rose-500/25 p-1 hover:scale-105 transition" title="حمام الباشا (حريمي وسبا)">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hammam-login-logo.jpg" alt="حمام الباشا" className="w-full h-full object-contain rounded-xl" />
            </div>
            <div className="w-20 h-16 sm:w-22 sm:h-18 rounded-2xl overflow-hidden border-2 border-teal-400/80 bg-[#181715] shadow-xl shadow-teal-500/25 p-0.5 hover:scale-105 transition" title="عيادة كير إن كيف (Care in Cave)">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/careincave-login-logo.jpg" alt="كير إن كيف Care in Cave" className="w-full h-full object-cover rounded-xl" />
            </div>
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              بوابة طاقم العمل والإدارة VIP
            </h1>
            <p className="text-xs text-amber-300 font-bold mt-1">
              دقن الباشا • حمام الباشا • كير إن كيف (Care in Cave)
            </p>
            <p className="text-[10px] text-slate-400 font-mono font-bold tracking-wider">
              DAKN EL BASHA • HAMMAM EL BASHA • CARE IN CAVE
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form with Anti-Autofill */}
        <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span>اسم المستخدم (كلمة واحدة):</span>
            </label>
            <input
              type="text"
              name="basha_staff_usr_x"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              readOnly
              onFocus={(e) => e.target.removeAttribute("readonly")}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="اسم المستخدم الخاص بك"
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
              name="basha_staff_pwd_x"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              readOnly
              onFocus={(e) => e.target.removeAttribute("readonly")}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="•••••••••"
              style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
              className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>رمز الـ PIN السري:</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              name="basha_staff_pin_x"
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              readOnly
              onFocus={(e) => e.target.removeAttribute("readonly")}
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••••"
              style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
              className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-center text-xs text-amber-400 font-mono font-black focus:outline-none focus:border-amber-400 tracking-widest"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{loading ? "جارٍ التحقق..." : "تسجيل الدخول للمنظومة 🔒"}</span>
          </button>
        </form>

        {/* Quick Tablet / iPhone / Windows App Install */}
        <div className="pt-2 flex justify-center">
          <PwaInstallButton variant="compact" />
        </div>

        {/* Back to Homepage */}
        <div className="text-center pt-1">
          <Link
            href="/"
            className="text-xs text-slate-400 hover:text-amber-400 transition inline-flex items-center gap-1 font-bold"
          >
            <span>العودة لصفحة الحجز الرئيسية</span>
            <ArrowRight className="w-3.5 h-3.5 rotate-180" />
          </Link>
        </div>

        {/* Footer Orca Tech Signature */}
        <div className="pt-3 border-t border-white/10 text-center text-[10px] text-amber-400/80 font-bold">
          تطوير شركة أوركا للحلول البرمجية (Orca Tech) 🐬 • 01018671000
        </div>
      </div>
    </div>
  );
}
