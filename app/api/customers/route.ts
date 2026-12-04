import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search");
    const customerType = searchParams.get("customerType"); // ALL | SERVICE_CLIENT | MARKETING_LEAD | FOLLOW_UP
    const preferredBranch = searchParams.get("preferredBranch");

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { email: { contains: search, mode: "insensitive" } },
        { followUpNote: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    if (customerType === "SERVICE_CLIENT" || customerType === "MARKETING_LEAD") {
      where.customerType = customerType;
    } else if (customerType === "FOLLOW_UP") {
      where.AND = [{ followUpNote: { not: null } }, { followUpNote: { not: "" } }];
    }

    if (preferredBranch && preferredBranch !== "ALL") {
      where.preferredBranch = preferredBranch;
    }

    const [customers, totalAll, serviceCount, leadCount, followUpCount] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { totalSpent: "desc" }],
        include: {
          _count: {
            select: { bookings: true, tickets: true },
          },
        },
        take: 500,
      }),
      prisma.customer.count(),
      prisma.customer.count({ where: { customerType: "SERVICE_CLIENT" } }),
      prisma.customer.count({ where: { customerType: "MARKETING_LEAD" } }),
      prisma.customer.count({
        where: {
          AND: [{ followUpNote: { not: null } }, { followUpNote: { not: "" } }],
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      customers,
      counts: {
        all: totalAll,
        serviceClients: serviceCount,
        marketingLeads: leadCount,
        withFollowUp: followUpCount,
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
      name,
      phone,
      email,
      customerType = "MARKETING_LEAD",
      followUpNote,
      followUpDate,
      preferredBranch,
      notes,
      vipLevel = "REGULAR",
      addedByName,
      source = "MANUAL_CRM",
    } = body;

    if (!phone || !phone.trim()) {
      return NextResponse.json(
        { success: false, error: "رقم الهاتف مطلوب لإضافة العميل" },
        { status: 400 }
      );
    }

    const cleanPhone = phone.trim().replace(/\s+/g, "");
    const existing = await prisma.customer.findUnique({ where: { phone: cleanPhone } });

    if (existing) {
      const updated = await prisma.customer.update({
        where: { id: existing.id },
        data: {
          ...(name?.trim() && existing.name === "عميل VIP" ? { name: name.trim() } : {}),
          ...(followUpNote !== undefined && { followUpNote: followUpNote?.trim() || null }),
          ...(followUpDate !== undefined && { followUpDate: followUpDate || null }),
          ...(preferredBranch !== undefined && { preferredBranch: preferredBranch || null }),
          ...(notes !== undefined && {
            notes: notes?.trim()
              ? existing.notes
                ? `${existing.notes}\n• ${notes.trim()}`
                : notes.trim()
              : existing.notes,
          }),
        },
        include: {
          _count: { select: { bookings: true, tickets: true } },
        },
      });
      return NextResponse.json({ success: true, customer: updated, mergedExisting: true });
    }

    const customer = await prisma.customer.create({
      data: {
        name: name?.trim() || "عميل محتمل VIP",
        phone: cleanPhone,
        email: email?.trim()?.toLowerCase() || null,
        customerType:
          customerType === "SERVICE_CLIENT" ? "SERVICE_CLIENT" : "MARKETING_LEAD",
        followUpNote: followUpNote?.trim() || null,
        followUpDate: followUpDate || null,
        preferredBranch: preferredBranch || null,
        notes: notes?.trim() || null,
        vipLevel,
        addedByName: addedByName?.trim() || null,
        source,
        isVerified: true,
      },
      include: {
        _count: { select: { bookings: true, tickets: true } },
      },
    });

    return NextResponse.json({ success: true, customer });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const {
      id,
      vipLevel,
      notes,
      name,
      customerType,
      followUpNote,
      followUpDate,
      preferredBranch,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "معرف العميل مطلوب" }, { status: 400 });
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(vipLevel && { vipLevel }),
        ...(customerType && { customerType }),
        ...(notes !== undefined && { notes: notes?.trim() || null }),
        ...(followUpNote !== undefined && { followUpNote: followUpNote?.trim() || null }),
        ...(followUpDate !== undefined && { followUpDate: followUpDate || null }),
        ...(preferredBranch !== undefined && { preferredBranch: preferredBranch || null }),
      },
      include: {
        _count: { select: { bookings: true, tickets: true } },
      },
    });

    return NextResponse.json({ success: true, customer });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "معرف العميل مطلوب" }, { status: 400 });
    }

    const counts = await prisma.customer.findUnique({
      where: { id },
      select: { _count: { select: { bookings: true, tickets: true } } },
    });

    if (counts && (counts._count.bookings > 0 || counts._count.tickets > 0)) {
      return NextResponse.json(
        {
          success: false,
          error: "لا يمكن حذف عميل لديه حجوزات أو شيكات مسجلة بالنظام",
        },
        { status: 400 }
      );
    }

    await prisma.customer.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
