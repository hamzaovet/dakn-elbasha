import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");
    const activeOnly = searchParams.get("activeOnly") !== "false";
    const withPackageStats = searchParams.get("withPackageStats") === "true";

    const where: any = {};
    if (activeOnly) {
      where.isActive = true;
    }

    if (branchId && branchId !== "ALL") {
      where.OR = [{ branchId }, { branchId: null }];
    }

    const offers = await prisma.offer.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    if (!withPackageStats) {
      return NextResponse.json({ success: true, offers });
    }

    // Build Multi-Branch Package Statistical Report & Branch Balance Ledger
    const [branches, pkgBookings, pkgTickets] = await Promise.all([
      prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, code: true },
      }),
      prisma.booking.findMany({
        where: { packageGroupId: { not: null } },
        include: {
          branch: { select: { id: true, name: true, code: true } },
          customer: { select: { id: true, name: true, phone: true } },
          specialist: { select: { id: true, name: true, chairNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      prisma.ticket.findMany({
        where: {
          packageGroupId: { not: null },
          status: { notIn: ["CANCELLED", "REFUNDED"] },
        },
        select: {
          id: true,
          ticketNumber: true,
          branchId: true,
          bookingId: true,
          packageGroupId: true,
          status: true,
          finalAmount: true,
        },
      }),
    ]);

    const ticketsByBookingId = new Map<string, any>();
    for (const t of pkgTickets) {
      if (t.bookingId) ticketsByBookingId.set(t.bookingId, t);
    }

    const branchMap = new Map<
      string,
      {
        branchId: string;
        branchName: string;
        branchCode: string;
        bookingsCount: number;
        completedCount: number;
        allocatedCredit: number;
        completedCredit: number;
        actualTicketCollected: number;
      }
    >();

    for (const b of branches) {
      branchMap.set(b.id, {
        branchId: b.id,
        branchName: b.name,
        branchCode: b.code,
        bookingsCount: 0,
        completedCount: 0,
        allocatedCredit: 0,
        completedCredit: 0,
        actualTicketCollected: 0,
      });
    }

    const groupsMap = new Map<string, any>();

    for (const bk of pkgBookings) {
      if (!bk.packageGroupId) continue;
      const linkedTicket = ticketsByBookingId.get(bk.id) || null;
      const isActiveBooking = !["CANCELLED", "NO_SHOW"].includes(bk.status);
      const isCompletedBooking =
        bk.status === "COMPLETED" ||
        bk.status === "IN_CHAIR" ||
        linkedTicket?.status === "COMPLETED";

      const credit = Number(bk.allocatedAmount || bk.totalAmount || 0);
      const actualCheck = linkedTicket ? Number(linkedTicket.finalAmount || 0) : 0;

      const bStats = branchMap.get(bk.branchId);
      if (bStats && isActiveBooking) {
        bStats.bookingsCount += 1;
        bStats.allocatedCredit += credit;
        if (isCompletedBooking) {
          bStats.completedCount += 1;
          bStats.completedCredit += credit;
        }
        bStats.actualTicketCollected += actualCheck;
      }

      if (!groupsMap.has(bk.packageGroupId)) {
        groupsMap.set(bk.packageGroupId, {
          packageGroupId: bk.packageGroupId,
          offerTitle: bk.offerTitle || "باكدج مشترك VIP",
          offerId: bk.offerId,
          customerName: bk.customer?.name || "عميل VIP",
          customerPhone: bk.customer?.phone || "",
          createdByName: bk.createdByName || "الإدارة",
          createdAt: bk.createdAt,
          totalAllocatedValue: 0,
          totalActualTickets: 0,
          legs: [],
        });
      }

      const grp = groupsMap.get(bk.packageGroupId)!;
      if (isActiveBooking) {
        grp.totalAllocatedValue += credit;
        grp.totalActualTickets += actualCheck;
      }
      grp.legs.push({
        bookingId: bk.id,
        bookingNumber: bk.bookingNumber,
        branchId: bk.branchId,
        branchName: bk.branch?.name || "",
        branchCode: bk.branch?.code || "",
        bookingDate: bk.bookingDate,
        timeSlot: bk.timeSlot,
        status: bk.status,
        specialistName: bk.specialist?.name || "أول متخصص متاح",
        allocatedAmount: credit,
        ticketNumber: linkedTicket?.ticketNumber || null,
        ticketStatus: linkedTicket?.status || null,
        actualTicketAmount: actualCheck,
      });
    }

    return NextResponse.json({
      success: true,
      offers,
      packageStats: {
        branchCredits: Array.from(branchMap.values()),
        packageGroups: Array.from(groupsMap.values()),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      titleAr,
      badge,
      price,
      oldPrice,
      discountPercent,
      image,
      description,
      features,
      branchId,
      isCrossBranch,
      branchAllocations,
      isActive,
      sortOrder,
    } = body;

    if (!titleAr || price === undefined) {
      return NextResponse.json(
        { success: false, error: "عنوان العرض والسعر مطلوبان" },
        { status: 400 }
      );
    }

    const cross = Boolean(isCrossBranch);

    const offer = await prisma.offer.create({
      data: {
        titleAr: titleAr.trim(),
        badge: badge?.trim() || null,
        price: Number(price),
        oldPrice: oldPrice ? Number(oldPrice) : null,
        discountPercent: discountPercent ? Number(discountPercent) : null,
        image: image?.trim() || "/offers/offer-vip-1000.jpg",
        description: description?.trim() || null,
        features: Array.isArray(features) ? JSON.stringify(features) : features || "[]",
        branchId: cross ? null : branchId || null,
        isCrossBranch: cross,
        branchAllocations: Array.isArray(branchAllocations)
          ? JSON.stringify(branchAllocations)
          : branchAllocations || "[]",
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        sortOrder: sortOrder ? Number(sortOrder) : 0,
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    return NextResponse.json({ success: true, offer });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const {
      id,
      titleAr,
      badge,
      price,
      oldPrice,
      discountPercent,
      image,
      description,
      features,
      branchId,
      isCrossBranch,
      branchAllocations,
      isActive,
      sortOrder,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "معرف العرض مطلوب" }, { status: 400 });
    }

    const offer = await prisma.offer.update({
      where: { id },
      data: {
        ...(titleAr !== undefined && { titleAr: titleAr.trim() }),
        ...(badge !== undefined && { badge: badge?.trim() || null }),
        ...(price !== undefined && { price: Number(price) }),
        ...(oldPrice !== undefined && { oldPrice: oldPrice ? Number(oldPrice) : null }),
        ...(discountPercent !== undefined && { discountPercent: discountPercent ? Number(discountPercent) : null }),
        ...(image !== undefined && { image: image?.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(features !== undefined && {
          features: Array.isArray(features) ? JSON.stringify(features) : features,
        }),
        ...(isCrossBranch !== undefined && { isCrossBranch: Boolean(isCrossBranch) }),
        ...(branchAllocations !== undefined && {
          branchAllocations: Array.isArray(branchAllocations)
            ? JSON.stringify(branchAllocations)
            : branchAllocations,
        }),
        ...(branchId !== undefined && {
          branchId: isCrossBranch ? null : branchId || null,
        }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
        ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) }),
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    return NextResponse.json({ success: true, offer });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "معرف العرض مطلوب" }, { status: 400 });
    }

    await prisma.offer.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "تم حذف العرض بنجاح" });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
