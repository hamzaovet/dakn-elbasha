import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendPushNotifications } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");
    const status = searchParams.get("status");
    const ticketId = searchParams.get("ticketId");
    const date = searchParams.get("date");

    const where: any = {};
    if (branchId && branchId !== "ALL") where.branchId = branchId;
    if (status) where.status = status;
    if (ticketId) where.ticketId = ticketId;
    if (date) {
      const start = new Date(`${date}T00:00:00.000Z`);
      const end = new Date(`${date}T23:59:59.999Z`);
      start.setHours(start.getHours() - 3); // Cairo UTC+2/3 buffer
      end.setHours(end.getHours() + 3);
      where.createdAt = { gte: start, lte: end };
    }

    const requests = await prisma.discountRequest.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ success: true, requests });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { ticketId, branchId, cashierId, cashierName, requestedPercent, discountCode } = body;

    const pct = Number(requestedPercent);
    if (!ticketId || !branchId || ![10, 20, 30].includes(pct)) {
      return NextResponse.json(
        { success: false, error: "يجب اختيار نسبة خصم صحيحة (10% أو 20% أو 30%)" },
        { status: 400 }
      );
    }

    const codeInput = (discountCode || "").trim().toUpperCase();
    if (!codeInput) {
      return NextResponse.json(
        { success: false, error: "كود الخصم الخاص بالفرع مطلوب قبل إرسال الطلب" },
        { status: 400 }
      );
    }

    const [branch, ticket] = await Promise.all([
      prisma.branch.findUnique({ where: { id: branchId } }),
      prisma.ticket.findUnique({
        where: { id: ticketId },
        include: { specialist: { select: { name: true } } },
      }),
    ]);

    if (!branch) {
      return NextResponse.json({ success: false, error: "الفرع غير موجود" }, { status: 404 });
    }
    if (!ticket) {
      return NextResponse.json({ success: false, error: "الفاتورة غير موجودة" }, { status: 404 });
    }

    const expectedCode = (branch.discountCode || "BASHA10").trim().toUpperCase();
    if (codeInput !== expectedCode) {
      return NextResponse.json(
        { success: false, error: `❌ كود خصم فرع (${branch.name}) غير صحيح!` },
        { status: 403 }
      );
    }

    const originalAmount = Number(ticket.servicesTotal || 0) + Number(ticket.retailTotal || 0);
    if (originalAmount <= 0) {
      return NextResponse.json(
        { success: false, error: "أضف خدمات أو منتجات أولاً قبل طلب الخصم" },
        { status: 400 }
      );
    }

    const discountAmount = Math.round((originalAmount * pct) / 100);

    // Prepare readable summary of ticket services + retail items for the managers' report
    let srvList: any[] = [];
    let retList: any[] = [];
    try {
      srvList = typeof ticket.services === "string" ? JSON.parse(ticket.services) : ticket.services || [];
      retList = typeof ticket.retailItems === "string" ? JSON.parse(ticket.retailItems) : ticket.retailItems || [];
    } catch {}
    const itemsSummary = JSON.stringify([
      ...srvList.map((s: any) => ({ name: s.nameAr, qty: 1, price: s.price, type: "خدمة" })),
      ...retList.map((r: any) => ({ name: r.nameAr, qty: r.qty || 1, price: r.total || r.price, type: "منتج" })),
    ]);

    // Cancel any stale pending request for this ticket so only the latest request stays active
    await prisma.discountRequest.updateMany({
      where: { ticketId: ticket.id, status: "PENDING" },
      data: { status: "REJECTED", managerNotes: "تم استبداله بطلب خصم جديد", reviewedAt: new Date() },
    });

    const discountReq = await prisma.discountRequest.create({
      data: {
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        branchId: ticket.branchId,
        cashierId: cashierId || null,
        cashierName: cashierName || "كاشير الفرع",
        customerName: ticket.customerName,
        customerPhone: ticket.customerPhone || null,
        originalAmount,
        requestedPercent: pct,
        approvedPercent: null,
        discountAmount,
        discountCodeUsed: codeInput,
        itemsSummary,
        status: "PENDING",
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    // Notify Operations Managers (Shimaa & Ahmed Bibo), GM, and Owner immediately
    await sendPushNotifications(
      { roles: ["OPERATIONS_MANAGER", "ADMIN", "OWNER"] },
      {
        title: `🏷️ طلب موافقة خصم ${pct}% (#${ticket.ticketNumber})`,
        body: `${branch.name} • الكاشير: ${discountReq.cashierName} • العميل: ${ticket.customerName} • الإجمالي: ${originalAmount} ج (خصم ${discountAmount} ج)`,
        url: "/admin",
        tag: `basha-discount-req-${discountReq.id}`,
        requireInteraction: true,
      }
    );

    return NextResponse.json({ success: true, discountRequest: discountReq });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, decision, approvedPercent, reviewedByUserId, reviewedByName, managerNotes } = body;

    if (!id || !["ACCEPT", "MODIFY", "REJECT"].includes(decision)) {
      return NextResponse.json({ success: false, error: "بيانات القرار غير مكتملة" }, { status: 400 });
    }

    const existing = await prisma.discountRequest.findUnique({
      where: { id },
      include: { branch: true },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "طلب الخصم غير موجود" }, { status: 404 });
    }

    const finalPercent =
      decision === "REJECT"
        ? 0
        : decision === "MODIFY"
        ? Math.max(0, Math.min(100, Number(approvedPercent ?? existing.requestedPercent)))
        : existing.requestedPercent;

    const finalDiscountAmount =
      decision === "REJECT" ? 0 : Math.round((existing.originalAmount * finalPercent) / 100);

    const newStatus =
      decision === "REJECT"
        ? "REJECTED"
        : decision === "MODIFY" && finalPercent !== existing.requestedPercent
        ? "MODIFIED"
        : "APPROVED";

    const updatedReq = await prisma.discountRequest.update({
      where: { id },
      data: {
        status: newStatus,
        approvedPercent: finalPercent,
        discountAmount: finalDiscountAmount,
        reviewedByUserId: reviewedByUserId || null,
        reviewedByName: reviewedByName || "الإدارة",
        managerNotes: managerNotes?.trim() || null,
        reviewedAt: new Date(),
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    // Sync approved/modified/rejected discount directly onto the Ticket
    const ticket = await prisma.ticket.findUnique({ where: { id: existing.ticketId } });
    if (ticket) {
      const newFinal = Math.max(
        0,
        Number(ticket.servicesTotal || 0) +
          Number(ticket.retailTotal || 0) -
          finalDiscountAmount +
          Number(ticket.tipAmount || 0)
      );
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: {
          discount: finalDiscountAmount,
          discountPercent: finalPercent,
          discountCodeUsed: decision === "REJECT" ? null : existing.discountCodeUsed,
          discountApprovedBy: decision === "REJECT" ? null : reviewedByName || "الإدارة",
          finalAmount: newFinal,
        },
      });
    }

    // Push instant update back to branch cashier
    await sendPushNotifications(
      { roles: ["CASHIER", "OPERATIONS_MANAGER", "ADMIN", "OWNER"], branchId: existing.branchId },
      {
        title:
          decision === "REJECT"
            ? `❌ رُفض طلب خصم #${existing.ticketNumber}`
            : `✅ تمت الموافقة على خصم ${finalPercent}% (#${existing.ticketNumber})`,
        body: `القرار بواسطة: ${reviewedByName || "الإدارة"} • قيمة الخصم: ${finalDiscountAmount} ج.م`,
        url: "/pos",
        tag: `basha-discount-res-${existing.id}`,
      }
    );

    return NextResponse.json({ success: true, discountRequest: updatedReq });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
