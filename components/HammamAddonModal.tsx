"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Coffee, Plus, Scissors, ShoppingBag, Sparkles, X, CheckCircle2, Link2 } from "lucide-react";

interface HammamAddonModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
  currentUser: any;
  parentTickets: any[]; // Recent paid/prepaid checks to link against
  initialParentTicket?: any | null;
  services: any[];
  products: any[];
  onAddonCreated: (ticket: any) => void;
  onError: (msg: string) => void;
}

export default function HammamAddonModal({
  isOpen,
  onClose,
  branchId,
  currentUser,
  parentTickets,
  initialParentTicket,
  services,
  products,
  onAddonCreated,
  onError,
}: HammamAddonModalProps) {
  const [selectedParentId, setSelectedParentId] = useState<string>("");
  const [customCustomerName, setCustomCustomerName] = useState<string>("");
  const [tab, setTab] = useState<"BUFFET" | "SERVICES" | "RETAIL">("BUFFET");
  const [buffetItems, setBuffetItems] = useState<any[]>([]);
  const [pickedServices, setPickedServices] = useState<any[]>([]);
  const [pickedBuffet, setPickedBuffet] = useState<any[]>([]);
  const [pickedProducts, setPickedProducts] = useState<any[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialParentTicket?.id) {
      setSelectedParentId(initialParentTicket.id);
      setCustomCustomerName(initialParentTicket.customerName || "");
    } else if (parentTickets[0]?.id) {
      setSelectedParentId(parentTickets[0].id);
      setCustomCustomerName(parentTickets[0].customerName || "");
    } else {
      setSelectedParentId("");
      setCustomCustomerName("");
    }
    setPickedServices([]);
    setPickedBuffet([]);
    setPickedProducts([]);
    setNotes("");

    fetch(`/api/buffet?branchId=${encodeURIComponent(branchId || "")}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.items) {
          setBuffetItems(
            d.items.filter(
              (it: any) =>
                it.isActive !== false &&
                (it.branchScope === "ALL" || it.branchScope === "HAMMAM")
            )
          );
        }
      })
      .catch(() => {});
  }, [isOpen, initialParentTicket, parentTickets, branchId]);

  const activeParent = useMemo(
    () => parentTickets.find((t) => t.id === selectedParentId) || null,
    [parentTickets, selectedParentId]
  );

  if (!isOpen) return null;

  const toggleService = (srv: any) => {
    setPickedServices((prev) =>
      prev.some((x) => x.id === srv.id)
        ? prev.filter((x) => x.id !== srv.id)
        : [
            ...prev,
            {
              id: srv.id,
              nameAr: srv.nameAr,
              price: Number(srv.price || 0),
              addedBy: "CASHIER",
            },
          ]
    );
  };

  const addBuffetItem = (it: any) => {
    const unitPrice = Number(it.hammamPrice || it.daknPrice || 0);
    setPickedBuffet((prev) => {
      const idx = prev.findIndex((x) => x.id === it.id);
      if (idx >= 0) {
        return prev.map((x, i) =>
          i === idx
            ? { ...x, qty: x.qty + 1, total: (x.qty + 1) * x.price }
            : x
        );
      }
      return [
        ...prev,
        {
          id: it.id,
          nameAr: it.nameAr,
          category: it.category,
          costPrice: Number(it.costPrice || 0),
          price: unitPrice,
          qty: 1,
          total: unitPrice,
          isBuffet: true,
        },
      ];
    });
  };

  const addProductItem = (prod: any) => {
    const unitPrice = Number(prod.price || 0);
    setPickedProducts((prev) => {
      const idx = prev.findIndex((x) => x.id === prod.id);
      if (idx >= 0) {
        return prev.map((x, i) =>
          i === idx
            ? { ...x, qty: x.qty + 1, total: (x.qty + 1) * x.price }
            : x
        );
      }
      return [
        ...prev,
        {
          id: prod.id,
          nameAr: prod.nameAr,
          price: unitPrice,
          qty: 1,
          total: unitPrice,
        },
      ];
    });
  };

  const grandTotal =
    pickedServices.reduce((s, x) => s + Number(x.price || 0), 0) +
    pickedBuffet.reduce((s, x) => s + Number(x.total || 0), 0) +
    pickedProducts.reduce((s, x) => s + Number(x.total || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pickedServices.length === 0 && pickedBuffet.length === 0 && pickedProducts.length === 0) {
      onError("يرجى اختيار مشروب أو خدمة إضافية أو غرض حمام واحد على الأقل");
      return;
    }

    const finalCustName =
      customCustomerName.trim() || activeParent?.customerName || "عميلة حمام الباشا VIP";

    setSubmitting(true);
    try {
      const retailLines = [
        ...pickedBuffet.map((b) => ({
          id: b.id,
          nameAr: `☕ ${b.nameAr}`,
          price: b.price,
          qty: b.qty,
          total: b.total,
          isBuffet: true,
          category: b.category,
        })),
        ...pickedProducts,
      ];

      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          specialistId: activeParent?.specialistId || null,
          customerId: activeParent?.customerId || null,
          customerName: finalCustName,
          customerPhone: activeParent?.customerPhone || null,
          parentTicketId: activeParent?.id || null,
          parentTicketNumber: activeParent?.ticketNumber || null,
          isSupplementaryAddon: true,
          initialServices: pickedServices,
          initialRetailItems: retailLines,
          buffetOrderItems: pickedBuffet,
          recordedByName: currentUser?.name || "كاشير حمام الباشا",
          notes: notes.trim()
            ? `${notes.trim()}${activeParent ? ` • تابع لشيك #${activeParent.ticketNumber}` : ""}`
            : activeParent
            ? `🔗 شيك إضافي تابع للعميلة (${finalCustName}) — أوردر/شيك #${activeParent.ticketNumber}`
            : `🔗 شيك إضافي للعميلة (${finalCustName})`,
        }),
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        onAddonCreated(data.ticket);
        onClose();
      } else {
        onError(data.error || "تعذر إنشاء الشيك الإضافي");
      }
    } catch {
      onError("تعذر الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-2xl my-auto bg-[#12121a] border-2 border-purple-500/50 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
          <div>
            <h3 className="text-base font-black text-purple-300 flex items-center gap-2">
              <Link2 className="w-5 h-5" />
              <span>إصدار شيك إضافي مرتبط بشيك / عميلة (حمام الباشا) 🔗</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              لإضافة مشروبات أو بشكير أو خدمات إضافية طلبتها العميلة أثناء الخدمة وربطها برقم الشيك الأساسي
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto pr-1 space-y-3.5 text-xs flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-2xl bg-purple-500/10 border border-purple-500/30">
            <div>
              <label className="font-bold text-purple-200 block mb-1">
                الشيك / الأوردر الأساسي للعميلة:
              </label>
              <select
                value={selectedParentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedParentId(id);
                  const found = parentTickets.find((t) => t.id === id);
                  if (found) setCustomCustomerName(found.customerName || "");
                }}
                className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
              >
                <option value="">— ربط يدوي باسم العميلة بدون شيك —</option>
                {parentTickets.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    #{pt.ticketNumber} — {pt.customerName} ({pt.specialist?.name || "بالخدمة"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold text-purple-200 block mb-1">اسم العميلة على الشيك الإضافي:</label>
              <input
                type="text"
                value={customCustomerName}
                onChange={(e) => setCustomCustomerName(e.target.value)}
                placeholder="مثال: مدام سارة"
                className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
              />
            </div>
          </div>

          {/* Item Source Tabs */}
          <div className="grid grid-cols-3 gap-2 bg-black/50 p-1 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => setTab("BUFFET")}
              className={`py-2 px-2 rounded-xl font-black flex items-center justify-center gap-1 cursor-pointer ${
                tab === "BUFFET" ? "bg-amber-500 text-slate-950" : "text-slate-300"
              }`}
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>مشروبات وبشكير ({pickedBuffet.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("SERVICES")}
              className={`py-2 px-2 rounded-xl font-black flex items-center justify-center gap-1 cursor-pointer ${
                tab === "SERVICES" ? "bg-rose-500 text-white" : "text-slate-300"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>خدمات إضافية ({pickedServices.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("RETAIL")}
              className={`py-2 px-2 rounded-xl font-black flex items-center justify-center gap-1 cursor-pointer ${
                tab === "RETAIL" ? "bg-emerald-500 text-slate-950" : "text-slate-300"
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>منتجات ({pickedProducts.length})</span>
            </button>
          </div>

          {tab === "BUFFET" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
              {buffetItems.map((it) => {
                const count = pickedBuffet.find((x) => x.id === it.id)?.qty || 0;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => addBuffetItem(it)}
                    className={`p-2.5 rounded-xl border text-right cursor-pointer transition ${
                      count > 0
                        ? "bg-amber-500/20 border-amber-400"
                        : "bg-black/40 border-white/10 hover:border-amber-500/40"
                    }`}
                  >
                    <div className="font-black text-white text-[11px] line-clamp-2">{it.nameAr}</div>
                    <div className="flex justify-between items-center mt-1 font-mono">
                      <span className="text-amber-300 font-black">{it.hammamPrice} ج</span>
                      {count > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black">
                          ×{count}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "SERVICES" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {services.map((srv) => {
                const picked = pickedServices.some((x) => x.id === srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleService(srv)}
                    className={`p-2 rounded-xl border text-right flex items-center justify-between gap-2 cursor-pointer ${
                      picked
                        ? "bg-rose-500/20 border-rose-400 text-rose-200 font-bold"
                        : "bg-black/40 border-white/10 text-slate-300"
                    }`}
                  >
                    <span className="truncate">{srv.nameAr}</span>
                    <span className="font-mono text-amber-300 shrink-0">{srv.price} ج</span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "RETAIL" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
              {products.map((prod) => {
                const count = pickedProducts.find((x) => x.id === prod.id)?.qty || 0;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => addProductItem(prod)}
                    className={`p-2.5 rounded-xl border text-right cursor-pointer ${
                      count > 0
                        ? "bg-emerald-500/20 border-emerald-400"
                        : "bg-black/40 border-white/10"
                    }`}
                  >
                    <div className="font-black text-white text-[11px] truncate">{prod.nameAr}</div>
                    <div className="flex justify-between items-center mt-1 font-mono">
                      <span className="text-emerald-300 font-black">{prod.price} ج</span>
                      {count > 0 && <span className="text-white font-black">×{count}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <label className="text-slate-300 font-bold block mb-1">ملاحظة الربط / المختصة المُبلِّغة:</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: إبلاغ كابتن مروة — بشكير إضافي + 2 شاي"
              className="w-full bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-white outline-none"
            />
          </div>

          <div className="p-3 rounded-2xl bg-black/60 border border-white/10 flex items-center justify-between font-black">
            <span className="text-slate-300">إجمالي الشيك الإضافي للتحصيل:</span>
            <span className="text-lg font-mono text-amber-300">{grandTotal.toLocaleString()} ج.م</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-purple-500 hover:bg-purple-400 text-white font-black text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submitting
                ? "جاري إنشاء الشيك الإضافي..."
                : `✅ إصدار شيك إضافي (${grandTotal} ج.م)${activeParent ? ` تابع لشيك #${activeParent.ticketNumber}` : ""}`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
