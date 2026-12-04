"use client";

import React, { useEffect, useState } from "react";
import {
  Coffee,
  Crown,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Wallet,
  Building2,
  Receipt,
  CheckCircle2,
  ShieldAlert,
  X,
} from "lucide-react";

interface Props {
  currentUser: any;
  selectedBranchId: string;
  showToast: (type: "success" | "error" | "info", msg: string) => void;
}

const CAT_LABELS: Record<string, string> = {
  HOT_DRINK: "مشروبات ساخنة ☕",
  COLD_CANS: "كانز وبارد 🥤",
  WATER: "مياه معدنية 💧",
  HAMMAM_SUPPLY: "أغراض الحمام المغربي 🧺",
  OTHER: "أصناف أخرى ✨",
  GENERAL: "عام / تموين شامل 📦",
};

export default function BuffetOwnerAdminTab({
  currentUser,
  selectedBranchId,
  showToast,
}: Props) {
  const [subTab, setSubTab] = useState<"summary" | "owner" | "menu" | "orders">("summary");
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filterBranchId, setFilterBranchId] = useState<string>(
    selectedBranchId && selectedBranchId !== "ALL" ? selectedBranchId : "ALL"
  );

  const [branches, setBranches] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [ownerEntries, setOwnerEntries] = useState<any[]>([]);
  const [ownerAccount, setOwnerAccount] = useState<any>(null);
  const [summary, setSummary] = useState<any>({ byBranch: [], totals: {} });

  // Owner Ledger Form Modal
  const [showOwnerModal, setShowOwnerModal] = useState(false);
  const [ownerForm, setOwnerForm] = useState({
    branchId: "ALL",
    entryType: "BUFFET_PURCHASE",
    category: "HOT_DRINK",
    direction: "DEBIT",
    amount: "",
    description: "",
    receiptNote: "",
    entryDate: new Date().toISOString().split("T")[0],
  });

  // Dynamic Buffet Item Modal
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [itemForm, setItemForm] = useState({
    nameAr: "",
    category: "HOT_DRINK",
    costPrice: "10",
    daknPrice: "0",
    hammamPrice: "30",
    isFreeDakn: true,
    isPaidHammam: true,
    branchScope: "ALL",
    isActive: true,
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedBranchId && selectedBranchId !== "ALL") {
      setFilterBranchId(selectedBranchId);
    }
  }, [selectedBranchId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ includeInactive: "true" });
      if (filterBranchId && filterBranchId !== "ALL") qs.set("branchId", filterBranchId);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      const res = await fetch(`/api/buffet?${qs.toString()}`);
      const data = await res.json();
      if (data.success) {
        setBranches(data.branches || []);
        setItems(data.items || []);
        setOrders(data.orders || []);
        setOwnerEntries(data.ownerEntries || []);
        setOwnerAccount(data.ownerAccount || null);
        setSummary(data.summary || { byBranch: [], totals: {} });
      }
    } catch {
      showToast("error", "تعذر تحميل تقارير البوفيه وجاري المالك");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterBranchId, dateFrom, dateTo]);

  const handleSaveOwnerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerForm.amount || Number(ownerForm.amount) <= 0 || !ownerForm.description.trim()) {
      showToast("error", "يرجى إدخال المبلغ والبيان");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/buffet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADD_OWNER_ENTRY",
          actorUserId: currentUser?.id,
          recordedByName: currentUser?.name,
          ...ownerForm,
          amount: Number(ownerForm.amount),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "👑 تم تسجيل الحركة في حساب جاري كابتن الباشا دون المساس بالكاشير");
        setShowOwnerModal(false);
        setOwnerForm({
          branchId: filterBranchId || "ALL",
          entryType: "BUFFET_PURCHASE",
          category: "HOT_DRINK",
          direction: "DEBIT",
          amount: "",
          description: "",
          receiptNote: "",
          entryDate: new Date().toISOString().split("T")[0],
        });
        await loadData();
      } else {
        showToast("error", data.error || "فشل الحفظ");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOwnerEntry = async (id: string) => {
    if (!confirm("هل تريد حذف هذا القيد من جاري المالك نهائياً؟")) return;
    try {
      const res = await fetch("/api/buffet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DELETE_OWNER_ENTRY",
          actorUserId: currentUser?.id,
          id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم حذف القيد من جاري المالك");
        await loadData();
      } else {
        showToast("error", data.error || "تعذر الحذف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const openNewItemModal = () => {
    setEditingItem(null);
    setItemForm({
      nameAr: "",
      category: "HOT_DRINK",
      costPrice: "10",
      daknPrice: "0",
      hammamPrice: "30",
      isFreeDakn: true,
      isPaidHammam: true,
      branchScope: "ALL",
      isActive: true,
    });
    setShowItemModal(true);
  };

  const openEditItemModal = (it: any) => {
    setEditingItem(it);
    setItemForm({
      nameAr: it.nameAr,
      category: it.category || "HOT_DRINK",
      costPrice: String(it.costPrice ?? 0),
      daknPrice: String(it.daknPrice ?? 0),
      hammamPrice: String(it.hammamPrice ?? 0),
      isFreeDakn: Boolean(it.isFreeDakn),
      isPaidHammam: Boolean(it.isPaidHammam),
      branchScope: it.branchScope || "ALL",
      isActive: Boolean(it.isActive),
    });
    setShowItemModal(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.nameAr.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/buffet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editingItem ? "UPDATE_ITEM" : "ADD_ITEM",
          id: editingItem?.id,
          actorUserId: currentUser?.id,
          nameAr: itemForm.nameAr.trim(),
          category: itemForm.category,
          costPrice: Number(itemForm.costPrice || 0),
          daknPrice: itemForm.isFreeDakn ? 0 : Number(itemForm.daknPrice || 0),
          hammamPrice: itemForm.isPaidHammam ? Number(itemForm.hammamPrice || 0) : 0,
          isFreeDakn: itemForm.isFreeDakn,
          isPaidHammam: itemForm.isPaidHammam,
          branchScope: itemForm.branchScope,
          isActive: itemForm.isActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", editingItem ? "تم تحديث صنف البوفيه بنجاح ✅" : "تم إضافة الصنف الجديد ✅");
        setShowItemModal(false);
        await loadData();
      } else {
        showToast("error", data.error || "فشل حفظ الصنف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (it: any) => {
    if (!confirm(`هل تريد حذف/إيقاف "${it.nameAr}" من قائمة البوفيه؟`)) return;
    try {
      const res = await fetch("/api/buffet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DELETE_ITEM",
          actorUserId: currentUser?.id,
          id: it.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          "success",
          data.archived
            ? "تم تعطيل الصنف وإخفاؤه مع الحفاظ على سجل الطلبات السابقة 📦"
            : "تم حذف الصنف نهائياً 🗑️"
        );
        await loadData();
      } else {
        showToast("error", data.error || "فشل الحذف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const totals = summary.totals || {};

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-3xl bg-gradient-to-l from-amber-500/10 via-[#14141e] to-[#14141e] border border-amber-500/30">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Coffee className="w-5 h-5 text-amber-400" />
            <span>منظومة البوفيه والضيافة وحساب جاري المالك (كابتن الباشا)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            مشتريات البوفيه تُقيّد على جاري المالك ({ownerAccount?.username || "gm-basha"}) حسب الفرع دون المساس بدرج الكاشير • الضيافة منفصلة عن الطاقم • أسعار حمام الباشا والبشكير ديناميكية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterBranchId}
            onChange={(e) => setFilterBranchId(e.target.value)}
            className="bg-black/60 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
          >
            <option value="ALL">كل الفروع</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
            title="من تاريخ"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
            title="إلى تاريخ"
          />
          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "summary", label: "📊 تقارير الفروع والضيافة والطاقم" },
          { id: "owner", label: "👑 حساب جاري المالك (كابتن الباشا)" },
          { id: "menu", label: "☕ إدارة أصناف وأسعار البوفيه والحمام" },
          { id: "orders", label: "🧾 سجل طلبات البوفيه التفصيلي" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as any)}
            className={`px-4 py-2 rounded-2xl text-xs font-black border transition cursor-pointer ${
              subTab === t.id
                ? "bg-amber-500 text-slate-950 border-amber-400 shadow-lg"
                : "bg-[#14141e] text-slate-300 border-white/10 hover:border-amber-500/40"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUBTAB 1: SUMMARY BY BRANCH */}
      {subTab === "summary" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#14141e] border border-emerald-500/30">
              <div className="text-[11px] text-emerald-300 font-bold">ضيافة عملاء (دقن الباشا)</div>
              <div className="text-2xl font-black text-white mt-1">{totals.guestHospitalityQty || 0} طلب</div>
              <div className="text-xs text-slate-400 mt-0.5">
                تكلفة الخامة: <span className="text-amber-300 font-mono">{(totals.guestHospitalityCost || 0).toLocaleString()} ج</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#14141e] border border-sky-500/30">
              <div className="text-[11px] text-sky-300 font-bold">مشروبات الطاقم (كل الفروع)</div>
              <div className="text-2xl font-black text-white mt-1">{totals.staffDrinkQty || 0} مشروب</div>
              <div className="text-xs text-slate-400 mt-0.5">
                تكلفة الخامة: <span className="text-sky-300 font-mono">{(totals.staffDrinkCost || 0).toLocaleString()} ج</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#14141e] border border-rose-500/35">
              <div className="text-[11px] text-rose-300 font-bold">مضاف على شيكات حمام الباشا</div>
              <div className="text-2xl font-black text-white mt-1">
                {(totals.clientChargedRevenue || 0).toLocaleString()} ج.م
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {totals.clientChargedQty || 0} طلب (مشروبات + بشكير/حمام)
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#14141e] border border-amber-500/40">
              <div className="text-[11px] text-amber-300 font-bold">تكلفة تموين البوفيه (جاري المالك)</div>
              <div className="text-2xl font-black text-amber-300 font-mono mt-1">
                {(totals.ownerBuffetPurchases || 0).toLocaleString()} ج.م
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5">محمّل على كابتن الباشا (غير مخصوم من الدرج)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(summary.byBranch || []).map((b: any) => (
              <div
                key={b.branchId}
                className="p-5 rounded-3xl bg-[#14141e] border border-white/10 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div className="font-black text-sm text-white flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-400" />
                    <span>{b.branchName}</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
                    {b.branchCode}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-emerald-200">ضيافة العملاء (مجاني)</span>
                    <span className="font-black text-white font-mono">
                      {b.guestHospitalityQty} ({b.guestHospitalityCost} ج تكلفة)
                    </span>
                  </div>
                  <div className="flex justify-between p-2 rounded-xl bg-sky-500/10 border border-sky-500/20">
                    <span className="text-sky-200">مشروبات الطاقم (حصر)</span>
                    <span className="font-black text-white font-mono">
                      {b.staffDrinkQty} ({b.staffDrinkCost} ج تكلفة)
                    </span>
                  </div>
                  <div className="flex justify-between p-2 rounded-xl bg-rose-500/10 border border-rose-500/20">
                    <span className="text-rose-200">مضاف على الشيكات (عملاء / مرافقين / حمام)</span>
                    <span className="font-black text-amber-300 font-mono">
                      {b.clientChargedQty} طلب = {b.clientChargedRevenue} ج
                    </span>
                  </div>
                  {(b.companionChargedQty || 0) > 0 && (
                    <div className="flex justify-between p-2 rounded-xl bg-amber-500/10 border border-amber-500/25">
                      <span className="text-amber-200">منها طلبات مرافقين (صديق العميل)</span>
                      <span className="font-black text-amber-300 font-mono">
                        {b.companionChargedQty} طلب = {b.companionChargedRevenue} ج
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35">
                    <span className="text-amber-200 font-bold">مشتريات البوفيه (جاري المالك)</span>
                    <span className="font-black text-amber-300 font-mono">
                      {b.ownerBuffetPurchases.toLocaleString()} ج.م
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 2: OWNER CURRENT ACCOUNT (gm-basha) */}
      {subTab === "owner" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Crown className="w-8 h-8 text-amber-400 shrink-0" />
              <div>
                <div className="text-sm font-black text-white">
                  حساب جاري المالك: {ownerAccount?.name || "كابتن الباشا"} (
                  <span className="font-mono text-amber-300">{ownerAccount?.username || "gm-basha"}</span>)
                </div>
                <div className="text-xs text-emerald-300">
                  ✅ كل فواتير خامات البوفيه والمشروبات والبشاكير تُقيّد هنا حسب الفرع ولا تلمس خزينة أو درج الكاشير إطلاقاً.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowOwnerModal(true)}
              className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل حركة / فاتورة بوفيه على جاري المالك</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/40 text-slate-400">
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">الفرع</th>
                  <th className="p-3">نوع القيد</th>
                  <th className="p-3">التصنيف</th>
                  <th className="p-3">البيان</th>
                  <th className="p-3">المبلغ</th>
                  <th className="p-3">سُجل بواسطة</th>
                  <th className="p-3">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ownerEntries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500">
                      لا توجد حركات مسجلة على حساب جاري المالك في هذه الفترة
                    </td>
                  </tr>
                ) : (
                  ownerEntries.map((le) => (
                    <tr key={le.id} className="hover:bg-white/5">
                      <td className="p-3 font-mono text-slate-300">
                        {new Date(le.entryDate).toLocaleDateString("ar-EG")}
                      </td>
                      <td className="p-3 font-bold text-amber-200">
                        {le.branch?.name || "مشترك / عام"}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                            le.direction === "CREDIT"
                              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                          }`}
                        >
                          {le.entryType === "BUFFET_PURCHASE"
                            ? "تموين بوفيه"
                            : le.entryType === "OWNER_DEPOSIT"
                            ? "إيداع / توريد للمالك"
                            : le.entryType === "OWNER_WITHDRAWAL"
                            ? "سحب شخصي"
                            : "مصروف مالك"}
                        </span>
                      </td>
                      <td className="p-3 text-slate-300">{CAT_LABELS[le.category] || le.category}</td>
                      <td className="p-3 text-white font-bold">
                        {le.description}
                        {le.receiptNote && (
                          <div className="text-[10px] text-slate-400 font-normal">
                            مرجع: {le.receiptNote}
                          </div>
                        )}
                      </td>
                      <td
                        className={`p-3 font-mono font-black ${
                          le.direction === "CREDIT" ? "text-emerald-400" : "text-rose-300"
                        }`}
                      >
                        {le.direction === "CREDIT" ? "+" : "-"}
                        {Number(le.amount).toLocaleString()} ج.م
                      </td>
                      <td className="p-3 text-slate-400">{le.recordedByName}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => handleDeleteOwnerEntry(le.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                          title="حذف القيد"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 3: DYNAMIC BUFFET CATALOG CRUD (BIG FOUR ONLY) */}
      {subTab === "menu" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-white">
                إدارة الأصناف والأسعار الديناميكية (الأربعة الكبار فقط)
              </h4>
              <p className="text-xs text-slate-400">
                أضف أو عدّل أو احذف أي مشروب أو غرض حمام (مثل البشكير / الليفة) وسعر البيع في حمام الباشا وسعر التكلفة على جاري المالك
              </p>
            </div>
            <button
              type="button"
              onClick={openNewItemModal}
              className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة صنف بوفيه / غرض حمام جديد</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/40 text-slate-400">
                  <th className="p-3">اسم الصنف</th>
                  <th className="p-3">التصنيف</th>
                  <th className="p-3">النطاق</th>
                  <th className="p-3">التكلفة (جاري المالك)</th>
                  <th className="p-3">سعر دقن الباشا</th>
                  <th className="p-3">سعر شيك حمام الباشا</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">التحكم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((it) => (
                  <tr key={it.id} className="hover:bg-white/5">
                    <td className="p-3 font-black text-white">{it.nameAr}</td>
                    <td className="p-3 text-slate-300">{CAT_LABELS[it.category] || it.category}</td>
                    <td className="p-3 font-bold text-amber-200">
                      {it.branchScope === "HAMMAM"
                        ? "حمام الباشا فقط"
                        : it.branchScope === "DAKN"
                        ? "دقن الباشا فقط"
                        : "الفرعين"}
                    </td>
                    <td className="p-3 font-mono text-amber-300">{it.costPrice} ج.م</td>
                    <td className="p-3 font-mono text-emerald-300">
                      {it.isFreeDakn || it.daknPrice === 0 ? "ضيافة مجانية (0 ج)" : `${it.daknPrice} ج.م`}
                    </td>
                    <td className="p-3 font-mono font-black text-rose-300">
                      {it.isPaidHammam ? `${it.hammamPrice} ج.م` : "مجاني (0 ج)"}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          it.isActive
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-700 text-slate-400"
                        }`}
                      >
                        {it.isActive ? "مفعّل" : "معطّل"}
                      </span>
                    </td>
                    <td className="p-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditItemModal(it)}
                        className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 cursor-pointer"
                        title="تعديل"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(it)}
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                        title="حذف / إيقاف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 4: DETAILED ORDERS LOG */}
      {subTab === "orders" && (
        <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-black/40 text-slate-400">
                <th className="p-3">التاريخ والوقت</th>
                <th className="p-3">الفرع</th>
                <th className="p-3">الصنف</th>
                <th className="p-3">الكمية</th>
                <th className="p-3">التصنيف</th>
                <th className="p-3">الكرسي / المختص</th>
                <th className="p-3">المستلم</th>
                <th className="p-3">رقم الشيك</th>
                <th className="p-3">تكلفة الخامة</th>
                <th className="p-3">سعر الشيك</th>
                <th className="p-3">بواسطة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-500">
                    لا توجد طلبات مسجلة
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-white/5">
                    <td className="p-3 font-mono text-slate-400">
                      {new Date(o.createdAt).toLocaleString("ar-EG", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="p-3 text-slate-200">{o.branch?.name}</td>
                    <td className="p-3 font-black text-white">{o.itemName}</td>
                    <td className="p-3 font-mono text-amber-300">×{o.quantity}</td>
                    <td className="p-3">
                      {o.isCompanionOrder ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black">
                          🤝 مرافق على الشيك
                        </span>
                      ) : o.usageType === "CLIENT_CHARGED" ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-black">
                          على شيك العميل
                        </span>
                      ) : o.usageType === "STAFF_DRINK" ? (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-black">
                          مشروب طاقم
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
                          ضيافة عملاء
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-300 text-[11px]">
                      {o.chairNumber ? `كرسي #${o.chairNumber}` : ""}{" "}
                      {o.specialistName ? `• ${o.specialistName}` : !o.chairNumber ? "—" : ""}
                    </td>
                    <td className="p-3 text-slate-200">{o.recipientName || "—"}</td>
                    <td className="p-3 font-mono text-amber-300">
                      {o.ticketNumber ? `#${o.ticketNumber}` : "—"}
                    </td>
                    <td className="p-3 font-mono text-slate-300">{o.totalCost} ج</td>
                    <td className="p-3 font-mono font-black text-emerald-300">{o.totalPrice} ج</td>
                    <td className="p-3 text-slate-400">{o.recordedByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: ADD OWNER LEDGER ENTRY */}
      {showOwnerModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#14141e] border border-amber-500/40 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-black text-amber-300">
                قيد جديد على جاري المالك (كابتن الباشا)
              </h4>
              <button
                type="button"
                onClick={() => setShowOwnerModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOwnerEntry} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">الفرع</label>
                  <select
                    value={ownerForm.branchId}
                    onChange={(e) => setOwnerForm((f) => ({ ...f, branchId: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="ALL">مشترك / غير محدد لفرع</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">نوع الحركة</label>
                  <select
                    value={ownerForm.entryType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOwnerForm((f) => ({
                        ...f,
                        entryType: val,
                        direction: val === "OWNER_DEPOSIT" ? "CREDIT" : "DEBIT",
                      }));
                    }}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="BUFFET_PURCHASE">مشتريات وتموين بوفيه</option>
                    <option value="OWNER_DEPOSIT">توريد / إيداع في جاري المالك</option>
                    <option value="OWNER_WITHDRAWAL">مسحوبات شخصية للمالك</option>
                    <option value="OTHER_EXPENSE">مصروفات مالك أخرى</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">التصنيف</label>
                  <select
                    value={ownerForm.category}
                    onChange={(e) => setOwnerForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="HOT_DRINK">مشروبات ساخنة</option>
                    <option value="COLD_CANS">كانز ومشروبات</option>
                    <option value="WATER">مياه معدنية</option>
                    <option value="HAMMAM_SUPPLY">بشكير وأغراض الحمام</option>
                    <option value="GENERAL">عام</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={ownerForm.entryDate}
                    onChange={(e) => setOwnerForm((f) => ({ ...f, entryDate: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">المبلغ (ج.م) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={ownerForm.amount}
                  onChange={(e) => setOwnerForm((f) => ({ ...f, amount: e.target.value }))}
                  placeholder="مثال: 1200"
                  className="w-full bg-black/60 border border-amber-500/40 rounded-xl px-3 py-2 text-sm font-mono font-black text-amber-300 outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">البيان التفصيلي *</label>
                <input
                  type="text"
                  required
                  value={ownerForm.description}
                  onChange={(e) => setOwnerForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="مثال: توريد خامات البوفيه لفرع دقن الباشا (شاي + قهوة + كانز)"
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">رقم الفاتورة / ملاحظة</label>
                <input
                  type="text"
                  value={ownerForm.receiptNote}
                  onChange={(e) => setOwnerForm((f) => ({ ...f, receiptNote: e.target.value }))}
                  placeholder="اختياري..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                {saving ? "جاري الحفظ..." : "✅ اعتماد وتسجيل في جاري المالك"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD/EDIT BUFFET ITEM */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#14141e] border border-amber-500/40 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-black text-amber-300">
                {editingItem ? `تعديل الصنف: ${editingItem.nameAr}` : "إضافة صنف جديد للبوفيه / الحمام"}
              </h4>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">اسم الصنف *</label>
                <input
                  type="text"
                  required
                  value={itemForm.nameAr}
                  onChange={(e) => setItemForm((f) => ({ ...f, nameAr: e.target.value }))}
                  placeholder="مثال: بشكير حمام مغربي / قهوة بالبندق..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">التصنيف</label>
                  <select
                    value={itemForm.category}
                    onChange={(e) => setItemForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="HOT_DRINK">مشروبات ساخنة</option>
                    <option value="COLD_CANS">كانز وبارد</option>
                    <option value="WATER">مياه معدنية</option>
                    <option value="HAMMAM_SUPPLY">أغراض الحمام المغربي</option>
                    <option value="OTHER">أخرى</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">متاح في</label>
                  <select
                    value={itemForm.branchScope}
                    onChange={(e) => setItemForm((f) => ({ ...f, branchScope: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="ALL">كل الفروع</option>
                    <option value="HAMMAM">حمام الباشا فقط</option>
                    <option value="DAKN">دقن الباشا فقط</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    تكلفة الخامة (جاري المالك)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.costPrice}
                    onChange={(e) => setItemForm((f) => ({ ...f, costPrice: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-amber-300 outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-rose-300 block mb-1">
                    سعر شيك حمام الباشا (ج.م)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.hammamPrice}
                    onChange={(e) => setItemForm((f) => ({ ...f, hammamPrice: e.target.value }))}
                    className="w-full bg-black/60 border border-rose-500/40 rounded-xl px-3 py-2 text-xs font-mono font-black text-rose-300 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isFreeDakn}
                    onChange={(e) => setItemForm((f) => ({ ...f, isFreeDakn: e.target.checked }))}
                  />
                  <span>ضيافة مجانية في دقن الباشا</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isActive}
                    onChange={(e) => setItemForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  <span>مفعّل بالقائمة</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                {saving ? "جاري الحفظ..." : editingItem ? "💾 حفظ التعديلات" : "✅ إضافة الصنف"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
