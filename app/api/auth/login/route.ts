import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { username, password, pin } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: "برجاء إدخال اسم المستخدم وكلمة المرور" },
        { status: 400 }
      );
    }

    // Check System Lock (Master Kill Switch)
    const settings = await prisma.systemSettings.findFirst();
    const isLocked = settings?.systemLocked || false;

    const cleanUsername = username.trim().toLowerCase();

    // Flexible username alias resolution
    const aliasMap: Record<string, string[]> = {
      hossam: ["hossam", "spec-hossam"],
      bibo: ["ahmed-bibo", "bibo", "bebo"],
      bebo: ["ahmed-bibo", "bebo", "bibo"],
      "ahmed-bibo": ["ahmed-bibo"],
      shimaa: ["shimaa", "madam-shimaa"],
      nada: ["nada"],
      saja: ["saja"],
      samah: ["samah"],
      sales1: ["sales1"],
      sales2: ["sales2"],
    };

    const searchUsernames = aliasMap[cleanUsername] || [cleanUsername];

    // Find User
    const user = await prisma.user.findFirst({
      where: { username: { in: searchUsernames } },
      include: {
        branch: true,
        specialistProfile: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة" },
        { status: 401 }
      );
    }

    // Strict Unique Password Check
    if (!user.passwordHash || user.passwordHash !== password.trim()) {
      return NextResponse.json(
        { success: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة" },
        { status: 401 }
      );
    }

    // Strict Unique PIN Check
    if (user.pin && pin && user.pin !== pin.trim()) {
      return NextResponse.json(
        { success: false, error: "رمز الـ PIN السري غير صحيح" },
        { status: 401 }
      );
    }
    if (user.pin && !pin?.trim()) {
      return NextResponse.json(
        { success: false, error: "يرجى إدخال رمز الـ PIN السري الخاص بحسابك" },
        { status: 401 }
      );
    }

    // Check User Active Status
    if (!user.isActive) {
      return NextResponse.json(
        { success: false, error: "تم تعطيل هذا الحساب من قِبل إدارة مجموعة الباشا VIP" },
        { status: 403 }
      );
    }

    // If System is Locked, only owner (Maestro) can log in
    if (isLocked && user.role !== "owner") {
      return NextResponse.json(
        {
          success: false,
          error: settings?.lockMessage || "تم إيقاف النظام مؤقتاً بواسطة المالك لأعمال الصيانة",
        },
        { status: 403 }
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
    console.error("Login error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
