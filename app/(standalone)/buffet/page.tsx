"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Coffee,
  GlassWater,
  Users,
  Receipt,
  Plus,
  RefreshCw,
  LogOut,
  CheckCircle2,
  Package,
  Sparkles,
  UserCheck,
  Wallet,
  Clock,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { clearStaffSession, isBigFourRole, readStaffSession } from "@/lib/staff-session";
import PwaInstallButton from "@/components/PwaInstallButton";

const CATEGORY_META: Record<string, { label: string; badge: string }> = {
  HOT_DRINK: { label: "مشروبات ساخنة ☕", badge: "bg-amber-500/20 text-amber-300 border-amber-500/40" },
  COLD_CANS: { label: "كانز وبارد 🥤", badge: "bg-sky-500/20 text-sky-300 border-sky-500/40" },
  WATER: { label: "مياه معدنية 💧", badge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40" },
  HAMMAM_SUPPLY: { label: "أغراض الحمام (بشكير/ليفة) 🧺", badge: "bg-rose-500/20 text-rose-300 border-rose-500/40" },
  OTHER: { label: "أصناف أخرى ✨", badge: "bg-purple-500/20 text-purple-300 border-purple-500/40" },
};

export default function BuffetWorkspacePage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [items, setItems] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [staffUsers, setStaffUsers] = useState<any[]>([]);
  const [activeTickets, setActiveTickets] = useState<any[]>([]);
  const [branchSpecialists, setBranchSpecialists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; text: string } | null>(
    null
  );
  const notify = (type: "success" | "error" | "info", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  // Order Builder State
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [customItemName, setCustomItemName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [usageType, setUsageType] = useState<"GUEST_HOSPITALITY" | "STAFF_DRINK" | "CLIENT_CHARGED">(
    "GUEST_HOSPITALITY"
  );
  const [isCompanionOrder, setIsCompanionOrder] = useState(false);
  const [selectedSpecialistId, setSelectedSpecialistId] = useState("");
  const [selectedChairNumber, setSelectedChairNumber] = useState("");
  const [recipientUserId, setRecipientUserId] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [ticketSearch, setTicketSearch] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [notes, setNotes] = useState("");

  // Owner Purchase Modal (Restocking buffet supplies charged ONLY to gm-basha Owner Account)
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    category: "HOT_DRINK",
    amount: "",
    description: "",
    receiptNote: "",
  });

  // Attendance
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [punching, setPunching] = useState(false);

  const canSwitchBranch = isBigFourRole(currentUser?.role);

  useEffect(() => {
    const u = readStaffSession();
    if (!u) {
      router.replace("/login");
      return;
    }
    setCurrentUser(u);
    if (u.branchId) {
      setSelectedBranchId(u.branchId);
    }
  }, [router]);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches[0] || null,
    [branches, selectedBranchId]
  );

  const isHammam = Boolean(
    activeBranch && (activeBranch.code === "BR-HAMMAM-WOMEN" || activeBranch.name?.includes("حمام"))
  );

  // Adjust default usageType whenever branch flips between Dakn & Hammam
  useEffect(() => {
    if (!activeBranch) return;
    if (isHammam) {
      setUsageType((prev) => (prev === "GUEST_HOSPITALITY" ? "CLIENT_CHARGED" : prev));
      setIsCompanionOrder(false);
    } else {
      setUsageType((prev) => (prev === "CLIENT_CHARGED" && !isCompanionOrder ? "GUEST_HOSPITALITY" : prev));
    }
  }, [activeBranch, isHammam]);

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const targetBranch = selectedBranchId || currentUser?.branchId || "";
      const today = new Date().toISOString().split("T")[0];
      const url = targetBranch
        ? `/api/buffet?branchId=${encodeURIComponent(targetBranch)}&dateFrom=${today}&dateTo=${today}`
        : `/api/buffet?dateFrom=${today}&dateTo=${today}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setBranches(data.branches || []);
        setItems(data.items || []);
        setOrders(data.orders || []);
        setStaffUsers(data.staffUsers || []);
        setActiveTickets(data.activeTickets || []);
        setBranchSpecialists(data.branchSpecialists || []);
        if (!selectedBranchId && data.branches?.length > 0) {
          const fallback =
            (currentUser?.branchId &&
              data.branches.find((b: any) => b.id === currentUser.branchId)?.id) ||
            data.branches[0].id;
          setSelectedBranchId(fallback);
        }
      }
    } catch {
      if (!silent) notify("error", "تعذر تحميل بيانات البوفيه");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    loadData();
    const timer = setInterval(() => loadData(true), 12000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, selectedBranchId]);

  useEffect(() => {
    if (!currentUser?.id) return;
    fetch(`/api/attendance?userId=${currentUser.id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.records?.length > 0) {
          const latest = d.records[0];
          const today = new Date().toISOString().split("T")[0];
          setIsCheckedIn(latest.date === today && !latest.checkOutTime);
        }
      })
      .catch(() => {});
  }, [currentUser?.id]);

  const handlePunchAttendance = async () => {
    if (!currentUser?.id) return;
    setPunching(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          branchId: selectedBranchId || currentUser.branchId,
          action: isCheckedIn ? "CHECK_OUT" : "CHECK_IN",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setIsCheckedIn(!isCheckedIn);
        notify("success", isCheckedIn ? "تم تسجيل الانصراف بنجاح 🚪" : "تم تسجيل حضور البوفيه 🟢");
      } else {
        notify("error", data.error || "تعذر تسجيل البصمة");
      }
    } catch {
      notify("error", "تعذر الاتصال بالخادم");
    } finally {
      setPunching(false);
    }
  };

  const visibleItems = useMemo(() => {
    return items.filter((it) => {
      const scopeOk =
        it.branchScope === "ALL" ||
        (isHammam && it.branchScope === "HAMMAM") ||
        (!isHammam && it.branchScope === "DAKN");
      const catOk = selectedCategory === "ALL" || it.category === selectedCategory;
      return scopeOk && catOk;
    });
  }, [items, isHammam, selectedCategory]);

  const filteredTickets = useMemo(() => {
    if (!ticketSearch.trim()) return activeTickets;
    const q = ticketSearch.trim().toLowerCase();
    return activeTickets.filter(
      (t) =>
        t.ticketNumber?.toLowerCase().includes(q) ||
        t.customerName?.toLowerCase().includes(q) ||
        t.customerPhone?.includes(q)
    );
  }, [activeTickets, ticketSearch]);

  const handleRecordOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranchId) return;
    if (!selectedItem && !customItemName.trim()) {
      notify("error", "اختاري صنفاً من القائمة أو اكتبي اسم الطلب");
      return;
    }
    if (usageType === "STAFF_DRINK" && !recipientUserId && !recipientName.trim()) {
      notify("error", "يرجى تحديد اسم الموظف أو المختص");
      return;
    }
    if (isCompanionOrder && !ticketId && !selectedSpecialistId && !selectedChairNumber.trim()) {
      notify("error", "يرجى تحديد رقم الكرسي أو المختص أو الشيك لتحميل طلب المرافق عليه");
      return;
    }

    const pickedSpec = branchSpecialists.find((s) => s.id === selectedSpecialistId);

    setSubmitting(true);
    try {
      const res = await fetch("/api/buffet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_ORDER",
          branchId: selectedBranchId,
          itemId: selectedItem?.id || null,
          customItemName: !selectedItem ? customItemName.trim() : undefined,
          quantity,
          usageType: isCompanionOrder ? "CLIENT_CHARGED" : usageType,
          isCompanionOrder,
          specialistId: selectedSpecialistId || null,
          specialistName: pickedSpec?.name || undefined,
          chairNumber:
            selectedChairNumber.trim() !== ""
              ? Number(selectedChairNumber)
              : pickedSpec?.chairNumber || null,
          recipientUserId: usageType === "STAFF_DRINK" ? recipientUserId || null : null,
          recipientName: recipientName.trim() || undefined,
          ticketId: (usageType === "CLIENT_CHARGED" || isCompanionOrder) && ticketId ? ticketId : null,
          customUnitPrice:
            (usageType === "CLIENT_CHARGED" || isCompanionOrder) && customPrice !== ""
              ? Number(customPrice)
              : undefined,
          recordedByUserId: currentUser?.id,
          recordedByName: currentUser?.name,
          notes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.ticketActionMode === "APPENDED_TO_OPEN_TICKET") {
          notify(
            "success",
            `✅ تم إضافة (${data.order.itemName}) على شيك #${data.linkedTicketNumber} بنجاح`
          );
        } else if (data.ticketActionMode === "CREATED_SUPPLEMENTARY_TICKET") {
          notify(
            "success",
            `🧾 تم إصدار فاتورة بوفيه/حمام #${data.linkedTicketNumber} وإرسالها للكاشير للتحصيل!`
          );
        } else {
          notify("success", `☕ تم تسجيل (${data.order.itemName} × ${quantity}) بنجاح`);
        }

        setSelectedItem(null);
        setCustomItemName("");
        setQuantity(1);
        setRecipientUserId("");
        setRecipientName("");
        setTicketId("");
        setSelectedSpecialistId("");
        setSelectedChairNumber("");
        setCustomPrice("");
        setNotes("");
        await loadData(true);
      } else {
        notify("error", data.error || "فشل تسجيل الطلب");
      }
    } catch {
      notify("error", "تعذر الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordOwnerPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseForm.amount || Number(purchaseForm.amount) <= 0 || !purchaseForm.description.trim()) {
      notify("error", "يرجى إدخال المبلغ والبيان");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/buffet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADD_OWNER_ENTRY",
          actorUserId: currentUser?.id,
          recordedByName: currentUser?.name,
          branchId: selectedBranchId,
          entryType: "BUFFET_PURCHASE",
          category: purchaseForm.category,
          direction: "DEBIT",
          amount: Number(purchaseForm.amount),
          description: purchaseForm.description.trim(),
          receiptNote: purchaseForm.receiptNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(
          "success",
          `👑 تم خصم ${purchaseForm.amount} ج.م على حساب جاري المالك (كابتن الباشا) لفرع ${activeBranch?.name} — دون المساس بدرج الكاشير`
        );
        setShowPurchaseModal(false);
        setPurchaseForm({ category: "HOT_DRINK", amount: "", description: "", receiptNote: "" });
      } else {
        notify("error", data.error || "فشل التسجيل");
      }
    } catch {
      notify("error", "تعذر الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  };

  const todayStats = useMemo(() => {
    const guest = orders.filter((o) => o.usageType === "GUEST_HOSPITALITY");
    const staff = orders.filter((o) => o.usageType === "STAFF_DRINK");
    const charged = orders.filter((o) => o.usageType === "CLIENT_CHARGED");
    return {
      guestQty: guest.reduce((s, o) => s + Number(o.quantity || 0), 0),
      staffQty: staff.reduce((s, o) => s + Number(o.quantity || 0), 0),
      chargedQty: charged.reduce((s, o) => s + Number(o.quantity || 0), 0),
      chargedTotal: charged.reduce((s, o) => s + Number(o.totalPrice || 0), 0),
    };
  }, [orders]);

  return (
    <div
      className={`min-h-screen text-slate-100 flex flex-col font-sans ${
        isHammam ? "bg-[#0c040a]" : "bg-[#07070b]"
      }`}
      dir="rtl"
    >
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl border shadow-2xl text-xs font-black flex items-center gap-2 ${
            toast.type === "success"
              ? "bg-emerald-950/95 border-emerald-500/50 text-emerald-200"
              : toast.type === "error"
              ? "bg-rose-950/95 border-rose-500/50 text-rose-200"
              : "bg-amber-950/95 border-amber-500/50 text-amber-200"
          }`}
        >
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/75 backdrop-blur-xl px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${
                isHammam
                  ? "bg-rose-500/20 border-rose-500/40 text-rose-300"
                  : "bg-amber-500/20 border-amber-500/40 text-amber-300"
              }`}
            >
              <Coffee className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <span>بوفيه وضيافة {activeBranch?.name || "مجموعة الباشا VIP"}</span>
              </h1>
              <p className="text-[11px] text-slate-400">
                المسؤول:{" "}
                <span className="text-amber-300 font-bold">{currentUser?.name || "..."}</span> •{" "}
                {isHammam
                  ? "طلبات العميلات وأغراض الحمام تُضاف على الشيك 💳 | مشروبات الطاقم تُحصر مجاناً"
                  : "ضيافة العملاء مجانية مع حصرها منفصلة عن مشروبات الطاقم ☕"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSwitchBranch && branches.length > 0 && (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-[#14141e] border border-amber-500/35 rounded-xl px-3 py-1.5 text-xs font-bold text-amber-200 outline-none"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowPurchaseModal(true)}
              className="py-1.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>تموين بوفيه (جاري المالك) 👑</span>
            </button>

            <button
              type="button"
              onClick={handlePunchAttendance}
              disabled={punching}
              className={`py-1.5 px-3 rounded-xl text-xs font-black border flex items-center gap-1.5 cursor-pointer ${
                isCheckedIn
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{isCheckedIn ? "حاضر 🟢 (انصراف)" : "بصمة حضور ⏰"}</span>
            </button>

            <PwaInstallButton />

            {canSwitchBranch && (
              <button
                type="button"
                onClick={() => router.push("/admin")}
                className="py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer"
              >
                لوحة الإدارة
              </button>
            )}

            <button
              type="button"
              onClick={() => loadData()}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
              title="تحديث"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                clearStaffSession();
                router.push("/login");
              }}
              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 cursor-pointer"
              title="خروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Top Live Today Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {!isHammam ? (
            <div className="p-4 rounded-2xl bg-[#13131d] border border-emerald-500/30">
              <div className="text-[11px] text-emerald-300 font-bold">ضيافة العملاء اليوم (دقن الباشا)</div>
              <div className="text-2xl font-black text-white mt-1">{todayStats.guestQty} طلب</div>
              <div className="text-[10px] text-slate-400 mt-0.5">بدون مقابل على العميل</div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#190a14] border border-rose-500/35">
              <div className="text-[11px] text-rose-300 font-bold">طلبات عميلات حمام الباشا اليوم</div>
              <div className="text-2xl font-black text-white mt-1">{todayStats.chargedQty} طلب</div>
              <div className="text-[11px] text-amber-300 font-black mt-0.5">
                إجمالي مضاف على الشيكات: {todayStats.chargedTotal.toLocaleString()} ج.م
              </div>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-[#13131d] border border-sky-500/30">
            <div className="text-[11px] text-sky-300 font-bold">مشروبات الطاقم اليوم (مفصولة)</div>
            <div className="text-2xl font-black text-white mt-1">{todayStats.staffQty} مشروب</div>
            <div className="text-[10px] text-slate-400 mt-0.5">بدون مقابل • محسوبة بالتكلفة</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13131d] border border-amber-500/30">
            <div className="text-[11px] text-amber-300 font-bold">شيكات مفتوحة / حديثة بالفرع</div>
            <div className="text-2xl font-black text-white mt-1">{activeTickets.length}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">جاهزة لإضافة البوفيه أو البشكير</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#13131d] border border-white/10">
            <div className="text-[11px] text-slate-300 font-bold">حساب الخامات والمشروبات</div>
            <div className="text-sm font-black text-amber-300 mt-1.5">جاري المالك (كابتن الباشا) 👑</div>
            <div className="text-[10px] text-emerald-400 mt-0.5">محمي • لا يمس درج الكاشير</div>
          </div>
        </div>

        {/* Main Workspace Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* RIGHT: Menu Picker */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 sm:p-5 rounded-3xl bg-[#12121b] border border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>قائمة المشروبات {isHammam ? "وأغراض الحمام المغربي" : "والضيافة"}</span>
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "ALL", label: "الكل" },
                    { id: "HOT_DRINK", label: "ساخن ☕" },
                    { id: "COLD_CANS", label: "كانز 🥤" },
                    { id: "WATER", label: "مياه 💧" },
                    ...(isHammam ? [{ id: "HAMMAM_SUPPLY", label: "بشكير وأغراض الحمام 🧺" }] : []),
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        selectedCategory === cat.id
                          ? "bg-amber-500 text-slate-950 border-amber-400"
                          : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {visibleItems.map((it) => {
                  const isSel = selectedItem?.id === it.id;
                  const meta = CATEGORY_META[it.category] || CATEGORY_META.OTHER;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        setSelectedItem(it);
                        setCustomItemName("");
                        if (isHammam) {
                          setCustomPrice(String(it.hammamPrice || 0));
                        } else if (isCompanionOrder) {
                          setCustomPrice(String((it.daknPrice > 0 ? it.daknPrice : it.hammamPrice) || 20));
                        } else {
                          setCustomPrice("0");
                        }
                      }}
                      className={`p-3 rounded-2xl border text-right transition cursor-pointer flex flex-col justify-between gap-2 ${
                        isSel
                          ? "bg-amber-500/20 border-amber-400 ring-2 ring-amber-400/40"
                          : "bg-black/40 border-white/10 hover:border-amber-500/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-black text-white leading-snug">{it.nameAr}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/5">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${meta.badge}`}>
                          {it.category === "HAMMAM_SUPPLY" ? "حمام" : it.category === "WATER" ? "مياه" : it.category === "COLD_CANS" ? "كانز" : "ساخن"}
                        </span>
                        {isHammam ? (
                          <span className="text-xs font-black text-rose-300 font-mono">
                            {usageType === "STAFF_DRINK" ? "طاقم (0 ج)" : `${it.hammamPrice} ج.م`}
                          </span>
                        ) : isCompanionOrder ? (
                          <span className="text-xs font-black text-amber-300 font-mono">
                            مرافق: {(it.daknPrice > 0 ? it.daknPrice : it.hammamPrice) || 20} ج.م
                          </span>
                        ) : (
                          <span className="text-[11px] font-black text-emerald-300">
                            ضيافة / طاقم (0 ج)
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom quick item input */}
              <div className="pt-2 border-t border-white/10">
                <label className="text-[11px] text-slate-400 block mb-1">
                  أو اكتب صنفاً خاصاً غير مدرج بالقائمة:
                </label>
                <input
                  type="text"
                  value={customItemName}
                  onChange={(e) => {
                    setCustomItemName(e.target.value);
                    if (e.target.value.trim()) setSelectedItem(null);
                  }}
                  placeholder="مثال: عصير مانجو فريش / شاي براد..."
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* LEFT: Order Finalize Form */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleRecordOrder}
              className="p-5 rounded-3xl bg-[#12121b] border border-amber-500/30 space-y-4 sticky top-24"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-black text-amber-300">تسجيل خروج طلب من البوفيه</h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/5 text-slate-300">
                  {activeBranch?.name || ""}
                </span>
              </div>

              {/* Usage Type Split */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300 block">نوع الطلب / التوجيه *</label>
                <div className={`grid gap-2 ${!isHammam ? "grid-cols-3" : "grid-cols-2"}`}>
                  {!isHammam ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setUsageType("GUEST_HOSPITALITY");
                          setIsCompanionOrder(false);
                          setCustomPrice("0");
                        }}
                        className={`p-2.5 rounded-2xl border text-[11px] font-black transition cursor-pointer ${
                          usageType === "GUEST_HOSPITALITY" && !isCompanionOrder
                            ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                            : "bg-black/40 border-white/10 text-slate-400"
                        }`}
                      >
                        ✨ ضيافة عميل (مجاني)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setUsageType("CLIENT_CHARGED");
                          setIsCompanionOrder(true);
                          if (selectedItem) {
                            setCustomPrice(
                              String((selectedItem.daknPrice > 0 ? selectedItem.daknPrice : selectedItem.hammamPrice) || 20)
                            );
                          } else if (!customPrice || customPrice === "0") {
                            setCustomPrice("20");
                          }
                        }}
                        className={`p-2.5 rounded-2xl border text-[11px] font-black transition cursor-pointer ${
                          isCompanionOrder
                            ? "bg-amber-500/20 border-amber-400 text-amber-200"
                            : "bg-black/40 border-white/10 text-slate-400"
                        }`}
                      >
                        🤝 مرافق عميل (مدفوع)
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setUsageType("CLIENT_CHARGED");
                        setIsCompanionOrder(false);
                      }}
                      className={`p-3 rounded-2xl border text-xs font-black transition cursor-pointer ${
                        usageType === "CLIENT_CHARGED"
                          ? "bg-rose-500/20 border-rose-400 text-rose-200"
                          : "bg-black/40 border-white/10 text-slate-400"
                      }`}
                    >
                      💳 لعميلة / مرافق (على الشيك)
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setUsageType("STAFF_DRINK");
                      setIsCompanionOrder(false);
                    }}
                    className={`p-2.5 rounded-2xl border text-[11px] font-black transition cursor-pointer ${
                      usageType === "STAFF_DRINK"
                        ? "bg-sky-500/20 border-sky-400 text-sky-200"
                        : "bg-black/40 border-white/10 text-slate-400"
                    }`}
                  >
                    👷 مشروب طاقم (مجاني)
                  </button>
                </div>
              </div>

              {/* Selected item preview + qty */}
              <div className="p-3 rounded-2xl bg-black/50 border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] text-slate-400">الصنف المختار</div>
                  <div className="text-sm font-black text-white">
                    {selectedItem?.nameAr || customItemName.trim() || "لم يتم الاختيار بعد"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 rounded-xl bg-white/10 text-white font-black cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-mono font-black text-amber-300">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="w-8 h-8 rounded-xl bg-white/10 text-white font-black cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Staff Dropdown when STAFF_DRINK */}
              {usageType === "STAFF_DRINK" && (
                <div className="space-y-2 p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30">
                  <label className="text-[11px] font-bold text-sky-300 block">
                    اسم المختص / الموظف المستلم *
                  </label>
                  <select
                    value={recipientUserId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setRecipientUserId(id);
                      const found = staffUsers.find((u) => u.id === id);
                      if (found) setRecipientName(found.name);
                    }}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="">— اختر من طاقم الفرع —</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="أو اكتب الاسم يدوياً..."
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              )}

              {/* Guest Hospitality -> Chair & Specialist Tracking */}
              {usageType === "GUEST_HOSPITALITY" && !isCompanionOrder && (
                <div className="space-y-2.5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                  <label className="text-[11px] font-bold text-emerald-300 block">
                    تحديد الكرسي / المختص (للرقابة والإحصاء)
                  </label>
                  <select
                    value={selectedSpecialistId}
                    onChange={(e) => {
                      const sid = e.target.value;
                      setSelectedSpecialistId(sid);
                      const sp = branchSpecialists.find((x) => x.id === sid);
                      if (sp) {
                        setSelectedChairNumber(String(sp.chairNumber || ""));
                        if (sp.tickets?.[0]?.customerName && !recipientName.trim()) {
                          setRecipientName(sp.tickets[0].customerName);
                        }
                      }
                    }}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="">— اختر الكرسي / المختص —</option>
                    {branchSpecialists.map((s) => (
                      <option key={s.id} value={s.id}>
                        كرسي #{s.chairNumber} — {s.name}
                        {s.tickets?.[0] ? ` (العميل: ${s.tickets[0].customerName})` : ""}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-emerald-200 block mb-1">رقم الكرسي</label>
                      <input
                        type="number"
                        min="1"
                        value={selectedChairNumber}
                        onChange={(e) => setSelectedChairNumber(e.target.value)}
                        placeholder="مثال: 2"
                        className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-mono text-white outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-emerald-200 block mb-1">اسم العميل (اختياري)</label>
                      <input
                        type="text"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="أ. محمد"
                        className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Client Charged (Hammam OR Companion / Friend on Chair's Check) */}
              {(usageType === "CLIENT_CHARGED" || isCompanionOrder) && (
                <div className="space-y-3 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30">
                  {isHammam && (
                    <label className="flex items-center gap-2 text-[11px] font-bold text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isCompanionOrder}
                        onChange={(e) => setIsCompanionOrder(e.target.checked)}
                      />
                      <span>🤝 طلب مرافق / صديق منتظر للعميلة</span>
                    </label>
                  )}

                  <div>
                    <label className="text-[11px] font-bold text-amber-300 block mb-1">
                      💺 اختر الكرسي / المختص (لتحميل الحساب على شيك العميل تلقائياً)
                    </label>
                    <select
                      value={selectedSpecialistId}
                      onChange={(e) => {
                        const sid = e.target.value;
                        setSelectedSpecialistId(sid);
                        const sp = branchSpecialists.find((x) => x.id === sid);
                        if (sp) {
                          setSelectedChairNumber(String(sp.chairNumber || ""));
                          const liveTicket = sp.tickets?.[0];
                          if (liveTicket) {
                            setTicketId(liveTicket.id);
                            setRecipientName(
                              isCompanionOrder
                                ? `مرافق ${liveTicket.customerName}`
                                : liveTicket.customerName || ""
                            );
                          }
                        }
                      }}
                      className="w-full bg-black/60 border border-amber-500/35 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="">— اختر الكرسي / المختص أو الشيك بالأسفل —</option>
                      {branchSpecialists.map((s) => (
                        <option key={s.id} value={s.id}>
                          كرسي #{s.chairNumber} — {s.name}
                          {s.tickets?.[0]
                            ? ` (شيك #${s.tickets[0].ticketNumber} • ${s.tickets[0].customerName})`
                            : " (بدون شيك مفتوح)"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-rose-200 block mb-1">
                      أو اختر رقم الشيك يدوياً (أو إصدار فاتورة كاشير جديدة)
                    </label>
                    <div className="relative mb-1.5">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                      <input
                        type="text"
                        value={ticketSearch}
                        onChange={(e) => setTicketSearch(e.target.value)}
                        placeholder="بحث برقم الشيك أو اسم العميلة..."
                        className="w-full bg-black/60 border border-white/15 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                    <select
                      value={ticketId}
                      onChange={(e) => {
                        const tid = e.target.value;
                        setTicketId(tid);
                        const tk = activeTickets.find((x) => x.id === tid);
                        if (tk) setRecipientName(tk.customerName || "");
                      }}
                      className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    >
                      <option value="">
                        🧾 إصدار فاتورة بوفيه جديدة للكاشير (BUF-XXXX)
                      </option>
                      {filteredTickets.map((t) => (
                        <option key={t.id} value={t.id}>
                          #{t.ticketNumber} — {t.customerName} (
                          {t.status === "COMPLETED"
                            ? "مدفوع مسبقاً - ستُصدر فاتورة إضافية"
                            : "مفتوح - يُضاف لنفس الشيك"}
                          )
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-rose-200 block mb-1">اسم العميلة</label>
                      <input
                        type="text"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="مثال: مدام سارة"
                        className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-rose-200 block mb-1">سعر الوحدة (ج.م)</label>
                      <input
                        type="number"
                        min="0"
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value)}
                        placeholder="0"
                        className="w-full bg-black/60 border border-rose-500/40 rounded-xl px-3 py-2 text-xs font-mono font-black text-amber-300 outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs font-black pt-1 border-t border-white/10">
                    <span className="text-slate-300">الإجمالي المضاف على الشيك:</span>
                    <span className="text-amber-300 font-mono text-base">
                      {(Number(customPrice || selectedItem?.hammamPrice || 0) * quantity).toLocaleString()} ج.م
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظة سريعة..."
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? "جاري التسجيل..." : "✅ تأكيد وتسجيل الطلب"}
              </button>
            </form>
          </div>
        </div>

        {/* Today's Buffet Orders Log */}
        <div className="p-5 rounded-3xl bg-[#12121b] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white">سجل حركة البوفيه اليوم ({orders.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="p-2.5">الوقت</th>
                  <th className="p-2.5">الصنف</th>
                  <th className="p-2.5">الكمية</th>
                  <th className="p-2.5">التوجيه</th>
                  <th className="p-2.5">الكرسي / المختص</th>
                  <th className="p-2.5">المستلم / العميل</th>
                  <th className="p-2.5">الشيك</th>
                  <th className="p-2.5">السعر للعميل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      لا توجد طلبات بوفيه مسجلة اليوم بعد
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-white/5">
                      <td className="p-2.5 font-mono text-slate-400">
                        {new Date(ord.createdAt).toLocaleTimeString("ar-EG", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="p-2.5 font-black text-white">{ord.itemName}</td>
                      <td className="p-2.5 font-mono font-bold text-amber-300">×{ord.quantity}</td>
                      <td className="p-2.5">
                        {ord.isCompanionOrder ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/35 text-[10px] font-black">
                            🤝 مرافق (على الشيك)
                          </span>
                        ) : ord.usageType === "CLIENT_CHARGED" ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-black">
                            عميلة (على الشيك)
                          </span>
                        ) : ord.usageType === "STAFF_DRINK" ? (
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[10px] font-black">
                            مشروب طاقم (مجاني)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black">
                            ضيافة عميل (مجاني)
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-slate-300 text-[11px]">
                        {ord.chairNumber ? `كرسي #${ord.chairNumber}` : ""}{" "}
                        {ord.specialistName ? `• ${ord.specialistName}` : !ord.chairNumber ? "—" : ""}
                      </td>
                      <td className="p-2.5 text-slate-200">{ord.recipientName || "—"}</td>
                      <td className="p-2.5 font-mono text-amber-300">
                        {ord.ticketNumber ? `#${ord.ticketNumber}` : "—"}
                      </td>
                      <td className="p-2.5 font-mono font-black text-emerald-300">
                        {ord.totalPrice > 0 ? `${ord.totalPrice} ج.م` : "0 ج.م (مجاني)"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Owner Purchase Modal (Does NOT touch Cashier Drawer) */}
      {showPurchaseModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#13131d] border border-amber-500/40 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-black text-amber-300">
                  تموين خامات بوفيه (جاري المالك 👑)
                </h3>
                <p className="text-[11px] text-slate-400">
                  يُقيّد على حساب كابتن الباشا لفرع ({activeBranch?.name}) ولا يمس فلوس الكاشير
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPurchaseModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordOwnerPurchase} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">تصنيف الخامة</label>
                <select
                  value={purchaseForm.category}
                  onChange={(e) => setPurchaseForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="HOT_DRINK">مشروبات ساخنة (شاي / بن / سكر / نسكافيه)</option>
                  <option value="COLD_CANS">كانز ومشروبات باردة</option>
                  <option value="WATER">كراتين مياه معدنية</option>
                  <option value="HAMMAM_SUPPLY">أغراض الحمام المغربي (بشاكير / ليفة / مستلزمات)</option>
                  <option value="GENERAL">خامات أخرى للبوفيه</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">التكلفة الإجمالية (ج.م) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={purchaseForm.amount}
                  onChange={(e) => setPurchaseForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="مثال: 650"
                  className="w-full bg-black/60 border border-amber-500/40 rounded-xl px-3 py-2.5 text-sm font-mono font-black text-amber-300 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">بيان المشتريات *</label>
                <input
                  type="text"
                  required
                  value={purchaseForm.description}
                  onChange={(e) => setPurchaseForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="مثال: 2 كرتونة مياه + 1 كرتونة كانز + 2 كيلو بن"
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">ملاحظة / رقم فاتورة المورد</label>
                <input
                  type="text"
                  value={purchaseForm.receiptNote}
                  onChange={(e) => setPurchaseForm((p) => ({ ...p, receiptNote: e.target.value }))}
                  placeholder="اختياري..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                {submitting ? "جاري التسجيل..." : "👑 تسجيل على جاري كابتن الباشا"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
