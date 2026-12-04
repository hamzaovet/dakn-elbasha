import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const BIG_FOUR_ROLES = new Set(["owner", "general_manager", "operations_manager"]);

async function verifyBigFourUser(actorUserId?: string | null) {
  if (!actorUserId) return null;
  const user = await prisma.user.findUnique({
    where: { id: actorUserId },
    select: { id: true, name: true, username: true, role: true, isActive: true },
  });
  if (!user || !user.isActive || !BIG_FOUR_ROLES.has(user.role)) return null;
  return user;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const includeInactive = searchParams.get("includeInactive") === "true";

    const dateFilter: any = {};
    if (dateFrom) {
      const start = new Date(`${dateFrom}T00:00:00.000Z`);
      if (!isNaN(start.getTime())) dateFilter.gte = start;
    }
    if (dateTo) {
      const end = new Date(`${dateTo}T23:59:59.999Z`);
      if (!isNaN(end.getTime())) dateFilter.lte = end;
    }

    const orderWhere: any = {};
    if (branchId && branchId !== "ALL") orderWhere.branchId = branchId;
    if (Object.keys(dateFilter).length > 0) orderWhere.createdAt = dateFilter;

    const ownerWhere: any = {};
    if (branchId && branchId !== "ALL") ownerWhere.branchId = branchId;
    if (Object.keys(dateFilter).length > 0) ownerWhere.entryDate = dateFilter;

    const [
      items,
      branches,
      orders,
      ownerEntries,
      staffUsers,
      activeTickets,
      branchSpecialists,
      ownerUser,
    ] = await Promise.all([
        prisma.buffetItem.findMany({
          where: includeInactive ? {} : { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.branch.findMany({
          where: { isActive: true },
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, code: true },
        }),
        prisma.buffetOrder.findMany({
          where: orderWhere,
          include: {
            branch: { select: { id: true, name: true, code: true } },
            item: { select: { id: true, nameAr: true, category: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 400,
        }),
        prisma.ownerLedgerEntry.findMany({
          where: ownerWhere,
          include: {
            branch: { select: { id: true, name: true, code: true } },
          },
          orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
          take: 400,
        }),
        prisma.user.findMany({
          where: {
            isActive: true,
            ...(branchId && branchId !== "ALL"
              ? { OR: [{ branchId }, { branchId: null }] }
              : {}),
          },
          select: { id: true, name: true, role: true, branchId: true },
          orderBy: { name: "asc" },
        }),
        prisma.ticket.findMany({
          where: {
            ...(branchId && branchId !== "ALL" ? { branchId } : {}),
            status: { in: ["WAITING", "IN_CHAIR", "READY_FOR_CASHIER", "COMPLETED"] },
            createdAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
            },
          },
          select: {
            id: true,
            ticketNumber: true,
            customerName: true,
            customerPhone: true,
            status: true,
            finalAmount: true,
            branchId: true,
            specialistId: true,
            chairNumber: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.specialist.findMany({
          where: {
            isActive: true,
            ...(branchId && branchId !== "ALL" ? { branchId } : {}),
          },
          select: {
            id: true,
            name: true,
            chairNumber: true,
            branchId: true,
            status: true,
            tickets: {
              where: { status: { in: ["IN_CHAIR", "WAITING", "READY_FOR_CASHIER"] } },
              orderBy: { createdAt: "desc" },
              take: 3,
              select: {
                id: true,
                ticketNumber: true,
                customerName: true,
                customerPhone: true,
                status: true,
                finalAmount: true,
              },
            },
          },
          orderBy: [{ branchId: "asc" }, { chairNumber: "asc" }],
        }),
        prisma.user.findFirst({
          where: {
            OR: [{ username: "gm-basha" }, { role: "general_manager" }],
          },
          select: { id: true, name: true, username: true, role: true },
        }),
      ]);

    const branchMap = new Map<
      string,
      {
        branchId: string;
        branchName: string;
        branchCode: string;
        guestHospitalityQty: number;
        guestHospitalityCost: number;
        staffDrinkQty: number;
        staffDrinkCost: number;
        clientChargedQty: number;
        clientChargedCost: number;
        clientChargedRevenue: number;
        companionChargedQty: number;
        companionChargedRevenue: number;
        ownerBuffetPurchases: number;
        ownerOtherDebit: number;
        ownerCredit: number;
      }
    >();

    for (const b of branches) {
      branchMap.set(b.id, {
        branchId: b.id,
        branchName: b.name,
        branchCode: b.code,
        guestHospitalityQty: 0,
        guestHospitalityCost: 0,
        staffDrinkQty: 0,
        staffDrinkCost: 0,
        clientChargedQty: 0,
        clientChargedCost: 0,
        clientChargedRevenue: 0,
        companionChargedQty: 0,
        companionChargedRevenue: 0,
        ownerBuffetPurchases: 0,
        ownerOtherDebit: 0,
        ownerCredit: 0,
      });
    }

    for (const ord of orders) {
      const entry = branchMap.get(ord.branchId);
      if (!entry) continue;
      if (ord.usageType === "GUEST_HOSPITALITY") {
        entry.guestHospitalityQty += ord.quantity;
        entry.guestHospitalityCost += ord.totalCost;
      } else if (ord.usageType === "STAFF_DRINK") {
        entry.staffDrinkQty += ord.quantity;
        entry.staffDrinkCost += ord.totalCost;
      } else if (ord.usageType === "CLIENT_CHARGED") {
        entry.clientChargedQty += ord.quantity;
        entry.clientChargedCost += ord.totalCost;
        entry.clientChargedRevenue += ord.totalPrice;
        if (ord.isCompanionOrder) {
          entry.companionChargedQty += ord.quantity;
          entry.companionChargedRevenue += ord.totalPrice;
        }
      }
    }

    let unallocatedOwnerDebit = 0;
    let unallocatedOwnerCredit = 0;

    for (const le of ownerEntries) {
      if (le.branchId && branchMap.has(le.branchId)) {
        const entry = branchMap.get(le.branchId)!;
        if (le.direction === "CREDIT") {
          entry.ownerCredit += le.amount;
        } else if (le.entryType === "BUFFET_PURCHASE" || le.entryType === "BUFFET_RESTOCK") {
          entry.ownerBuffetPurchases += le.amount;
        } else {
          entry.ownerOtherDebit += le.amount;
        }
      } else {
        if (le.direction === "CREDIT") {
          unallocatedOwnerCredit += le.amount;
        } else {
          unallocatedOwnerDebit += le.amount;
        }
      }
    }

    const byBranch = Array.from(branchMap.values());
    const totals = {
      guestHospitalityQty: byBranch.reduce((s, b) => s + b.guestHospitalityQty, 0),
      guestHospitalityCost: byBranch.reduce((s, b) => s + b.guestHospitalityCost, 0),
      staffDrinkQty: byBranch.reduce((s, b) => s + b.staffDrinkQty, 0),
      staffDrinkCost: byBranch.reduce((s, b) => s + b.staffDrinkCost, 0),
      clientChargedQty: byBranch.reduce((s, b) => s + b.clientChargedQty, 0),
      clientChargedCost: byBranch.reduce((s, b) => s + b.clientChargedCost, 0),
      clientChargedRevenue: byBranch.reduce((s, b) => s + b.clientChargedRevenue, 0),
      companionChargedQty: byBranch.reduce((s, b) => s + b.companionChargedQty, 0),
      companionChargedRevenue: byBranch.reduce((s, b) => s + b.companionChargedRevenue, 0),
      ownerBuffetPurchases:
        byBranch.reduce((s, b) => s + b.ownerBuffetPurchases, 0) + unallocatedOwnerDebit,
      ownerOtherDebit: byBranch.reduce((s, b) => s + b.ownerOtherDebit, 0),
      ownerCredit: byBranch.reduce((s, b) => s + b.ownerCredit, 0) + unallocatedOwnerCredit,
      unallocatedOwnerDebit,
      unallocatedOwnerCredit,
    };

    return NextResponse.json({
      success: true,
      items,
      branches,
      orders,
      ownerEntries,
      staffUsers,
      activeTickets,
      branchSpecialists,
      ownerAccount: ownerUser || {
        id: "gm-basha",
        name: "كابتن الباشا (المدير العام والمالك)",
        username: "gm-basha",
        role: "general_manager",
      },
      summary: {
        byBranch,
        totals,
      },
    });
  } catch (error: any) {
    console.error("Buffet GET Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // ---------------------------------------------------------
    // 1. RECORD BUFFET CONSUMPTION / HAMMAM CLIENT ORDER
    // ---------------------------------------------------------
    if (action === "CREATE_ORDER") {
      const {
        branchId,
        itemId,
        customItemName,
        customCategory,
        customUnitCost,
        customUnitPrice,
        quantity = 1,
        usageType, // GUEST_HOSPITALITY | STAFF_DRINK | CLIENT_CHARGED
        recipientName,
        recipientUserId,
        chairNumber,
        specialistId,
        specialistName,
        isCompanionOrder = false,
        ticketId,
        recordedByUserId,
        recordedByName,
        notes,
      } = body;

      if (!branchId || !usageType) {
        return NextResponse.json(
          { success: false, error: "الفرع ونوع الصرف مطلوبان" },
          { status: 400 }
        );
      }

      const branch = await prisma.branch.findUnique({
        where: { id: branchId },
        select: { id: true, name: true, code: true },
      });
      if (!branch) {
        return NextResponse.json({ success: false, error: "الفرع غير موجود" }, { status: 404 });
      }

      const qty = Math.max(1, Number(quantity || 1));
      const item = itemId
        ? await prisma.buffetItem.findUnique({ where: { id: itemId } })
        : null;

      if (!item && !customItemName?.trim()) {
        return NextResponse.json(
          { success: false, error: "يرجى اختيار صنف من البوفيه أو كتابة اسمه" },
          { status: 400 }
        );
      }

      const itemName = item ? item.nameAr : customItemName.trim();
      const category = item ? item.category : customCategory || "HOT_DRINK";
      const unitCost =
        customUnitCost !== undefined && customUnitCost !== ""
          ? Math.max(0, Number(customUnitCost))
          : Number(item?.costPrice || 0);

      const isHammam =
        branch.code === "BR-HAMMAM-WOMEN" || branch.name.includes("حمام");
      const isDakn =
        branch.code === "BR-DAKN-MEN" || branch.name.includes("دقن");

      const companionFlag = Boolean(isCompanionOrder);

      let normalizedUsage = String(usageType);
      if (companionFlag) {
        // Companion / friend waiting for seated client is ALWAYS paid on the client's check
        normalizedUsage = "CLIENT_CHARGED";
      } else if (isDakn && normalizedUsage === "CLIENT_CHARGED") {
        // Direct client hospitality in Dakn El Basha is complimentary
        normalizedUsage = "GUEST_HOSPITALITY";
      }

      if (normalizedUsage === "STAFF_DRINK" && !recipientName?.trim() && !recipientUserId) {
        return NextResponse.json(
          { success: false, error: "يرجى تحديد اسم الموظف أو المختص لصرف مشروب الطاقم" },
          { status: 400 }
        );
      }

      // Resolve chairNumber & specialistName if specialistId is provided
      let resolvedChairNumber =
        chairNumber !== undefined && chairNumber !== null && chairNumber !== ""
          ? Number(chairNumber)
          : null;
      let resolvedSpecId = specialistId || null;
      let resolvedSpecName = specialistName?.trim() || null;

      if (resolvedSpecId) {
        const spec = await prisma.specialist.findUnique({
          where: { id: resolvedSpecId },
          select: { id: true, name: true, chairNumber: true },
        });
        if (spec) {
          if (!resolvedSpecName) resolvedSpecName = spec.name;
          if (!resolvedChairNumber) resolvedChairNumber = spec.chairNumber;
        }
      }

      let resolvedRecipientName = recipientName?.trim() || null;
      if (recipientUserId && !resolvedRecipientName) {
        const u = await prisma.user.findUnique({
          where: { id: recipientUserId },
          select: { name: true },
        });
        resolvedRecipientName = u?.name || null;
      }

      let unitPrice = 0;
      if (normalizedUsage === "CLIENT_CHARGED") {
        unitPrice =
          customUnitPrice !== undefined && customUnitPrice !== ""
            ? Math.max(0, Number(customUnitPrice))
            : isHammam
            ? Number(item?.hammamPrice || 0)
            : Number(
                (item?.daknPrice && item.daknPrice > 0 ? item.daknPrice : item?.hammamPrice) || 20
              );
      }

      const totalCost = unitCost * qty;
      const totalPrice = unitPrice * qty;

      let linkedTicketId: string | null = null;
      let linkedTicketNumber: string | null = null;
      let ticketActionMode: "APPENDED_TO_OPEN_TICKET" | "CREATED_SUPPLEMENTARY_TICKET" | "NONE" =
        "NONE";

      // Charge onto client ticket if CLIENT_CHARGED (Hammam client OR Dakn/Care Companion)
      if (normalizedUsage === "CLIENT_CHARGED" && totalPrice > 0) {
        const linePrefix = companionFlag ? "🤝 مرافق:" : "☕";
        const lineEntry = {
          id: item?.id || `buffet-${Date.now()}`,
          nameAr: `${linePrefix} ${itemName}`,
          price: unitPrice,
          qty,
          total: totalPrice,
          isBuffet: true,
          isCompanion: companionFlag,
          chairNumber: resolvedChairNumber,
          specialistName: resolvedSpecName,
          category,
        };

        let targetTicket = ticketId
          ? await prisma.ticket.findUnique({ where: { id: ticketId } })
          : null;

        // If no explicit ticketId chosen, auto-locate live open ticket by specialistId or chairNumber
        if (!targetTicket && (resolvedSpecId || resolvedChairNumber)) {
          targetTicket = await prisma.ticket.findFirst({
            where: {
              branchId,
              status: { in: ["IN_CHAIR", "READY_FOR_CASHIER", "WAITING"] },
              ...(resolvedSpecId
                ? { specialistId: resolvedSpecId }
                : { chairNumber: resolvedChairNumber! }),
            },
            orderBy: { createdAt: "desc" },
          });
        }

        if (
          targetTicket &&
          targetTicket.branchId === branchId &&
          ["WAITING", "IN_CHAIR", "READY_FOR_CASHIER"].includes(targetTicket.status)
        ) {
          let existingRetail: any[] = [];
          try {
            existingRetail =
              typeof targetTicket.retailItems === "string"
                ? JSON.parse(targetTicket.retailItems)
                : targetTicket.retailItems || [];
          } catch {
            existingRetail = [];
          }

          existingRetail.push(lineEntry);
          const newRetailTotal = existingRetail.reduce(
            (sum, r) => sum + Number(r.total || 0),
            0
          );
          const newFinalAmount = Math.max(
            0,
            Number(targetTicket.servicesTotal || 0) +
              newRetailTotal -
              Number(targetTicket.discount || 0) +
              Number(targetTicket.tipAmount || 0)
          );

          await prisma.ticket.update({
            where: { id: targetTicket.id },
            data: {
              retailItems: JSON.stringify(existingRetail),
              retailTotal: newRetailTotal,
              finalAmount: newFinalAmount,
            },
          });

          linkedTicketId = targetTicket.id;
          linkedTicketNumber = targetTicket.ticketNumber;
          if (!resolvedRecipientName) {
            resolvedRecipientName = targetTicket.customerName;
          }
          ticketActionMode = "APPENDED_TO_OPEN_TICKET";
        } else {
          // If client prepaid (COMPLETED) or walk-in drink/towel, open a READY_FOR_CASHIER buffet check
          const bufNumber = `BUF-${Math.floor(1000 + Math.random() * 9000)}`;
          const newTicket = await prisma.ticket.create({
            data: {
              ticketNumber: bufNumber,
              branchId,
              specialistId: resolvedSpecId,
              chairNumber: resolvedChairNumber || 0,
              customerId: targetTicket?.customerId || null,
              parentTicketId: targetTicket?.id || null,
              parentTicketNumber: targetTicket?.ticketNumber || null,
              customerName:
                resolvedRecipientName ||
                targetTicket?.customerName ||
                (companionFlag
                  ? `مرافق كرسي ${resolvedChairNumber || ""} (${resolvedSpecName || "عميل"})`
                  : branch.name),
              customerPhone: targetTicket?.customerPhone || null,
              status: "READY_FOR_CASHIER",
              services: "[]",
              retailItems: JSON.stringify([lineEntry]),
              servicesTotal: 0,
              retailTotal: totalPrice,
              discount: 0,
              tipAmount: 0,
              finalAmount: totalPrice,
              notes: targetTicket
                ? `☕ طلب بوفيه / مرافق تابع لشيك #${targetTicket.ticketNumber}`
                : companionFlag
                ? `🤝 طلب مرافق كرسي #${resolvedChairNumber || "-"} (${resolvedSpecName || ""}): ${itemName}`
                : `☕ فاتورة بوفيه / أغراض حمام (${itemName})`,
              endTime: new Date(),
            },
          });

          linkedTicketId = newTicket.id;
          linkedTicketNumber = newTicket.ticketNumber;
          ticketActionMode = "CREATED_SUPPLEMENTARY_TICKET";
        }
      }

      const order = await prisma.buffetOrder.create({
        data: {
          branchId,
          itemId: item?.id || null,
          itemName,
          category,
          quantity: qty,
          usageType: normalizedUsage,
          unitCost,
          totalCost,
          unitPrice,
          totalPrice,
          recipientName: resolvedRecipientName,
          recipientUserId: recipientUserId || null,
          chairNumber: resolvedChairNumber,
          specialistId: resolvedSpecId,
          specialistName: resolvedSpecName,
          isCompanionOrder: companionFlag,
          ticketId: linkedTicketId,
          ticketNumber: linkedTicketNumber,
          recordedByUserId: recordedByUserId || null,
          recordedByName: recordedByName?.trim() || "مسؤول البوفيه",
          notes: notes?.trim() || null,
        },
        include: {
          branch: { select: { id: true, name: true, code: true } },
        },
      });

      return NextResponse.json({
        success: true,
        order,
        ticketActionMode,
        linkedTicketNumber,
      });
    }

    // ---------------------------------------------------------
    // 2. DYNAMIC BUFFET MENU CRUD (BIG FOUR ONLY)
    // ---------------------------------------------------------
    if (action === "ADD_ITEM" || action === "UPDATE_ITEM" || action === "DELETE_ITEM") {
      const actor = await verifyBigFourUser(body.actorUserId);
      if (!actor) {
        return NextResponse.json(
          {
            success: false,
            error: "هذه الصلاحية مقتصرة على الإدارة العليا فقط (الأربعة الكبار)",
          },
          { status: 403 }
        );
      }

      if (action === "ADD_ITEM") {
        const {
          nameAr,
          category = "HOT_DRINK",
          costPrice = 0,
          daknPrice = 0,
          hammamPrice = 0,
          isFreeDakn = true,
          isPaidHammam = true,
          branchScope = "ALL",
          sortOrder = 50,
        } = body;

        if (!nameAr?.trim()) {
          return NextResponse.json(
            { success: false, error: "اسم الصنف مطلوب" },
            { status: 400 }
          );
        }

        const created = await prisma.buffetItem.create({
          data: {
            nameAr: nameAr.trim(),
            category,
            costPrice: Math.max(0, Number(costPrice || 0)),
            daknPrice: isFreeDakn ? 0 : Math.max(0, Number(daknPrice || 0)),
            hammamPrice: isPaidHammam ? Math.max(0, Number(hammamPrice || 0)) : 0,
            isFreeDakn: Boolean(isFreeDakn),
            isPaidHammam: Boolean(isPaidHammam),
            branchScope,
            sortOrder: Number(sortOrder || 50),
            isActive: true,
          },
        });
        return NextResponse.json({ success: true, item: created });
      }

      if (action === "UPDATE_ITEM") {
        const { id } = body;
        if (!id) {
          return NextResponse.json(
            { success: false, error: "معرف الصنف مطلوب" },
            { status: 400 }
          );
        }

        const updated = await prisma.buffetItem.update({
          where: { id },
          data: {
            ...(body.nameAr !== undefined && { nameAr: body.nameAr.trim() }),
            ...(body.category !== undefined && { category: body.category }),
            ...(body.costPrice !== undefined && {
              costPrice: Math.max(0, Number(body.costPrice || 0)),
            }),
            ...(body.daknPrice !== undefined && {
              daknPrice: Math.max(0, Number(body.daknPrice || 0)),
            }),
            ...(body.hammamPrice !== undefined && {
              hammamPrice: Math.max(0, Number(body.hammamPrice || 0)),
            }),
            ...(body.isFreeDakn !== undefined && {
              isFreeDakn: Boolean(body.isFreeDakn),
            }),
            ...(body.isPaidHammam !== undefined && {
              isPaidHammam: Boolean(body.isPaidHammam),
            }),
            ...(body.branchScope !== undefined && { branchScope: body.branchScope }),
            ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
            ...(body.sortOrder !== undefined && { sortOrder: Number(body.sortOrder || 0) }),
          },
        });
        return NextResponse.json({ success: true, item: updated });
      }

      if (action === "DELETE_ITEM") {
        const { id } = body;
        if (!id) {
          return NextResponse.json(
            { success: false, error: "معرف الصنف مطلوب" },
            { status: 400 }
          );
        }
        const ordersCount = await prisma.buffetOrder.count({ where: { itemId: id } });
        if (ordersCount > 0) {
          await prisma.buffetItem.update({
            where: { id },
            data: { isActive: false },
          });
          return NextResponse.json({ success: true, archived: true });
        } else {
          await prisma.buffetItem.delete({ where: { id } });
          return NextResponse.json({ success: true, deleted: true });
        }
      }
    }

    // ---------------------------------------------------------
    // 3. OWNER CURRENT ACCOUNT (حساب جاري المالك - كابتن الباشا)
    //    NEVER touches Cashier CashShift or TreasuryExpense
    // ---------------------------------------------------------
    if (action === "ADD_OWNER_ENTRY") {
      const {
        actorUserId,
        recordedByName,
        branchId,
        entryType = "BUFFET_PURCHASE",
        category = "HOT_DRINK",
        direction = "DEBIT",
        amount,
        description,
        receiptNote,
        entryDate,
      } = body;

      const actor = actorUserId
        ? await prisma.user.findUnique({
            where: { id: actorUserId },
            select: { id: true, name: true, role: true, isActive: true },
          })
        : null;

      if (!actor || !actor.isActive) {
        return NextResponse.json({ success: false, error: "المستخدم غير مصرح له" }, { status: 403 });
      }

      const isBigFour = BIG_FOUR_ROLES.has(actor.role);
      const isBuffetPurchaseOnly = actor.role === "buffet" && entryType === "BUFFET_PURCHASE";

      if (!isBigFour && !isBuffetPurchaseOnly) {
        return NextResponse.json(
          {
            success: false,
            error: "تسجيل حركات جاري المالك مقتصر على الإدارة العليا (الأربعة الكبار)",
          },
          { status: 403 }
        );
      }

      const numAmount = Number(amount);
      if (!numAmount || numAmount <= 0) {
        return NextResponse.json(
          { success: false, error: "يرجى إدخال مبلغ صحيح أكبر من صفر" },
          { status: 400 }
        );
      }

      if (!description?.trim()) {
        return NextResponse.json(
          { success: false, error: "يرجى كتابة بيان التوريد أو المصروف" },
          { status: 400 }
        );
      }

      const ownerUser = await prisma.user.findFirst({
        where: {
          OR: [{ username: "gm-basha" }, { role: "general_manager" }],
        },
        select: { id: true, name: true },
      });

      const entry = await prisma.ownerLedgerEntry.create({
        data: {
          ownerUserId: ownerUser?.id || "gm-basha",
          ownerName: ownerUser?.name || "كابتن الباشا (المدير العام والمالك)",
          branchId: branchId && branchId !== "ALL" ? branchId : null,
          entryType,
          category,
          direction: direction === "CREDIT" ? "CREDIT" : "DEBIT",
          amount: numAmount,
          description: description.trim(),
          receiptNote: receiptNote?.trim() || null,
          recordedByUserId: actor.id,
          recordedByName: recordedByName?.trim() || actor.name,
          entryDate: entryDate ? new Date(`${entryDate}T12:00:00Z`) : new Date(),
        },
        include: {
          branch: { select: { id: true, name: true, code: true } },
        },
      });

      return NextResponse.json({ success: true, entry });
    }

    if (action === "DELETE_OWNER_ENTRY") {
      const actor = await verifyBigFourUser(body.actorUserId);
      if (!actor) {
        return NextResponse.json(
          { success: false, error: "الحذف مقتصر على الأربعة الكبار فقط" },
          { status: 403 }
        );
      }
      if (!body.id) {
        return NextResponse.json({ success: false, error: "المعرف مطلوب" }, { status: 400 });
      }
      await prisma.ownerLedgerEntry.delete({ where: { id: body.id } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "إجراء غير مدعوم" }, { status: 400 });
  } catch (error: any) {
    console.error("Buffet POST Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
