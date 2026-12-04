import { prisma } from "@/lib/prisma";

export async function adjustRetailInventoryDelta(oldItems: any[], newItems: any[]) {
  const deltaByProduct = new Map<string, number>();

  for (const item of oldItems) {
    if (!item?.id || String(item.id).startsWith("prod-")) continue;
    const qty = Number(item.qty || 1);
    deltaByProduct.set(item.id, (deltaByProduct.get(item.id) || 0) + qty);
  }
  for (const item of newItems) {
    if (!item?.id || String(item.id).startsWith("prod-")) continue;
    const qty = Number(item.qty || 1);
    deltaByProduct.set(item.id, (deltaByProduct.get(item.id) || 0) - qty);
  }

  for (const [productId, stockDelta] of deltaByProduct.entries()) {
    if (stockDelta === 0) continue;
    try {
      await prisma.product.update({
        where: { id: productId },
        data: {
          stockQty:
            stockDelta > 0
              ? { increment: stockDelta }
              : { decrement: Math.abs(stockDelta) },
        },
      });
    } catch {}
  }
}

export async function replaceCommissionAndTipLedgers(params: {
  ticketNumber: string;
  branchId: string;
  specialistId: string | null;
  commissionRate: number;
  servicesTotal: number;
  tipAmount: number;
  customerName: string;
  recordedBy: string;
  shouldCreate: boolean;
}) {
  try {
    await prisma.specialistLedger.deleteMany({
      where: {
        type: { in: ["COMMISSION_EARNED", "TIP_EARNED"] },
        notes: { contains: `#${params.ticketNumber}` },
      },
    });
  } catch {}

  if (!params.shouldCreate || !params.specialistId) return;

  if (params.servicesTotal > 0) {
    const commAmount = Math.round((params.servicesTotal * (params.commissionRate || 20)) / 100);
    if (commAmount > 0) {
      try {
        await prisma.specialistLedger.create({
          data: {
            specialistId: params.specialistId,
            branchId: params.branchId,
            type: "COMMISSION_EARNED",
            amount: commAmount,
            notes: `عمولة تذكرة رقم #${params.ticketNumber} للعميل (${params.customerName}) - خدمات ${params.servicesTotal} ج.م بنسبة (${params.commissionRate || 20}%)`,
            recordedBy: params.recordedBy,
          },
        });
      } catch {}
    }
  }

  if (params.tipAmount > 0) {
    try {
      await prisma.specialistLedger.create({
        data: {
          specialistId: params.specialistId,
          branchId: params.branchId,
          type: "TIP_EARNED",
          amount: params.tipAmount,
          notes: `إكرامية / Tip من العميل (${params.customerName}) لتذكرة #${params.ticketNumber}`,
          recordedBy: params.recordedBy,
        },
      });
    } catch {}
  }
}

export async function performTicketRefund(params: {
  ticketId: string;
  actorName: string;
  reason?: string;
}) {
  const ticket = await prisma.ticket.findUnique({ where: { id: params.ticketId } });
  if (!ticket) {
    throw new Error("التذكرة غير موجودة");
  }
  if (ticket.status !== "COMPLETED") {
    throw new Error("يمكن استرجاع الشيكات المكتملة/المدفوعة فقط");
  }

  let retailItems: any[] = [];
  try {
    retailItems =
      typeof ticket.retailItems === "string"
        ? JSON.parse(ticket.retailItems)
        : ticket.retailItems || [];
  } catch {
    retailItems = [];
  }

  const reasonText = (params.reason || "استرجاع شيك بناءً على طلب العميل").trim();

  await adjustRetailInventoryDelta(retailItems, []);

  await replaceCommissionAndTipLedgers({
    ticketNumber: ticket.ticketNumber,
    branchId: ticket.branchId,
    specialistId: null,
    commissionRate: 20,
    servicesTotal: 0,
    tipAmount: 0,
    customerName: ticket.customerName,
    recordedBy: params.actorName,
    shouldCreate: false,
  });

  try {
    const logs = await prisma.materialConsumptionLog.findMany({
      where: { ticketId: ticket.id },
    });
    for (const log of logs) {
      await prisma.product.update({
        where: { id: log.productId },
        data: { stockQty: { increment: log.quantityConsumed } },
      });
    }
    await prisma.materialConsumptionLog.deleteMany({ where: { ticketId: ticket.id } });
  } catch {}

  if (ticket.customerId) {
    try {
      const cust = await prisma.customer.findUnique({ where: { id: ticket.customerId } });
      if (cust) {
        await prisma.customer.update({
          where: { id: cust.id },
          data: {
            totalVisits: Math.max(0, (cust.totalVisits || 0) - 1),
            totalSpent: Math.max(0, (cust.totalSpent || 0) - Number(ticket.finalAmount || 0)),
          },
        });
      }
    } catch {}
  }

  if (ticket.bookingId) {
    try {
      await prisma.booking.update({
        where: { id: ticket.bookingId },
        data: {
          status: "CANCELLED",
          notes: `↩️ تم استرجاع الشيك #${ticket.ticketNumber} (${ticket.finalAmount} ج.م) بواسطة ${params.actorName} • السبب: ${reasonText}`,
        },
      });
    } catch {}
  }

  const refundAuditNote = `↩️ [شيك مسترجع (-${ticket.finalAmount} ج.م) بواسطة: ${params.actorName} • السبب: ${reasonText}]`;
  const updated = await prisma.ticket.update({
    where: { id: params.ticketId },
    data: {
      status: "REFUNDED",
      refundedBy: params.actorName,
      refundedAt: new Date(),
      refundReason: reasonText,
      notes: ticket.notes ? `${ticket.notes} | ${refundAuditNote}` : refundAuditNote,
    },
    include: {
      specialist: {
        select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
      },
      branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
      customer: { select: { id: true, name: true, phone: true } },
    },
  });

  return {
    ticket: updated,
    message: `تم استرجاع الشيك #${ticket.ticketNumber} بمبلغ ${ticket.finalAmount} ج.م وخصمه من الدرج والإحصاءات ↩️`,
  };
}

