import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ALLOWED_KIOSK_ROLES = ["specialist", "buffet"];
const ALLOWED_BINDER_ROLES = [
  "owner",
  "general_manager",
  "operations_manager",
  "manager",
  "specialist",
  "buffet",
];

const USERNAME_ALIASES: Record<string, string[]> = {
  hossam: ["hossam", "spec-hossam"],
  bibo: ["ahmed-bibo", "bibo", "bebo"],
  bebo: ["ahmed-bibo", "bebo", "bibo"],
  "ahmed-bibo": ["ahmed-bibo"],
  shimaa: ["shimaa", "madam-shimaa"],
};

function resolveUsernameCandidates(raw: string): string[] {
  const clean = raw.trim().toLowerCase();
  return USERNAME_ALIASES[clean] || [clean];
}

function buildSafeUser(user: any) {
  return {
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
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");

    const branches = await prisma.branch.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, code: true },
    });

    if (!branchId) {
      return NextResponse.json({ success: true, branches, staff: [] });
    }

    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        branchId,
        role: { in: ALLOWED_KIOSK_ROLES },
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
        specialistProfile: {
          include: {
            tickets: {
              where: { status: { in: ["IN_CHAIR", "WAITING"] } },
              select: { id: true, status: true, customerName: true },
            },
          },
        },
      },
      orderBy: [{ createdAt: "asc" }],
    });

    const staff = users
      .map((u) => {
        const spec = u.specialistProfile;
        const activeTickets = spec?.tickets || [];
        const inChairTicket = activeTickets.find((t) => t.status === "IN_CHAIR");
        const waitingCount = activeTickets.filter((t) => t.status === "WAITING").length;

        return {
          userId: u.id,
          name: spec?.name || u.name,
          role: u.role,
          branchId: u.branchId,
          branchName: u.branch?.name || null,
          specialistId: spec?.id || null,
          photo: spec?.photo || null,
          title: spec?.title || (u.role === "buffet" ? "مسئول بوفيه وضيافة" : "أخصائي عناية"),
          chairNumber: spec?.chairNumber || null,
          status: inChairTicket ? "WITH_CLIENT" : spec?.status || "AVAILABLE",
          activeCustomer: inChairTicket?.customerName || null,
          waitingCount,
          pinLength: u.pin ? u.pin.length : 6,
        };
      })
      .sort((a, b) => (a.chairNumber ?? 999) - (b.chairNumber ?? 999));

    return NextResponse.json({ success: true, branches, staff });
  } catch (error: any) {
    console.error("Kiosk GET error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    const settings = await prisma.systemSettings.findFirst();
    const isLocked = settings?.systemLocked || false;

    // 1. First-time Tablet Branch Binding (full credentials verified)
    if (action === "BIND_TABLET") {
      const { username, password, pin } = body;
      if (!username?.trim() || !password?.trim()) {
        return NextResponse.json(
          { success: false, error: "يرجى إدخال اسم المستخدم وكلمة المرور" },
          { status: 400 }
        );
      }

      const user = await prisma.user.findFirst({
        where: { username: { in: resolveUsernameCandidates(username) } },
        include: { branch: true, specialistProfile: true },
      });

      if (!user || !user.isActive) {
        return NextResponse.json(
          { success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة" },
          { status: 401 }
        );
      }

      if (!user.passwordHash || user.passwordHash !== password.trim()) {
        return NextResponse.json(
          { success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة" },
          { status: 401 }
        );
      }

      if (user.pin && (!pin?.trim() || user.pin !== pin.trim())) {
        return NextResponse.json(
          { success: false, error: "رمز الـ PIN السري غير صحيح" },
          { status: 401 }
        );
      }

      if (!ALLOWED_BINDER_ROLES.includes(user.role)) {
        return NextResponse.json(
          { success: false, error: "هذا الحساب غير مصرح له بتفعيل تابلت المختصين" },
          { status: 403 }
        );
      }

      const branches = await prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, code: true },
      });

      return NextResponse.json({
        success: true,
        user: buildSafeUser(user),
        branches,
      });
    }

    // 2. Unbind / Switch Tablet Branch (manager or owner credentials required)
    if (action === "UNBIND_TABLET") {
      const { username, password, pin } = body;
      if (!username?.trim() || !password?.trim()) {
        return NextResponse.json(
          { success: false, error: "يرجى إدخال بيانات المدير أو المالك" },
          { status: 400 }
        );
      }

      const user = await prisma.user.findFirst({
        where: { username: { in: resolveUsernameCandidates(username) } },
      });

      if (
        !user ||
        !user.isActive ||
        user.passwordHash !== password.trim() ||
        (user.pin && user.pin !== pin?.trim()) ||
        !["owner", "general_manager", "operations_manager", "manager"].includes(user.role)
      ) {
        return NextResponse.json(
          { success: false, error: "بيانات الإدارة أو رمز الـ PIN غير صحيح" },
          { status: 401 }
        );
      }

      return NextResponse.json({ success: true });
    }

    // 3. Quick PIN Unlock for a Specialist Tile on the Shared Branch Tablet
    if (action === "PIN_UNLOCK") {
      const { userId, pin, branchId } = body;
      if (!userId || !pin?.trim()) {
        return NextResponse.json(
          { success: false, error: "يرجى اختيار الحساب وإدخال رمز الـ PIN" },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { branch: true, specialistProfile: true },
      });

      if (!user || !user.isActive) {
        return NextResponse.json(
          { success: false, error: "هذا الحساب غير مفعل حالياً" },
          { status: 403 }
        );
      }

      if (branchId && user.branchId && user.branchId !== branchId) {
        return NextResponse.json(
          { success: false, error: "هذا الحساب غير تابع لهذا الفرع" },
          { status: 403 }
        );
      }

      if (isLocked && user.role !== "owner") {
        return NextResponse.json(
          {
            success: false,
            error: settings?.lockMessage || "تم إيقاف النظام مؤقتاً بواسطة الإدارة",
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

      return NextResponse.json({
        success: true,
        user: buildSafeUser(user),
      });
    }

    return NextResponse.json({ success: false, error: "عملية غير معروفة" }, { status: 400 });
  } catch (error: any) {
    console.error("Kiosk POST error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
