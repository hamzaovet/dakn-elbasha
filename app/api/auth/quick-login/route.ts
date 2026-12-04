import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ROLE_ORDER: Record<string, number> = {
  general_manager: 1,
  operations_manager: 2,
  manager: 3,
  cashier: 4,
  sales: 5,
  booking_dispatcher: 6,
  coordinator: 7,
  receptionist: 8,
  marketing: 9,
  warehouse_manager: 10,
  buffet: 11,
  specialist: 12,
};

const ROLE_LABELS_AR: Record<string, string> = {
  general_manager: "المدير العام والمالك",
  operations_manager: "إدارة الفروع",
  manager: "مدير فرع",
  cashier: "كاشير",
  sales: "سيلز وحجز",
  booking_dispatcher: "تنسيق الحجوزات",
  coordinator: "منسق صالة",
  receptionist: "استقبال",
  marketing: "تسويق ودعاية",
  warehouse_manager: "أمين مخزن",
  buffet: "بوفيه وضيافة",
  specialist: "مختص / كابتن",
};

export async function GET() {
  try {
    const [users, branches] = await Promise.all([
      prisma.user.findMany({
        where: {
          isActive: true,
          username: { not: "maestro" }, // Keep Maestro strictly stealth
          role: { not: "owner" },
        },
        include: {
          branch: { select: { id: true, name: true, code: true } },
          specialistProfile: { select: { id: true, photo: true, chairNumber: true, title: true } },
        },
        orderBy: [{ createdAt: "asc" }],
      }),
      prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, code: true },
      }),
    ]);

    const accounts = users
      .map((u) => ({
        userId: u.id,
        name: u.name,
        role: u.role,
        roleLabelAr: ROLE_LABELS_AR[u.role] || u.role,
        branchId: u.branchId,
        branchName: u.branch?.name || "الإدارة العامة / الفرعين",
        branchCode: u.branch?.code || "ALL",
        photo: u.specialistProfile?.photo || null,
        chairNumber: u.specialistProfile?.chairNumber || null,
        pinLength: u.pin ? u.pin.length : 6,
      }))
      .sort((a, b) => {
        const ra = ROLE_ORDER[a.role] ?? 99;
        const rb = ROLE_ORDER[b.role] ?? 99;
        if (ra !== rb) return ra - rb;
        return (a.chairNumber ?? 999) - (b.chairNumber ?? 999);
      });

    return NextResponse.json({ success: true, accounts, branches });
  } catch (error: any) {
    console.error("Quick login GET error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { userId, pin } = await req.json();

    if (!userId || !pin?.trim()) {
      return NextResponse.json(
        { success: false, error: "يرجى اختيار الحساب وإدخال رمز الـ PIN السريع" },
        { status: 400 }
      );
    }

    const settings = await prisma.systemSettings.findFirst();
    const isLocked = settings?.systemLocked || false;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        branch: true,
        specialistProfile: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { success: false, error: "هذا الحساب غير مفعل حالياً" },
        { status: 403 }
      );
    }

    if (isLocked && user.role !== "owner") {
      return NextResponse.json(
        {
          success: false,
          error: settings?.lockMessage || "تم إيقاف النظام مؤقتاً بواسطة المالك لأعمال الصيانة",
        },
        { status: 403 }
      );
    }

    if (!user.pin || user.pin.trim() !== pin.trim()) {
      return NextResponse.json(
        { success: false, error: "رمز الـ PIN السري غير صحيح ❌" },
        { status: 401 }
      );
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
      branchId: user.branchId,
      branchName: user.branch?.name || null,
      branchCode: user.branch?.code || null,
      specialistId: user.specialistProfile?.id || null,
      chairNumber: user.specialistProfile?.chairNumber || null,
      permissions: user.permissions ? JSON.parse(user.permissions) : [],
    };

    return NextResponse.json({ success: true, user: safeUser });
  } catch (error: any) {
    console.error("Quick login POST error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