export async function performTicketEdit(params: {
  ticketId: string;
  actorName: string;
  customerName?: string;
  customerPhone?: string | null;
  specialistId?: string | null;
  paymentMethod?: string;
  services?: any[];
  retailItems?: any[];
  discount?: number;
  tipAmount?: number;
  reason?: string;
  notes?: string;
}) {
  const ticket = await prisma.ticket.findUnique({ where: { id: params.ticketId } });
  if (!ticket) {
    throw new Error("التذكرة غير موجودة");
  }
  if (ticket.status !== "COMPLETED" && ticket.status !== "READY_FOR_CASHIER") {
    throw new Error("لا يمكن تعديل شيك ملغي أو مسترجع");
  }

  let oldServices: any[] = [];
  let oldRetail: any[] = [];
  try {
    oldServices = typeof ticket.services === "string" ? JSON.parse(ticket.services) : ticket.services || [];
  } catch {}
  try {
    oldRetail = typeof ticket.retailItems === "string" ? JSON.parse(ticket.retailItems) : ticket.retailItems || [];
  } catch {}

  const newServices = Array.isArray(params.services) ? params.services : oldServices;
  const newRetail = Array.isArray(params.retailItems)
    ? params.retailItems.map((it: any) => {
        const qty = Math.max(1, Number(it.qty || 1));
        const price = Number(it.price || 0);
        return { ...it, qty, price, total: price * qty };
      })
    : oldRetail;

  const newServicesTotal = newServices.reduce((sum: number, s: any) => sum + Number(s.price || 0), 0);
  const newRetailTotal = newRetail.reduce((sum: number, r: any) => sum + Number(r.total || 0), 0);
  const newDiscount =
    params.discount !== undefined ? Math.max(0, Number(params.discount || 0)) : Number(ticket.discount || 0);
  const newTipAmount =
    params.tipAmount !== undefined ? Math.max(0, Number(params.tipAmount || 0)) : Number(ticket.tipAmount || 0);
  const newFinalAmount = Math.max(0, newServicesTotal + newRetailTotal - newDiscount + newTipAmount);

  const resolvedSpecId =
    params.specialistId !== undefined ? (params.specialistId || null) : ticket.specialistId;
  const targetSpec = resolvedSpecId
    ? await prisma.specialist.findUnique({ where: { id: resolvedSpecId } })
    : null;

  const finalCustomerName =
    typeof params.customerName === "string" && params.customerName.trim()
      ? params.customerName.trim()
      : ticket.customerName;
  const finalCustomerPhone =
    params.customerPhone !== undefined ? (params.customerPhone?.trim() || null) : ticket.customerPhone;
  const finalPaymentMethod = params.paymentMethod || ticket.paymentMethod;
  const reasonText = (params.reason || "تصحيح بيانات الشيك بعد الإصدار").trim();

  await adjustRetailInventoryDelta(oldRetail, newRetail);

  if (ticket.status === "COMPLETED") {
    await replaceCommissionAndTipLedgers({
      ticketNumber: ticket.ticketNumber,
      branchId: ticket.branchId,
      specialistId: targetSpec?.id || null,
      commissionRate: targetSpec?.commissionRate || 20,
      servicesTotal: newServicesTotal,
      tipAmount: newTipAmount,
      customerName: finalCustomerName,
      recordedBy: params.actorName,
      shouldCreate: Boolean(targetSpec && resolvedSpecId && newServicesTotal > 0),
    });

    const spentDiff = newFinalAmount - Number(ticket.finalAmount || 0);
    if (ticket.customerId && spentDiff !== 0) {
      try {
        const cust = await prisma.customer.findUnique({ where: { id: ticket.customerId } });
        if (cust) {
          await prisma.customer.update({
            where: { id: cust.id },
            data: { totalSpent: Math.max(0, (cust.totalSpent || 0) + spentDiff) },
          });
        }
      } catch {}
    }
  }

  const editAuditTag = `✏️ [تم تعديل الشيك (${ticket.finalAmount} ← ${newFinalAmount} ج.م) بواسطة: ${params.actorName} • السبب: ${reasonText}]`;
  const baseNotes = params.notes !== undefined ? params.notes : ticket.notes;

  const updated = await prisma.ticket.update({
    where: { id: params.ticketId },
    data: {
      customerName: finalCustomerName,
      customerPhone: finalCustomerPhone,
      specialistId: resolvedSpecId,
      chairNumber: targetSpec?.chairNumber ?? ticket.chairNumber,
      paymentMethod: finalPaymentMethod,
      services: JSON.stringify(newServices),
      retailItems: JSON.stringify(newRetail),
      servicesTotal: newServicesTotal,
      retailTotal: newRetailTotal,
      discount: newDiscount,
      tipAmount: newTipAmount,
      finalAmount: newFinalAmount,
      editedBy: params.actorName,
      editedAt: new Date(),
      editReason: reasonText,
      notes: baseNotes ? `${baseNotes} | ${editAuditTag}` : editAuditTag,
    },
    include: {
      specialist: {
        select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
      },
      branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
      customer: { select: { id: true, name: true, phone: true } },
    },
  });

  return {
    ticket: updated,
    message: `تم تعديل الشيك #${ticket.ticketNumber} بنجاح إلى ${newFinalAmount} ج.م وتحديث الدرج والتقارير ✅`,
  };
}
