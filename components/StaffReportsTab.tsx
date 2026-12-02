"use client";

import React, { useEffect, useState } from "react";
import {
  FileText,
  Users,
  Calendar,
  Scissors,
  Clock,
  Tag,
  RefreshCw,
  Printer,
  ChevronDown,
  ChevronUp,
  Search,
  CheckCircle2,
} from "lucide-react";

interface StaffReportsTabProps {
  activeBranchId: string;
  branches: any[];
  currentUser: any;
  isOwnerOrGM: boolean;
}

export default function StaffReportsTab({
  activeBranchId,
  branches,
  currentUser,
  isOwnerOrGM,
}: StaffReportsTabProps) {
  const cairoToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  const [startDate, setStartDate] = useState<string>(cairoToday);
  const [endDate, setEndDate] = useState<string>(cairoToday);
  const [branchFilter, setBranchFilter] = useState<string>(activeBranchId || "ALL");
  const [personType, setPersonType] = useState<string>("ALL");
  const [personId, setPersonId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [subView, setSubView] = useState<"STAFF" | "SALES" | "DISCOUNTS">("STAFF");

  const [loading, setLoading] = useState<boolean>(true);
  const [reportData, setReportData] = useState<any>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setBranchFilter(activeBranchId || "ALL");
  }, [activeBranchId]);

  const loadReports = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        startDate,
        endDate,
        branchId: branchFilter || "ALL",
        personType,
        personId,
      });
      const res = await fetch(`/api/reports?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setReportData(data);
      }
    } catch (e) {
      console.error("Failed to load reports:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [startDate, endDate, branchFilter, personType, personId]);

  const allStaff: any[] = reportData?.staffReports || [];
  const salesList: any[] = reportData?.salesReport || [];
  const discountsList: any[] = reportData?.discountsReport?.discountedTickets || [];
  const summary = reportData?.summary || {
    totalTickets: 0,
    totalRevenue: 0,
    totalDiscounts: 0,
    totalBookings: 0,
    attendanceCount: 0,
  };

  const visibleStaff = allStaff.filter((st) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      st.name?.toLowerCase().includes(q) ||
      st.roleLabel?.toLowerCase().includes(q) ||
      st.branchName?.toLowerCase().includes(q)
    );
  });

  const handleSetYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
    setStartDate(yStr);
    setEndDate(yStr);
  };

  const handleSetToday = () => {
    setStartDate(cairoToday);
    setEndDate(cairoToday);
  };

  const handleSetWeek = () => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    const wStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
    setStartDate(wStr);
    setEndDate(cairoToday);
  };

  return (
    <div className="space-y-6 animate-fade-in text-xs" dir="rtl">
      {/* Header & Controls */}
      <div className="p-5 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-400" />
              <span>مركز التقارير التفصيلية للمختصين وطقم السيلز والموظفين 📈</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              متابعة فردية دقيقة لأي يوم أو فترة: الشغل المنجز، الحسابات والعمولات، الحجوزات، البصمة (حضور/انصراف)، وتقرير الخصومات المعتمدة
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadReports}
              className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-amber-300 font-bold flex items-center gap-1.5 border border-white/10 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة التقرير 🖨️</span>
            </button>
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-white/10">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 block">من تاريخ:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 block">إلى تاريخ:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 block">اختصار الفترة:</label>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={handleSetToday}
                className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-amber-300 font-bold border border-white/10 cursor-pointer"
              >
                اليوم
              </button>
              <button
                type="button"
                onClick={handleSetYesterday}
                className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-slate-300 font-bold border border-white/10 cursor-pointer"
              >
                أمس
              </button>
              <button
                type="button"
                onClick={handleSetWeek}
                className="flex-1 py-2 px-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-slate-300 font-bold border border-white/10 cursor-pointer"
              >
                7 أيام
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 block">الفرع:</label>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
            >
              {(isOwnerOrGM || currentUser?.role === "operations_manager") && (
                <option value="ALL">جميع الفروع</option>
              )}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 block">تصنيف الطاقم:</label>
            <select
              value={personType}
              onChange={(e) => {
                setPersonType(e.target.value);
                setPersonId("ALL");
              }}
              className="w-full py-2 px-2.5 rounded-xl bg-black/60 border border-white/10 text-amber-300 font-bold"
            >
              <option value="ALL">كل العاملين والمختصين</option>
              <option value="SPECIALIST">المختصين والمانيكير ✂️</option>
              <option value="SALES">طقم السيلز والحجوزات 📅</option>
              <option value="CASHIER">الكاشير 💳</option>
              <option value="BUFFET">البوفيه وضيافة ☕</option>
              <option value="MANAGER">المديرين 👔</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 block">بحث باسم شخص:</label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="مستر سعيد / سيلز / سجى..."
                className="w-full py-2 pr-8 pl-2.5 rounded-xl bg-black/60 border border-white/10 text-white"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-[#14141e] border border-white/10">
          <span className="text-[11px] text-slate-400 block">إجمالي الفواتير</span>
          <strong className="text-xl font-mono font-black text-white">{summary.totalTickets}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-[#14141e] border border-emerald-500/30">
          <span className="text-[11px] text-emerald-300 block">إجمالي الإيراد</span>
          <strong className="text-xl font-mono font-black text-emerald-400">
            {Number(summary.totalRevenue || 0).toLocaleString()} ج.م
          </strong>
        </div>
        <div className="p-4 rounded-2xl bg-[#14141e] border border-rose-500/30">
          <span className="text-[11px] text-rose-300 block">إجمالي الخصومات المعتمدة</span>
          <strong className="text-xl font-mono font-black text-rose-400">
            -{Number(summary.totalDiscounts || 0).toLocaleString()} ج.م
          </strong>
        </div>
        <div className="p-4 rounded-2xl bg-[#14141e] border border-amber-500/30">
          <span className="text-[11px] text-amber-300 block">الحجوزات المسجلة</span>
          <strong className="text-xl font-mono font-black text-amber-400">{summary.totalBookings}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-[#14141e] border border-sky-500/30">
          <span className="text-[11px] text-sky-300 block">سجلات البصمة</span>
          <strong className="text-xl font-mono font-black text-sky-400">{summary.attendanceCount}</strong>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "STAFF", label: `التقرير الفردي للمختصين والعاملين (${visibleStaff.length})`, icon: Scissors },
          { id: "SALES", label: `تقرير أداء طقم السيلز (${salesList.length})`, icon: Calendar },
          { id: "DISCOUNTS", label: `سجل الخصومات وتقفيل اليومية (${discountsList.length})`, icon: Tag },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id as any)}
              className={`py-2 px-4 rounded-2xl font-black text-xs flex items-center gap-2 transition cursor-pointer ${
                subView === tab.id
                  ? "bg-amber-500 text-slate-950 shadow-lg"
                  : "bg-[#14141e] text-slate-300 border border-white/10 hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUBVIEW 1: INDIVIDUAL STAFF & SPECIALIST DAILY REPORT */}
      {subView === "STAFF" && (
        <div className="space-y-3">
          {visibleStaff.length === 0 ? (
            <div className="p-10 rounded-3xl bg-[#14141e] border border-white/10 text-center text-slate-400 font-bold">
              لا توجد بيانات مطابقة للفلتر المحدد
            </div>
          ) : (
            visibleStaff.map((st) => {
              const isOpen = expandedId === st.id;
              return (
                <div
                  key={st.id}
                  className="rounded-3xl bg-[#14141e] border border-white/10 overflow-hidden shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : st.id)}
                    className="w-full p-4 flex flex-wrap items-center justify-between gap-3 text-right hover:bg-white/[0.03] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-300 flex items-center justify-center font-black">
                        {st.chairNumber ? `#${st.chairNumber}` : "👤"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-black text-sm text-white">{st.name}</h4>
                          <span className="py-0.5 px-2 rounded-full bg-white/10 text-amber-300 text-[10px] font-bold">
                            {st.roleLabel}
                          </span>
                          <span className="text-[11px] text-slate-400">{st.branchName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-1">
                          <span>تذاكر/فواتير: <strong className="text-white">{st.ticketsCount}</strong></span>
                          <span>شغل/تحصيل: <strong className="text-emerald-400 font-mono">{st.servicesRevenue} ج</strong></span>
                          {st.personType === "SPECIALIST" && (
                            <>
                              <span>عمولة: <strong className="text-amber-300 font-mono">{st.commissions} ج</strong></span>
                              <span>سلف: <strong className="text-rose-300 font-mono">-{st.advances} ج</strong></span>
                              <span>صافي الفترة: <strong className="text-emerald-300 font-mono">{st.netPeriodBalance} ج</strong></span>
                            </>
                          )}
                          {st.bookingsCount > 0 && (
                            <span>حجوزات: <strong className="text-sky-300">{st.bookingsCount}</strong></span>
                          )}
                          <span>
                            البصمة:{" "}
                            {st.attendance?.length > 0 ? (
                              <strong className="text-emerald-400">حاضر ({st.attendance.length} سجل) ✅</strong>
                            ) : (
                              <strong className="text-slate-500">لا يوجد سجل</strong>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                      <span>{isOpen ? "إخفاء التفاصيل" : "عرض التفاصيل والحساب والبصمة"}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="p-4 pt-0 border-t border-white/10 space-y-4 bg-black/30">
                      {/* Attendance Check-in / Check-out Records */}
                      <div className="space-y-1.5 pt-3">
                        <h5 className="font-black text-sky-300 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>سجل الحضور والانصراف ({startDate} → {endDate}):</span>
                        </h5>
                        {st.attendance?.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {st.attendance.map((att: any) => (
                              <div key={att.id} className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] space-y-1">
                                <div className="flex justify-between font-bold text-white">
                                  <span className="font-mono">{att.date}</span>
                                  <span className="text-emerald-400">{att.status}</span>
                                </div>
                                <div className="text-slate-300 font-mono text-[10px]">
                                  حضور: {att.checkInTime ? new Date(att.checkInTime).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "-"} • انصراف:{" "}
                                  {att.checkOutTime ? new Date(att.checkOutTime).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : "ما زال بالعمل"}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-slate-500 text-[11px]">لم يتم تسجيل بصمة حضور في هذه الفترة.</p>
                        )}
                      </div>

                      {/* Financial Ledger Breakdown (for Specialists) */}
                      {st.personType === "SPECIALIST" && (
                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                          <div className="p-2 rounded-xl bg-white/5">
                            <span className="text-slate-400 block">عمولة خدمات</span>
                            <strong className="text-emerald-400 font-mono">+{st.commissions} ج</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-white/5">
                            <span className="text-slate-400 block">إكراميات</span>
                            <strong className="text-sky-300 font-mono">+{st.tips} ج</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-white/5">
                            <span className="text-slate-400 block">مكافآت</span>
                            <strong className="text-emerald-300 font-mono">+{st.bonuses} ج</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-white/5">
                            <span className="text-slate-400 block">سلف</span>
                            <strong className="text-rose-300 font-mono">-{st.advances} ج</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-white/5">
                            <span className="text-slate-400 block">خصومات</span>
                            <strong className="text-rose-400 font-mono">-{st.deductions} ج</strong>
                          </div>
                          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30">
                            <span className="text-amber-300 block">صافي الحساب</span>
                            <strong className="text-amber-300 font-mono font-black">{st.netPeriodBalance} ج</strong>
                          </div>
                        </div>
                      )}

                      {/* Completed Tickets Detail */}
                      <div className="space-y-1.5">
                        <h5 className="font-black text-amber-300">
                          🧾 تفاصيل الفواتير والخدمات ({st.tickets?.length || 0}):
                        </h5>
                        {st.tickets?.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-white/10">
                            <table className="w-full text-right text-[11px]">
                              <thead className="bg-black/50 text-slate-400">
                                <tr>
                                  <th className="p-2">التذكرة</th>
                                  <th className="p-2">العميل</th>
                                  <th className="p-2">الخدمات / الأصناف</th>
                                  <th className="p-2">الخصم</th>
                                  <th className="p-2">الصافي</th>
                                  <th className="p-2">الوقت</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {st.tickets.map((tk: any) => {
                                  let srvs: any[] = [];
                                  try {
                                    srvs = typeof tk.services === "string" ? JSON.parse(tk.services) : tk.services || [];
                                  } catch {}
                                  return (
                                    <tr key={tk.id}>
                                      <td className="p-2 font-mono text-amber-400 font-bold">#{tk.ticketNumber}</td>
                                      <td className="p-2 text-white font-bold">{tk.customerName}</td>
                                      <td className="p-2 text-slate-300">
                                        {srvs.map((x: any) => x.nameAr).join("، ") || "منتجات بيع مباشر"}
                                      </td>
                                      <td className="p-2 font-mono text-rose-300">
                                        {tk.discount > 0 ? `-${tk.discount} ج (${tk.discountApprovedBy || ""})` : "-"}
                                      </td>
                                      <td className="p-2 font-mono font-black text-emerald-400">{tk.finalAmount} ج</td>
                                      <td className="p-2 font-mono text-slate-400">
                                        {new Date(tk.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-slate-500 text-[11px]">لا توجد فواتير مسجلة في هذه الفترة.</p>
                        )}
                      </div>

                      {/* Sales Bookings List if applicable */}
                      {st.bookings?.length > 0 && (
                        <div className="space-y-1.5">
                          <h5 className="font-black text-emerald-300">
                            📅 الحجوزات المسجلة بمعرفته ({st.bookings.length}):
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {st.bookings.map((bk: any) => (
                              <div key={bk.id} className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex justify-between">
                                <div>
                                  <strong className="text-amber-300 font-mono">#{bk.bookingNumber}</strong> •{" "}
                                  <strong className="text-white">{bk.customerName}</strong>
                                  <span className="block text-[10px] text-slate-400">
                                    {bk.branchName} • {bk.bookingDate} {bk.timeSlot}
                                  </span>
                                </div>
                                <span className="font-mono font-bold text-emerald-400">{bk.totalAmount} ج</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUBVIEW 2: SALES TEAM PERFORMANCE REPORT */}
      {subView === "SALES" && (
        <div className="space-y-4">
          {salesList.length === 0 ? (
            <div className="p-10 rounded-3xl bg-[#14141e] border border-white/10 text-center text-slate-400 font-bold">
              لا توجد حجوزات مسجلة عبر طقم السيلز في هذه الفترة
            </div>
          ) : (
            salesList.map((sl) => (
              <div key={sl.userId} className="p-4 rounded-3xl bg-[#14141e] border border-emerald-500/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-black text-sm text-white">{sl.userName}</h4>
                    <span className="text-[11px] text-emerald-300 font-bold">{sl.role}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                    <span className="py-1 px-2.5 rounded-xl bg-white/10 text-white">الإجمالي: {sl.totalBookings} حجز</span>
                    <span className="py-1 px-2.5 rounded-xl bg-emerald-500/15 text-emerald-300">مؤكد: {sl.confirmedCount}</span>
                    <span className="py-1 px-2.5 rounded-xl bg-sky-500/15 text-sky-300">مكتمل: {sl.completedCount}</span>
                    <span className="py-1 px-2.5 rounded-xl bg-rose-500/15 text-rose-300">ملغي/لم يحضر: {sl.cancelledCount}</span>
                    <span className="py-1 px-2.5 rounded-xl bg-amber-500/15 text-amber-300 font-mono">
                      القيمة: {sl.totalAmount} ج
                    </span>
                  </div>
                </div>

                {sl.bookings?.length > 0 && (
                  <div className="overflow-x-auto rounded-2xl border border-white/10">
                    <table className="w-full text-right text-[11px]">
                      <thead className="bg-black/50 text-slate-400">
                        <tr>
                          <th className="p-2.5">رقم الحجز</th>
                          <th className="p-2.5">العميل</th>
                          <th className="p-2.5">الفرع</th>
                          <th className="p-2.5">المتخصص</th>
                          <th className="p-2.5">موعد الحجز</th>
                          <th className="p-2.5">الحالة</th>
                          <th className="p-2.5">القيمة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {sl.bookings.map((bk: any) => (
                          <tr key={bk.id}>
                            <td className="p-2.5 font-mono text-amber-400 font-bold">#{bk.bookingNumber}</td>
                            <td className="p-2.5 text-white font-bold">
                              {bk.customerName}{" "}
                              <span className="text-[10px] text-slate-400 font-mono">{bk.customerPhone}</span>
                            </td>
                            <td className="p-2.5 text-slate-300">{bk.branchName}</td>
                            <td className="p-2.5 text-amber-300">{bk.specialistName}</td>
                            <td className="p-2.5 font-mono text-slate-200">{bk.bookingDate} • {bk.timeSlot}</td>
                            <td className="p-2.5 font-bold">{bk.status}</td>
                            <td className="p-2.5 font-mono font-bold text-emerald-400">{bk.totalAmount} ج</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* SUBVIEW 3: END-OF-DAY DISCOUNTS AUDIT REPORT */}
      {subView === "DISCOUNTS" && (
        <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
          <table className="w-full text-right text-xs">
            <thead className="bg-black/40 text-slate-400 border-b border-white/10">
              <tr>
                <th className="p-3">الفاتورة</th>
                <th className="p-3">الفرع</th>
                <th className="p-3">الكاشير</th>
                <th className="p-3">العميل</th>
                <th className="p-3">المبلغ الأصلي</th>
                <th className="p-3">نسبة وقيمة الخصم</th>
                <th className="p-3">كود الفرع</th>
                <th className="p-3">الموافق عليه من الإدارة</th>
                <th className="p-3">الصافي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {discountsList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500 font-bold">
                    لا توجد خصومات مسجلة في هذه الفترة
                  </td>
                </tr>
              ) : (
                discountsList.map((d) => (
                  <tr key={d.id} className="hover:bg-white/5">
                    <td className="p-3 font-mono font-bold text-amber-400">#{d.ticketNumber}</td>
                    <td className="p-3 text-slate-300">{d.branchName}</td>
                    <td className="p-3 text-white font-bold">{d.cashierName}</td>
                    <td className="p-3 text-slate-200">{d.customerName}</td>
                    <td className="p-3 font-mono">{d.originalAmount} ج</td>
                    <td className="p-3 font-mono font-black text-rose-400">
                      {d.discountPercent ? `${d.discountPercent}% ` : ""}(-{d.discountAmount} ج)
                    </td>
                    <td className="p-3 font-mono text-sky-300">{d.discountCodeUsed}</td>
                    <td className="p-3 font-bold text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{d.discountApprovedBy}</span>
                    </td>
                    <td className="p-3 font-mono font-black text-white">{d.finalAmount} ج</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
