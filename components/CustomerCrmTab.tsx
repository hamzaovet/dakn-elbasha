"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Search,
  Send,
  Image as ImageIcon,
  Edit,
  Trash2,
  BellRing,
  CheckSquare,
  Square,
  RefreshCw,
  X,
  CheckCircle2,
  Copy,
  Sparkles,
  UserPlus,
} from "lucide-react";

interface Props {
  currentUser: any;
  branches: any[];
  offers?: any[];
  showToast?: (type: "success" | "error" | "info", msg: string) => void;
  onCustomersChanged?: () => void;
}

function normalizeWhatsAppPhone(raw: string): string {
  const digits = String(raw || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("20")) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `2${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `20${digits}`;
  return digits;
}

export default function CustomerCrmTab({
  currentUser,
  branches,
  offers = [],
  showToast,
  onCustomersChanged,
}: Props) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    serviceClients: 0,
    marketingLeads: 0,
    withFollowUp: 0,
  });
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "SERVICE_CLIENT" | "MARKETING_LEAD" | "FOLLOW_UP">("ALL");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Multi-select for WhatsApp Campaign
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Add / Edit Customer Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    customerType: "MARKETING_LEAD",
    preferredBranch: "",
    vipLevel: "REGULAR",
    followUpNote: "",
    followUpDate: "",
    notes: "",
  });

  // WhatsApp Promo Campaign Modal
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [campaignMessage, setCampaignMessage] = useState(
    "أهلاً بك يا {name} في مجموعة صالونات وسبا الباشا VIP 👑\nجهزنالك عرض خاص جداً لفترة محدودة!"
  );
  const [promoImageUrl, setPromoImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sentQueueIds, setSentQueueIds] = useState<string[]>([]);

  const toast = (type: "success" | "error" | "info", msg: string) => {
    if (showToast) showToast(type, msg);
  };

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (typeFilter !== "ALL") qs.set("customerType", typeFilter);
      if (branchFilter !== "ALL") qs.set("preferredBranch", branchFilter);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/customers?${qs.toString()}`);
      const data = await res.json();
      if (data.success) {
        setCustomers(data.customers || []);
        if (data.counts) setCounts(data.counts);
      }
    } catch {
      toast("error", "تعذر تحميل قاعدة العملاء");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      loadCustomers();
    }, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, branchFilter, search]);

  const selectedCustomers = useMemo(
    () => customers.filter((c) => selectedIds.includes(c.id)),
    [customers, selectedIds]
  );

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    const allFilteredIds = customers.map((c) => c.id);
    const allAlreadySelected =
      allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedIds.includes(id));
    if (allAlreadySelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allFilteredIds);
    }
  };

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm({
      name: "",
      phone: "",
      email: "",
      customerType: "MARKETING_LEAD",
      preferredBranch: "",
      vipLevel: "REGULAR",
      followUpNote: "",
      followUpDate: "",
      notes: "",
    });
    setShowFormModal(true);
  };

  const openEditModal = (c: any) => {
    setEditingCustomer(c);
    setForm({
      name: c.name || "",
      phone: c.phone || "",
      email: c.email || "",
      customerType: c.customerType || "SERVICE_CLIENT",
      preferredBranch: c.preferredBranch || "",
      vipLevel: c.vipLevel || "REGULAR",
      followUpNote: c.followUpNote || "",
      followUpDate: c.followUpDate || "",
      notes: c.notes || "",
    });
    setShowFormModal(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.phone.trim()) {
      toast("error", "رقم الهاتف مطلوب");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/customers", {
        method: editingCustomer ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingCustomer
            ? {
                id: editingCustomer.id,
                name: form.name,
                customerType: form.customerType,
                vipLevel: form.vipLevel,
                preferredBranch: form.preferredBranch,
                followUpNote: form.followUpNote,
                followUpDate: form.followUpDate,
                notes: form.notes,
              }
            : {
                ...form,
                addedByName: currentUser?.name || "الإدارة / السيلز",
                source: "MANUAL_CRM",
              }
        ),
      });
      const data = await res.json();
      if (data.success) {
        toast(
          "success",
          editingCustomer
            ? "تم تحديث بيانات العميل وملاحظة المتابعة ✅"
            : data.mergedExisting
            ? "الرقم مسجل مسبقاً — تم تحديث ملاحظات المتابعة بنجاح ✅"
            : "تمت إضافة العميل لقاعدة البيانات بنجاح 👥"
        );
        setShowFormModal(false);
        await loadCustomers();
        onCustomersChanged?.();
      } else {
        toast("error", data.error || "فشل حفظ بيانات العميل");
      }
    } catch {
      toast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async (c: any) => {
    if (!confirm(`هل تريد حذف "${c.name}" من قائمة الدعاية؟`)) return;
    try {
      const res = await fetch(`/api/customers?id=${c.id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        toast("success", "تم حذف العميل من القائمة");
        setSelectedIds((prev) => prev.filter((x) => x !== c.id));
        await loadCustomers();
        onCustomersChanged?.();
      } else {
        toast("error", data.error || "تعذر الحذف");
      }
    } catch {
      toast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleUploadPromoImage = async (file?: File | null) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.success && data.url) {
        setPromoImageUrl(data.url);
        toast("success", "تم رفع صورة العرض بنجاح 🖼️");
      } else {
        toast("error", data.error || "فشل رفع الصورة");
      }
    } catch {
      toast("error", "تعذر رفع الصورة");
    } finally {
      setUploadingImage(false);
    }
  };

  const buildPersonalizedWhatsAppUrl = (c: any) => {
    const waPhone = normalizeWhatsAppPhone(c.phone);
    let text = campaignMessage.replace(/\{name\}/g, c.name || "عميلنا العزيز");
    if (promoImageUrl.trim()) {
      text += `\n\n🖼️ شاهد صورة العرض:\n${promoImageUrl.trim()}`;
    }
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyPhones = async () => {
    const list = selectedCustomers.map((c) => `${c.name} - ${c.phone}`).join("\n");
    try {
      await navigator.clipboard.writeText(list);
      toast("success", `تم نسخ ${selectedCustomers.length} رقم هاتف بنجاح 📋`);
    } catch {
      toast("info", "انسخ الأرقام يدوياً من القائمة");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header + Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white">
            قاعدة بيانات العملاء والتسويق والواتساب المتقدمة
          </h3>
          <p className="text-xs text-slate-400">
            فصل كامل بين (عملاء الخدمات الفعليين) و(عملاء الدعاية والسيلز) مع ملاحظات تنبيه المتابعة وإطلاق حملات واتساب بالصور والعروض 📱
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة عميل / جهة دعاية +</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (selectedIds.length === 0) {
                setSelectedIds(customers.map((c) => c.id));
              }
              setSentQueueIds([]);
              setShowCampaignModal(true);
            }}
            className="px-4 py-2 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-black text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              حملة واتساب وصور {selectedIds.length > 0 ? `(${selectedIds.length} محدد)` : "(تحديد الكل)"}
            </span>
          </button>
        </div>
      </div>

      {/* Segment Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#14141e] border border-white/10">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ALL", label: `الكل (${counts.all})` },
            { id: "SERVICE_CLIENT", label: `عملاء الخدمات ✅ (${counts.serviceClients})` },
            { id: "MARKETING_LEAD", label: `عملاء الدعاية والسيلز 📣 (${counts.marketingLeads})` },
            { id: "FOLLOW_UP", label: `تنبيهات المتابعة 🔔 (${counts.withFollowUp})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                typeFilter === tab.id
                  ? "bg-amber-500 text-slate-950 border-amber-400"
                  : "bg-black/40 text-slate-300 border-white/10 hover:border-amber-500/40"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="bg-black/50 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
          >
            <option value="ALL">كل الفروع</option>
            {branches.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم، الهاتف، أو ملاحظة..."
              className="bg-black/50 border border-white/15 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white outline-none focus:border-amber-500 w-56"
            />
          </div>

          <button
            type="button"
            onClick={loadCustomers}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Multi-Select Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSelectAllFiltered}
            className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {customers.length > 0 && customers.every((c) => selectedIds.includes(c.id)) ? (
              <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Square className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>تحديد كل الظاهرين ({customers.length})</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSelectedIds(
                customers.filter((c) => c.customerType === "MARKETING_LEAD").map((c) => c.id)
              )
            }
            className="px-2.5 py-1 rounded-xl bg-purple-500/15 text-purple-300 border border-purple-500/30 font-bold cursor-pointer"
          >
            تحديد عملاء الدعاية فقط
          </button>

          <button
            type="button"
            onClick={() =>
              setSelectedIds(
                customers.filter((c) => c.customerType !== "MARKETING_LEAD").map((c) => c.id)
              )
            }
            className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold cursor-pointer"
          >
            تحديد عملاء الخدمات فقط
          </button>

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-300 font-bold cursor-pointer"
            >
              إلغاء التحديد ({selectedIds.length})
            </button>
          )}
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPhones}
              className="px-3 py-1 rounded-xl bg-white/10 text-slate-200 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>نسخ الأرقام</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSentQueueIds([]);
                setShowCampaignModal(true);
              }}
              className="px-3 py-1 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>إرسال واتساب للمحددين ({selectedIds.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* Customers Table */}
      <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
        <table className="w-full text-right text-xs">
          <thead>
            <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
              <th className="p-3 w-10">تحديد</th>
              <th className="p-3">العميل</th>
              <th className="p-3">الهاتف</th>
              <th className="p-3">التصنيف في القاعدة</th>
              <th className="p-3">الفرع المفضل</th>
              <th className="p-3">الزيارات / المنصرف</th>
              <th className="p-3">ملاحظة / تنبيه مستقبلي 🔔</th>
              <th className="p-3">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  لا توجد نتائج مطابقة
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const isSelected = selectedIds.includes(c.id);
                const isLead = c.customerType === "MARKETING_LEAD";
                return (
                  <tr
                    key={c.id}
                    className={`transition ${isSelected ? "bg-amber-500/10" : "hover:bg-white/5"}`}
                  >
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(c.id)}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </td>
                    <td className="p-3">
                      <div className="font-black text-white">{c.name}</div>
                      {c.addedByName && (
                        <div className="text-[10px] text-slate-500">أضيف بواسطة: {c.addedByName}</div>
                      )}
                    </td>
                    <td className="p-3 font-mono text-amber-300 font-bold">{c.phone}</td>
                    <td className="p-3">
                      {isLead ? (
                        <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/35 text-[10px] font-black">
                          📣 دعاية / سيلز
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 text-[10px] font-black">
                          ✅ عميل خدمة
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-slate-300">{c.preferredBranch || "غير محدد"}</td>
                    <td className="p-3 font-mono">
                      <span className="text-white font-bold">{c.totalVisits || 0} زيارة</span> •{" "}
                      <span className="text-amber-400 font-black">{c.totalSpent || 0} ج</span>
                    </td>
                    <td className="p-3 max-w-xs">
                      {c.followUpNote ? (
                        <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px]">
                          <div className="font-bold flex items-center gap-1">
                            <BellRing className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>{c.followUpNote}</span>
                          </div>
                          {c.followUpDate && (
                            <div className="text-[10px] text-amber-400 font-mono mt-0.5">
                              موعد التذكير: {c.followUpDate}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`https://wa.me/${normalizeWhatsAppPhone(c.phone)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300"
                          title="مراسلة واتساب مباشرة"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 cursor-pointer"
                          title="تعديل وإضافة ملاحظة تنبيه"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        {isLead && (c._count?.bookings || 0) === 0 && (c._count?.tickets || 0) === 0 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomer(c)}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ADD / EDIT CUSTOMER & FOLLOW-UP MODAL */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#14141e] border border-amber-500/40 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-black text-amber-300">
                {editingCustomer ? `تحديث بيانات: ${editingCustomer.name}` : "إضافة عميل / جهة دعاية جديدة"}
              </h4>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">اسم العميل</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="مثال: أ. كريم محمد"
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">رقم الموبايل *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingCustomer)}
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="01XXXXXXXXX"
                    className="w-full bg-black/60 border border-amber-500/40 rounded-xl px-3 py-2 text-xs font-mono text-amber-300 outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">التصنيف</label>
                  <select
                    value={form.customerType}
                    onChange={(e) => setForm((f) => ({ ...f, customerType: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="MARKETING_LEAD">📣 عميل دعاية وسيلز (محتمل)</option>
                    <option value="SERVICE_CLIENT">✅ عميل خدمات فعلي</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">الفرع المهتم به</label>
                  <select
                    value={form.preferredBranch}
                    onChange={(e) => setForm((f) => ({ ...f, preferredBranch: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="">غير محدد</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <BellRing className="w-4 h-4" />
                  <span>ملاحظة للتنبيه والمتابعة مستقبلاً</span>
                </div>
                <textarea
                  rows={2}
                  value={form.followUpNote}
                  onChange={(e) => setForm((f) => ({ ...f, followUpNote: e.target.value }))}
                  placeholder="مثال: مهتم بعرض الحمام المغربي / طلب نتواصل معاه أول الشهر لعرض العرسان..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <div>
                  <label className="text-[10px] text-amber-200 block mb-1">تاريخ المتابعة المقترح</label>
                  <input
                    type="date"
                    value={form.followUpDate}
                    onChange={(e) => setForm((f) => ({ ...f, followUpDate: e.target.value }))}
                    className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">ملاحظات عامة</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="أي تفاصيل إضافية..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                {saving ? "جاري الحفظ..." : editingCustomer ? "💾 حفظ التحديث" : "✅ إضافة لقاعدة العملاء"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* WHATSAPP PROMO CAMPAIGN MODAL */}
      {showCampaignModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-[#14141e] border border-emerald-500/40 p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h4 className="text-base font-black text-emerald-300 flex items-center gap-2">
                  <Send className="w-5 h-5" />
                  <span>حملة عروض ورسائل واتساب ({selectedCustomers.length} عميل محدد)</span>
                </h4>
                <p className="text-[11px] text-slate-400">
                  صمّم الرسالة أو اختَر عرضاً جاهزاً وارفع صورة العرض، ثم اضغط إرسال لكل عميل في القائمة بالتتابع مع تتبّع المرسل إليهم
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCampaignModal(false)}
                className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick pick from existing Salon Offers */}
            {offers.length > 0 && (
              <div>
                <label className="text-[11px] font-bold text-amber-300 block mb-1">
                  ⚡ تعبئة تلقائية من العروض المسجلة بالموقع:
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const of = offers.find((x) => x.id === e.target.value);
                    if (!of) return;
                    setCampaignMessage(
                      `أهلاً بك يا {name} في مجموعة الباشا VIP 👑\n🔥 عرض: ${of.titleAr}\n💰 بسعر ${of.discountedPrice} ج.م بدلاً من ${of.originalPrice} ج.م\n${
                        of.promoCode ? `🎟️ كود العرض: ${of.promoCode}\n` : ""
                      }احجز موعدك الآن عبر رسائلنا أو أونلاين ✨`
                    );
                    if (of.image) setPromoImageUrl(of.image);
                  }}
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="">— اختر عرضاً جاهزاً لتعبئة النص والصورة —</option>
                  {offers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.titleAr} ({o.discountedPrice} ج.م)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  نص رسالة العرض (اكتب <span className="font-mono text-amber-300">{"{name}"}</span> ليظهر اسم العميل تلقائياً)
                </label>
                <textarea
                  rows={5}
                  value={campaignMessage}
                  onChange={(e) => setCampaignMessage(e.target.value)}
                  className="w-full bg-black/60 border border-white/15 rounded-2xl p-3 text-xs text-white outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-300 block">
                  صورة العرض الترويجي (اختياري)
                </label>
                <div className="flex items-center gap-2">
                  <label className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-black cursor-pointer flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4" />
                    <span>{uploadingImage ? "جاري الرفع..." : "رفع صورة للعرض 📤"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadPromoImage(e.target.files?.[0])}
                    />
                  </label>
                  {promoImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPromoImageUrl("")}
                      className="text-[11px] text-rose-400 underline cursor-pointer"
                    >
                      إزالة الصورة
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={promoImageUrl}
                  onChange={(e) => setPromoImageUrl(e.target.value)}
                  placeholder="أو الصق رابط الصورة مباشرة هنا..."
                  className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-200 outline-none"
                />
                {promoImageUrl && (
                  <img
                    src={promoImageUrl}
                    alt="Promo"
                    className="h-24 rounded-xl border border-white/10 object-cover"
                  />
                )}
              </div>
            </div>

            {/* Per-customer Send Queue */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-white">
                  قائمة الإرسال ({sentQueueIds.length} / {selectedCustomers.length} تم إرسالهم)
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {selectedCustomers.map((c) => {
                  const isSent = sentQueueIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs ${
                        isSent
                          ? "bg-emerald-500/10 border-emerald-500/35"
                          : "bg-black/40 border-white/10"
                      }`}
                    >
                      <div>
                        <span className="font-black text-white">{c.name}</span>{" "}
                        <span className="font-mono text-amber-300 text-[11px]">({c.phone})</span>
                        {c.followUpNote && (
                          <span className="mr-2 text-[10px] text-amber-200">• {c.followUpNote}</span>
                        )}
                      </div>
                      <a
                        href={buildPersonalizedWhatsAppUrl(c)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() =>
                          setSentQueueIds((prev) => (prev.includes(c.id) ? prev : [...prev, c.id]))
                        }
                        className={`px-3 py-1.5 rounded-xl font-black text-[11px] flex items-center gap-1 ${
                          isSent
                            ? "bg-emerald-600/30 text-emerald-200 border border-emerald-500/40"
                            : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        }`}
                      >
                        {isSent ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تم فتح واتساب ✓</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>إرسال واتساب</span>
                          </>
                        )}
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
