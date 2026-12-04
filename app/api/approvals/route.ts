import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendPushNotifications } from "@/lib/push";
import { performTicketEdit, performTicketRefund } from "@/lib/ticket-mutations";

export const dynamic = "force-dynamic";

const BIG_FOUR_ROLES = new Set(["owner", "general_manager", "operations_manager"]);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");
    const status = searchParams.get("status");
    const requestType = searchParams.get("requestType");
    const ticketId = searchParams.get("ticketId");

    const where: any = {};
    if (branchId && branchId !== "ALL") where.branchId = branchId;
    if (status) {
      where.status = status.includes(",") ? { in: status.split(",") } : status;
    }
    if (requestType) where.requestType = requestType;
    if (ticketId) where.ticketId = ticketId;

    const requests = await prisma.approvalRequest.findMany({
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
    const {
      requestType, // TICKET_REFUND | TICKET_EDIT | ADVANCE_REQUEST
      branchId,
      cashierId,
      cashierName,
      ticketId,
      ticketNumber,
      customerName,
      originalAmount,
      proposedAmount,
      specialistId,
      specialistName,
      requestedAmount,
      reason,
      payload,
    } = body;

    if (!requestType || !branchId) {
      return NextResponse.json(
        { success: false, error: "نوع الطلب والفرع مطلوبان" },
        { status: 400 }
      );
    }

    if (requestType === "ADVANCE_REQUEST") {
      if (!specialistId || !requestedAmount || Number(requestedAmount) <= 0) {
        return NextResponse.json(
          { success: false, error: "يرجى اختيار المختص وتحديد مبلغ السلفة المطلوب" },
          { status: 400 }
        );
      }
    } else if (!ticketId) {
      return NextResponse.json(
        { success: false, error: "معرف الشيك مطلوب لإرسال الطلب" },
        { status: 400 }
      );
    }

    // Prevent duplicate identical pending request for same ticket
    if (ticketId) {
      const existingPending = await prisma.approvalRequest.findFirst({
        where: { ticketId, requestType, status: "PENDING" },
      });
      if (existingPending) {
        return NextResponse.json(
          {
            success: false,
            error: "يوجد بالفعل طلب معلق من هذا النوع لنفس الشيك بانتظار قرار الأربعة الكبار ⏳",
          },
          { status: 400 }
        );
      }
    }

    const requestRecord = await prisma.approvalRequest.create({
      data: {
        requestType,
        branchId,
        cashierId: cashierId || null,
        cashierName: cashierName?.trim() || "كاشير الفرع",
        ticketId: ticketId || null,
        ticketNumber: ticketNumber || null,
        customerName: customerName?.trim() || null,
        originalAmount: originalAmount !== undefined ? Number(originalAmount) : null,
        proposedAmount: proposedAmount !== undefined ? Number(proposedAmount) : null,
        specialistId: specialistId || null,
        specialistName: specialistName?.trim() || null,
        requestedAmount: requestedAmount !== undefined ? Number(requestedAmount) : null,
        reason: reason?.trim() || (requestType === "ADVANCE_REQUEST" ? "سلفة نقدية" : "مراجعة إدارية"),
        payload:
          payload === undefined
            ? "{}"
            : typeof payload === "string"
            ? payload
            : JSON.stringify(payload),
        status: "PENDING",
      },
      include: {
        branch: { select: { id: true, name: true, code: true } },
      },
    });

    const pushTitle =
      requestType === "TICKET_REFUND"
        ? `↩️ طلب استرجاع شيك #${ticketNumber} (-${originalAmount} ج)`
        : requestType === "TICKET_EDIT"
        ? `✏️ طلب تعديل شيك #${ticketNumber} (${originalAmount} ← ${proposedAmount} ج)`
        : `💸 طلب سلفة كاش لـ ${specialistName || "مختص"} (${requestedAmount} ج)`;

    await sendPushNotifications(
      { roles: ["OWNER", "ADMIN"] },
      {
        title: pushTitle,
        body: `${requestRecord.branch?.name || ""} • الكاشير: ${requestRecord.cashierName} • السبب: ${requestRecord.reason}`,
        url: "/admin",
        tag: `basha-approval-${requestRecord.id}`,
        requireInteraction: true,
      }
    );

    return NextResponse.json({ success: true, approvalRequest: requestRecord });
  } catch (error: any) {
    console.error("Approval POST error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, action, decision, actorUserId, approvedAmount, managerNotes } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "معرف الطلب مطلوب" }, { status: 400 });
    }

    const reqRecord = await prisma.approvalRequest.findUnique({
      where: { id },
      include: { branch: { select: { id: true, name: true } } },
    });

    if (!reqRecord) {
      return NextResponse.json({ success: false, error: "الطلب غير موجود" }, { status: 404 });
    }

    // ---------------------------------------------------------
    // 1. BIG FOUR DECISION (ACCEPT | MODIFY | REJECT)
    // ---------------------------------------------------------
    if (decision) {
      const actor = actorUserId
        ? await prisma.user.findUnique({
            where: { id: actorUserId },
            select: { id: true, name: true, role: true, isActive: true },
          })
        : null;

      if (!actor || !actor.isActive || !BIG_FOUR_ROLES.has(actor.role)) {
        return NextResponse.json(
          {
            success: false,
            error: "قرار الموافقة أو الرفض مقتصر على الإدارة العليا فقط (الأربعة الكبار)",
          },
          { status: 403 }
        );
      }

      if (reqRecord.status !== "PENDING") {
        return NextResponse.json(
          { success: false, error: "تمت معالجة هذا الطلب مسبقاً" },
          { status: 400 }
        );
      }

      let nextStatus = "APPROVED";
      let finalApprovedAmt = reqRecord.requestedAmount ?? null;

      if (decision === "REJECT") {
        nextStatus = "REJECTED";
      } else if (
        decision === "MODIFY" &&
        reqRecord.requestType === "ADVANCE_REQUEST" &&
        approvedAmount !== undefined
      ) {
        const num = Number(approvedAmount);
        if (!num || num <= 0) {
          return NextResponse.json(
            { success: false, error: "مبلغ السلفة المعدل يجب أن يكون أكبر من صفر" },
            { status: 400 }
          );
        }
        finalApprovedAmt = num;
        nextStatus = num !== reqRecord.requestedAmount ? "MODIFIED" : "APPROVED";
      }

      const updated = await prisma.approvalRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          approvedAmount: finalApprovedAmt,
          reviewedByUserId: actor.id,
          reviewedByName: actor.name,
          managerNotes: managerNotes?.trim() || null,
          reviewedAt: new Date(),
        },
        include: { branch: { select: { id: true, name: true, code: true } } },
      });

      const decisionLabel =
        nextStatus === "REJECTED"
          ? `❌ تم رفض طلب ${reqRecord.requestType === "ADVANCE_REQUEST" ? "السلفة" : `#${reqRecord.ticketNumber}`}`
          : nextStatus === "MODIFIED"
          ? `✏️ تمت الموافقة على السلفة بمبلغ معدل (${finalApprovedAmt} ج.م)`
          : `✅ تمت الموافقة على الطلب`;

      await sendPushNotifications(
        { branchId: reqRecord.branchId },
        {
          title: decisionLabel,
          body: `بواسطة ${actor.name} — متاح للكاشير التنفيذ الآن في نقطة البيع`,
          url: "/pos",
          tag: `basha-approval-res-${reqRecord.id}`,
        }
      );

      return NextResponse.json({ success: true, approvalRequest: updated });
    }

    // ---------------------------------------------------------
    // 2. CASHIER EXECUTES AFTER BIG FOUR APPROVAL
    // ---------------------------------------------------------
    if (action === "EXECUTE") {
      if (reqRecord.status === "EXECUTED") {
        return NextResponse.json(
          { success: false, error: "تم تنفيذ هذا الطلب مسبقاً بالفعل ✅" },
          { status: 400 }
        );
      }
      if (reqRecord.status !== "APPROVED" && reqRecord.status !== "MODIFIED") {
        return NextResponse.json(
          {
            success: false,
            error:
              reqRecord.status === "REJECTED"
                ? "لا يمكن التنفيذ لأن الطلب مرفوض من الإدارة ❌"
                : "بانتظار موافقة أحد الأربعة الكبار قبل التنفيذ ⏳",
          },
          { status: 403 }
        );
      }

      const actorStamp = `${reqRecord.cashierName} (موافقة: ${reqRecord.reviewedByName || "الإدارة العليا"})`;
      let executionResult: any = {};

      if (reqRecord.requestType === "TICKET_REFUND") {
        if (!reqRecord.ticketId) {
          return NextResponse.json({ success: false, error: "معرف الشيك غير موجود" }, { status: 400 });
        }
        executionResult = await performTicketRefund({
          ticketId: reqRecord.ticketId,
          actorName: actorStamp,
          reason: reqRecord.reason,
        });
      } else if (reqRecord.requestType === "TICKET_EDIT") {
        if (!reqRecord.ticketId) {
          return NextResponse.json({ success: false, error: "معرف الشيك غير موجود" }, { status: 400 });
        }
        let parsedPayload: any = {};
        try {
          parsedPayload = JSON.parse(reqRecord.payload || "{}");
        } catch {}

        executionResult = await performTicketEdit({
          ticketId: reqRecord.ticketId,
          actorName: actorStamp,
          customerName: parsedPayload.customerName,
          customerPhone: parsedPayload.customerPhone,
          specialistId: parsedPayload.specialistId,
          paymentMethod: parsedPayload.paymentMethod,
          services: parsedPayload.services,
          retailItems: parsedPayload.retailItems,
          discount: parsedPayload.discount,
          tipAmount: parsedPayload.tipAmount,
          reason: reqRecord.reason,
        });
      } else if (reqRecord.requestType === "ADVANCE_REQUEST") {
        if (!reqRecord.specialistId) {
          return NextResponse.json({ success: false, error: "معرف المختص غير موجود" }, { status: 400 });
        }
        const payoutAmount = Number(reqRecord.approvedAmount ?? reqRecord.requestedAmount ?? 0);
        if (payoutAmount <= 0) {
          return NextResponse.json({ success: false, error: "مبلغ السلفة غير صالح" }, { status: 400 });
        }

        const ledger = await prisma.specialistLedger.create({
          data: {
            specialistId: reqRecord.specialistId,
            branchId: reqRecord.branchId,
            type: "ADVANCE_WITHDRAWAL",
            amount: payoutAmount,
            notes: `${reqRecord.reason} (موافقة: ${reqRecord.reviewedByName || "الإدارة"})`,
            recordedBy: actorStamp,
          },
        });
        executionResult = {
          ledger,
          message: `تم صرف السلفة المعتمدة (${payoutAmount} ج.م) لـ (${reqRecord.specialistName || "المختص"}) وخصمها من الدرج 💸`,
        };
      }

      const updatedReq = await prisma.approvalRequest.update({
        where: { id },
        data: {
          status: "EXECUTED",
          executedAt: new Date(),
        },
        include: { branch: { select: { id: true, name: true, code: true } } },
      });

      return NextResponse.json({
        success: true,
        approvalRequest: updatedReq,
        ...executionResult,
      });
    }

    return NextResponse.json({ success: false, error: "إجراء غير مدعوم" }, { status: 400 });
  } catch (error: any) {
    console.error("Approval PATCH error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
