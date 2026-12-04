"use client";

import React, { useEffect, useState } from "react";
import {
  Gift,
  Plus,
  Edit,
  Trash2,
  Calendar,
  Building2,
  RefreshCw,
  CheckCircle2,
  X,
  Upload,
  Sparkles,
  Bell,
  Layers,
} from "lucide-react";

const TIME_SLOTS = [
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM", "08:30 PM",
  "09:00 PM", "09:30 PM", "10:00 PM", "10:30 PM", "11:00 PM", "11:30 PM",
];

interface Props {
  currentUser: any;
  branches: any[];
  specialists: any[];
  showToast: (type: "success" | "error" | "info", msg: string) => void;
  onRefreshParent?: () => void;
}

export default function CrossBranchPackagesPanel({
  currentUser,
  branches,
  specialists,
  showToast,
  onRefreshParent,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [packages, setPackages] = useState<any[]>([]);
  const [packageStats, setPackageStats] = useState<{
    branchCredits: any[];
    packageGroups: any[];
  }>({ branchCredits: [], packageGroups: [] });

  // Package Builder Modal (Create / Edit Cross-Branch Offer)
  const [showBuilderModal, setShowBuilderModal] = useState(false);
  const [editingPkg, setEditingPkg] = useState<any>(null);
  const [savingPkg, setSavingPkg] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [pkgForm, setPkgForm] = useState({
    titleAr: "",
    badge: "باكدج مشترك VIP",
    price: "",
    oldPrice: "",
    image: "/offers/offer-groom-3500.jpg",
    description: "",
    isActive: true,
    allocations: [] as {
      enabled: boolean;
      branchId: string;
      branchName: string;
      shareAmount: string;
      servicesSummary: string;
    }[],
  });

  // Quick Book This Cross-Branch Package Modal
  const [bookingPkgTarget, setBookingPkgTarget] = useState<any>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custNotes, setCustNotes] = useState("");
  const [legsForm, setLegsForm] = useState<
    {
      enabled: boolean;
      branchId: string;
      branchName: string;
      shareAmount: number;
      servicesSummary: string;
      bookingDate: string;
      timeSlot: string;
      specialistId: string;
    }[]
  >([]);

  const loadPackagesAndStats = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/offers?activeOnly=false&withPackageStats=true", {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setPackages((data.offers || []).filter((o: any) => o.isCrossBranch));
        if (data.packageStats) setPackageStats(data.packageStats);
      }
    } catch {
      showToast("error", "تعذر تحميل الباكدجات المشتركة");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPackagesAndStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parseAllocations = (raw: any): any[] => {
    try {
      const arr = typeof raw === "string" ? JSON.parse(raw || "[]") : raw;
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const openCreatePackageModal = () => {
    setEditingPkg(null);
    setPkgForm({
      titleAr: "",
      badge: "باكدج مشترك VIP",
      price: "",
      oldPrice: "",
      image: "/offers/offer-groom-3500.jpg",
      description: "",
      isActive: true,
      allocations: branches.map((b, idx) => ({
        enabled: idx < 2,
        branchId: b.id,
        branchName: b.name,
        shareAmount: idx === 0 ? "2000" : idx === 1 ? "1500" : "1000",
        servicesSummary: "",
      })),
    });
    setShowBuilderModal(true);
  };

  const openEditPackageModal = (pkg: any) => {
    const existingAllocs = parseAllocations(pkg.branchAllocations);
    setEditingPkg(pkg);
    setPkgForm({
      titleAr: pkg.titleAr || "",
      badge: pkg.badge || "باكدج مشترك VIP",
      price: String(pkg.price ?? ""),
      oldPrice: pkg.oldPrice ? String(pkg.oldPrice) : "",
      image: pkg.image || "/offers/offer-groom-3500.jpg",
      description: pkg.description || "",
      isActive: Boolean(pkg.isActive),
      allocations: branches.map((b) => {
        const match = existingAllocs.find((a) => a.branchId === b.id);
        return {
          enabled: Boolean(match),
          branchId: b.id,
          branchName: b.name,
          shareAmount: match ? String(match.shareAmount ?? 0) : "0",
          servicesSummary: match?.servicesSummary || "",
        };
      }),
    });
    setShowBuilderModal(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenBranches = pkgForm.allocations
      .filter((a) => a.enabled)
      .map((a) => ({
        branchId: a.branchId,
        branchName: a.branchName,
        shareAmount: Number(a.shareAmount || 0),
        servicesSummary: a.servicesSummary.trim() || pkgForm.titleAr.trim(),
      }));

    if (chosenBranches.length < 2) {
      showToast("error", "يرجى تحديد فرعين على الأقل داخل الباكدج المشترك");
      return;
    }

    const totalShare = chosenBranches.reduce((s, b) => s + b.shareAmount, 0);
    const finalPrice = Number(pkgForm.price || totalShare);

    setSavingPkg(true);
    try {
      const res = await fetch("/api/offers", {
        method: editingPkg ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingPkg ? { id: editingPkg.id } : {}),
          titleAr: pkgForm.titleAr.trim(),
          badge: pkgForm.badge.trim() || "باكدج مشترك VIP",
          price: finalPrice,
          oldPrice: pkgForm.oldPrice ? Number(pkgForm.oldPrice) : null,
          image: pkgForm.image.trim() || "/offers/offer-groom-3500.jpg",
          description: pkgForm.description.trim(),
          features: chosenBranches.map(
            (b) => `${b.branchName}: ${b.servicesSummary} (${b.shareAmount} ج)`
          ),
          isCrossBranch: true,
          branchAllocations: chosenBranches,
          isActive: pkgForm.isActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          "success",
          editingPkg ? "تم تحديث الباكدج المشترك ✅" : "تم إنشاء الباكدج المشترك بين الفروع بنجاح 🎁"
        );
        setShowBuilderModal(false);
        await loadPackagesAndStats();
        onRefreshParent?.();
      } else {
        showToast("error", data.error || "فشل الحفظ");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSavingPkg(false);
    }
  };

  const handleDeletePackage = async (id: string) => {
    if (!confirm("هل تريد حذف هذا الباكدج المشترك نهائياً؟")) return;
    try {
      const res = await fetch(`/api/offers?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم حذف الباكدج");
        await loadPackagesAndStats();
        onRefreshParent?.();
      }
    } catch {}
  };

  const openBookPackageModal = (pkg: any) => {
    const allocs = parseAllocations(pkg.branchAllocations);
    const today = new Date().toISOString().split("T")[0];
    setBookingPkgTarget(pkg);
    setCustName("");
    setCustPhone("");
    setCustNotes("");
    setLegsForm(
      (allocs.length > 0 ? allocs : branches.map((b) => ({ branchId: b.id, branchName: b.name, shareAmount: 0, servicesSummary: pkg.titleAr }))).map(
        (a: any, idx: number) => ({
          enabled: true,
          branchId: a.branchId,
          branchName: a.branchName || branches.find((b) => b.id === a.branchId)?.name || "",
          shareAmount: Number(a.shareAmount || 0),
          servicesSummary: a.servicesSummary || pkg.titleAr,
          bookingDate: today,
          timeSlot: idx === 0 ? "04:00 PM" : idx === 1 ? "06:30 PM" : "08:00 PM",
          specialistId: "",
        })
      )
    );
  };

  const handleConfirmCrossBranchBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeLegs = legsForm.filter((l) => l.enabled);
    if (!custPhone.trim() || activeLegs.length === 0) {
      showToast("error", "يرجى إدخال هاتف العميل واختيار فرع واحد على الأقل");
      return;
    }

    setBookingSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_CROSS_BRANCH_BOOKING",
          customerName: custName.trim() || undefined,
          customerPhone: custPhone.trim(),
          offerId: bookingPkgTarget.id,
          offerTitle: bookingPkgTarget.titleAr,
          totalPackagePrice: bookingPkgTarget.price,
          legs: activeLegs,
          notes: custNotes.trim() || undefined,
          createdByUserId: currentUser?.id,
          createdByName: currentUser?.name,
          createdByRole: currentUser?.role,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          "success",
          `🎁 تم حجز الباكدج المشترك (${data.packageGroupId}) وإرسال تنبيهات فورية لـ ${data.bookings?.length || activeLegs.length} فروع!`
        );
        setBookingPkgTarget(null);
        await loadPackagesAndStats();
        onRefreshParent?.();
      } else {
        showToast("error", data.error || "فشل تسجيل الحجز المشترك");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleUploadImage = async (file?: File | null) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.success && data.url) {
        setPkgForm((p) => ({ ...p, image: data.url }));
        showToast("success", "تم رفع الصورة بنجاح 🖼️");
      }
    } catch {
      showToast("error", "تعذر رفع الصورة");
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-l from-purple-500/15 via-amber-500/10 to-[#14141e] border border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-black text-amber-300 flex items-center gap-2">
            <Layers className="w-5 h-5" />
            <span>باكدجات وعروض الفروع المشتركة (عريس / عروسة / VIP)</span>
          </h4>
          <p className="text-xs text-slate-300 mt-0.5">
            احجز باكدج واحد يوزّع الخدمات تلقائياً على (دقن الباشا + كير إن كيف أو حمام الباشا + كير إن كيف)، مع إرسال تنبيه لكل فرع وحساب رصيد كل فرع إحصائياً حسب خدمته
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCreatePackageModal}
            className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء باكدج مشترك جديد</span>
          </button>
          <button
            type="button"
            onClick={loadPackagesAndStats}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* SECTION A: BRANCH STATISTICAL CREDIT LEDGER */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h5 className="text-sm font-black text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            <span>أرصدة الفروع الإحصائية والرقابية من الباكدجات المشتركة</span>
          </h5>
          <span className="text-[11px] text-slate-400">
            يوضح نصيب كل فرع بناءً على خدماته المنفذة مقارنة بالشيكات المسجلة داخل الفرع
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(packageStats.branchCredits || []).map((bc: any) => (
            <div
              key={bc.branchId}
              className="p-4 rounded-3xl bg-[#14141e] border border-white/10 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-black text-white">{bc.branchName}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
                  {bc.bookingsCount} حجوزات
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                  <div className="text-[10px] text-amber-200">رصيد الفرع حسب الخدمة (محجوز)</div>
                  <div className="text-base font-black font-mono text-amber-300 mt-0.5">
                    {Number(bc.allocatedCredit || 0).toLocaleString()} ج.م
                  </div>
                </div>
                <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                  <div className="text-[10px] text-emerald-200">رصيد منفّذ (دخل الخدمة)</div>
                  <div className="text-base font-black font-mono text-emerald-300 mt-0.5">
                    {Number(bc.completedCredit || 0).toLocaleString()} ج.م
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/5 text-slate-300">
                <span>المحصل بالشيكات داخل هذا الفرع:</span>
                <span className="font-mono font-black text-white">
                  {Number(bc.actualTicketCollected || 0).toLocaleString()} ج.م
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION B: CROSS-BRANCH PACKAGES LIST */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {packages.map((pkg) => {
          const allocs = parseAllocations(pkg.branchAllocations);
          return (
            <div
              key={pkg.id}
              className="rounded-3xl bg-[#14141e] border-2 border-purple-500/35 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xl"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/40 text-[10px] font-black">
                      {pkg.badge || "باكدج مشترك"}
                    </span>
                    <h4 className="text-sm sm:text-base font-black text-white mt-1.5">
                      {pkg.titleAr}
                    </h4>
                  </div>
                  <div className="text-left font-mono shrink-0">
                    {pkg.oldPrice && (
                      <div className="text-[11px] text-rose-400 line-through">{pkg.oldPrice} ج</div>
                    )}
                    <div className="text-lg font-black text-amber-300">{pkg.price} ج.م</div>
                  </div>
                </div>

                {pkg.description && (
                  <p className="text-xs text-slate-400 leading-relaxed">{pkg.description}</p>
                )}

                {/* Branch Breakdown */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-300">
                    توزيع الفروع والخدمات داخل الباكدج:
                  </div>
                  {allocs.map((a: any, i: number) => (
                    <div
                      key={`${pkg.id}-${i}`}
                      className="p-2.5 rounded-2xl bg-black/45 border border-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-black text-amber-200">{a.branchName}</div>
                        <div className="text-[11px] text-slate-400">{a.servicesSummary}</div>
                      </div>
                      <span className="font-mono font-black text-emerald-300 shrink-0">
                        رصيد: {a.shareAmount} ج
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => openBookPackageModal(pkg)}
                  className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>حجز الباكدج وتنبيه الفروع 📅</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditPackageModal(pkg)}
                  className="p-2.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 cursor-pointer"
                  title="تعديل"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeletePackage(pkg.id)}
                  className="p-2.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                  title="حذف"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* SECTION C: ACTIVE CROSS-BRANCH BOOKING GROUPS TRACKER */}
      <div className="p-5 rounded-3xl bg-[#14141e] border border-white/10 space-y-3">
        <h5 className="text-sm font-black text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-400" />
          <span>سجل حجوزات الباكدجات المشتركة ({packageStats.packageGroups?.length || 0})</span>
        </h5>

        {(packageStats.packageGroups || []).length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            لم يتم حجز أي باكدج مشترك بين الفروع بعد — اضغط &quot;حجز الباكدج وتنبيه الفروع&quot; للتجربة!
          </div>
        ) : (
          <div className="space-y-3">
            {packageStats.packageGroups.map((grp: any) => (
              <div
                key={grp.packageGroupId}
                className="p-4 rounded-2xl bg-black/45 border border-white/10 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div>
                    <span className="font-mono text-[11px] font-black text-purple-300 ml-2">
                      #{grp.packageGroupId}
                    </span>
                    <span className="font-black text-sm text-white">{grp.offerTitle}</span>
                    <span className="text-xs text-slate-400 mr-2">
                      — العميل: <strong className="text-amber-300">{grp.customerName}</strong> (
                      <span className="font-mono">{grp.customerPhone}</span>)
                    </span>
                  </div>
                  <div className="text-xs font-mono text-emerald-300 font-black">
                    قيمة مخصصة: {grp.totalAllocatedValue} ج • شيكات مسجلة: {grp.totalActualTickets} ج
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {grp.legs.map((leg: any) => (
                    <div
                      key={leg.bookingId}
                      className="p-2.5 rounded-xl bg-[#161622] border border-white/10 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-amber-200">{leg.branchName}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          #{leg.bookingNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        📅 {leg.bookingDate} • ⏰ {leg.timeSlot} ({leg.specialistName})
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[11px]">
                        <span className="text-emerald-300 font-bold">
                          الحصة: {leg.allocatedAmount} ج
                        </span>
                        <span className="text-slate-300">
                          {leg.ticketNumber
                            ? `شيك #${leg.ticketNumber} (${leg.actualTicketAmount} ج)`
                            : `الحالة: ${leg.status}`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: BUILDER (CREATE / EDIT CROSS-BRANCH PACKAGE) */}
      {showBuilderModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-[#14141e] border border-amber-500/40 p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-black text-amber-300">
                {editingPkg ? "تعديل الباكدج المشترك" : "إنشاء باكدج مشترك جديد بين الفروع 🎁"}
              </h4>
              <button
                type="button"
                onClick={() => setShowBuilderModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePackage} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-300 block mb-1">اسم الباكدج المشترك *</label>
                  <input
                    type="text"
                    required
                    value={pkgForm.titleAr}
                    onChange={(e) => setPkgForm((f) => ({ ...f, titleAr: e.target.value }))}
                    placeholder="مثال: باكدج العريس VIP (دقن الباشا + كير إن كيف)"
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">السعر الإجمالي للباكدج (ج.م) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pkgForm.price}
                    onChange={(e) => setPkgForm((f) => ({ ...f, price: e.target.value }))}
                    placeholder="3500"
                    className="w-full bg-black/60 border border-amber-500/40 rounded-xl px-3 py-2 font-mono font-black text-amber-300 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">السعر قبل الخصم (اختياري)</label>
                  <input
                    type="number"
                    min="0"
                    value={pkgForm.oldPrice}
                    onChange={(e) => setPkgForm((f) => ({ ...f, oldPrice: e.target.value }))}
                    placeholder="4500"
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 font-mono text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">الوصف</label>
                <input
                  type="text"
                  value={pkgForm.description}
                  onChange={(e) => setPkgForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="تفاصيل العرض المشترك..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? "جاري الرفع..." : "رفع صورة للباكدج"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e.target.files?.[0])}
                  />
                </label>
                <input
                  type="text"
                  value={pkgForm.image}
                  onChange={(e) => setPkgForm((f) => ({ ...f, image: e.target.value }))}
                  className="flex-1 bg-black/60 border border-white/15 rounded-xl px-3 py-2 font-mono text-slate-300"
                />
              </div>

              {/* Branch Allocations */}
              <div className="p-3.5 rounded-2xl bg-black/45 border border-purple-500/35 space-y-2.5">
                <div className="font-black text-purple-300">
                  تحديد الفروع المشاركة ونصيب كل فرع الإحصائي حسب خدمته:
                </div>
                {pkgForm.allocations.map((alloc, idx) => (
                  <div
                    key={alloc.branchId}
                    className={`p-3 rounded-xl border space-y-2 ${
                      alloc.enabled
                        ? "bg-[#1a1a28] border-amber-500/40"
                        : "bg-black/30 border-white/10 opacity-60"
                    }`}
                  >
                    <label className="flex items-center gap-2 font-black text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={alloc.enabled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPkgForm((f) => ({
                            ...f,
                            allocations: f.allocations.map((x, i) =>
                              i === idx ? { ...x, enabled: checked } : x
                            ),
                          }));
                        }}
                      />
                      <span>{alloc.branchName}</span>
                    </label>
                    {alloc.enabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-amber-300 block mb-1">
                            رصيد هذا الفرع (ج.م)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={alloc.shareAmount}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPkgForm((f) => ({
                                ...f,
                                allocations: f.allocations.map((x, i) =>
                                  i === idx ? { ...x, shareAmount: val } : x
                                ),
                              }));
                            }}
                            className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 font-mono text-emerald-300 font-black"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[10px] text-slate-300 block mb-1">
                            الخدمات المسندة لهذا الفرع
                          </label>
                          <input
                            type="text"
                            value={alloc.servicesSummary}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPkgForm((f) => ({
                                ...f,
                                allocations: f.allocations.map((x, i) =>
                                  i === idx ? { ...x, servicesSummary: val } : x
                                ),
                              }));
                            }}
                            placeholder="مثال: حلاقة واستشوار ملكي / جلسة هايدرافيشل..."
                            className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingPkg}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                {savingPkg ? "جاري الحفظ..." : "✅ حفظ الباكدج المشترك"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: BOOK CROSS-BRANCH PACKAGE FOR CUSTOMER & NOTIFY ALL BRANCHES */}
      {bookingPkgTarget && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-[#14141e] border-2 border-emerald-500/45 p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h4 className="text-sm sm:text-base font-black text-emerald-300">
                  حجز باكدج مشترك: {bookingPkgTarget.titleAr}
                </h4>
                <p className="text-[11px] text-slate-400">
                  حدّد الموعد والمختص لكل فرع مشارك — سيتم إرسال حجز وتنبيه فوري لكل فرع تلقائياً!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingPkgTarget(null)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCrossBranchBooking} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">هاتف العميل / العريس / العروسة *</label>
                  <input
                    type="tel"
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full bg-black/60 border border-amber-500/40 rounded-xl px-3 py-2 font-mono text-amber-300 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">اسم العميل</label>
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="مثال: العريس أ. مصطفى"
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="font-black text-amber-300">الفروع والمواعيد ضمن هذا الباكدج:</div>
                {legsForm.map((leg, idx) => {
                  const branchSpecs = specialists.filter((s) => s.branchId === leg.branchId);
                  return (
                    <div
                      key={leg.branchId}
                      className={`p-3.5 rounded-2xl border space-y-2.5 ${
                        leg.enabled
                          ? "bg-black/50 border-emerald-500/35"
                          : "bg-black/25 border-white/10 opacity-55"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 font-black text-white cursor-pointer">
                          <input
                            type="checkbox"
                            checked={leg.enabled}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setLegsForm((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, enabled: checked } : x))
                              );
                            }}
                          />
                          <span>{leg.branchName}</span>
                        </label>
                        <span className="font-mono font-black text-emerald-300">
                          حصة الفرع: {leg.shareAmount} ج
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{leg.servicesSummary}</div>

                      {leg.enabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-300 block mb-1">التاريخ</label>
                            <input
                              type="date"
                              required
                              value={leg.bookingDate}
                              onChange={(e) => {
                                const v = e.target.value;
                                setLegsForm((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, bookingDate: v } : x))
                                );
                              }}
                              className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 font-mono text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-300 block mb-1">الساعة</label>
                            <select
                              value={leg.timeSlot}
                              onChange={(e) => {
                                const v = e.target.value;
                                setLegsForm((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, timeSlot: v } : x))
                                );
                              }}
                              className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 font-mono text-white"
                            >
                              {TIME_SLOTS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-300 block mb-1">المتخصص</label>
                            <select
                              value={leg.specialistId}
                              onChange={(e) => {
                                const v = e.target.value;
                                setLegsForm((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, specialistId: v } : x))
                                );
                              }}
                              className="w-full bg-black/60 border border-white/15 rounded-xl px-2.5 py-1.5 text-white"
                            >
                              <option value="">⚡ أول متخصص متاح</option>
                              {branchSpecs.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name} (ك #{s.chairNumber})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">ملاحظات للفرعين (اختياري)</label>
                <input
                  type="text"
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  placeholder="مثال: العريس سيحضر الساعة 4 لدقن الباشا ثم ينتقل لكير إن كيف..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={bookingSubmitting}
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {bookingSubmitting
                    ? "جاري تسجيل الحجوزات وإرسال التنبيهات..."
                    : "✅ تأكيد الحجز المشترك وإرسال تنبيه لكل الفروع"}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
