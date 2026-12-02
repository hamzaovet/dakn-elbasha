import { NextRequest, NextResponse } from "next/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

const DRIVER_CATALOG = [
  {
    id: "xprinter",
    name: "تعريف طابعات إكس برنتر الرسمية (Xprinter Official Windows Driver)",
    vendor: "Xprinter Technology (Official Package)",
    version: "2025.10.22.01",
    compatibility: "Windows 7, 8, 10, 11 (32-bit & 64-bit)",
    supportedModels: [
      "XP-Q808K",
      "XP-80C",
      "XP-N160M",
      "XP-Q800",
      "XP-350B",
      "XP-365B",
      "XP-370B",
      "XP-420B",
      "XP-58IIH",
      "All POS-80 & POS-58 series",
    ],
    recommendedFor: "التعريف الرسمي المعتمد لطابعة XP-Q808K وطابعات الفواتير 80mm والـ XP-370BM (وضع الإيصالات)",
    downloadUrl: "/drivers/Xprinter_POS80_Windows_Driver.zip",
    fallbackUrl: "https://www.xprintertech.com/blog/xprinter-receipt-pos-thermal-printer-downloads",
    isDirectDownload: true,
    instructions: [
      "اضغط على زر التحميل لتنزيل الحزمة الرسمية (Xprinter_POS80_Windows_Driver.zip) وفك الضغط عنها.",
      "شغّل ملف التثبيت (Xprinter.receipt.driver.2025.10.22.01.exe) كمسؤول (Run as Administrator).",
      "اختر نوع المنفذ USB ثم اختر موديل الطابعة (XP-80 للطابعة XP-Q808K أو لمحاكاة إيصالات XP-370BM).",
      "فعّل خيار (Set as Default Printer) واضغط Install ثم Test Page للتأكد من خروج الورقة.",
    ],
  },
  {
    id: "xprinter-xp370b",
    name: "تعريف طابعة الباركود والملصقات Xprinter XP-370B / XP-370BM",
    vendor: "Xprinter Tech / Seagull Scientific",
    version: "Label & Dual Mode",
    compatibility: "Windows 7, 8, 10, 11 (32/64-bit)",
    supportedModels: ["XP-370B", "XP-370BM", "XP-365B", "XP-350B", "4BARCODE TSPL"],
    recommendedFor: "للطباعة على ملصقات الباركود (TSPL) واستيكر 80mm لطابعة XP-370B / XP-370BM",
    downloadUrl: "https://www.xprintertech.com/xp-370b-drivers",
    fallbackUrl: "https://www.bartendersoftware.com/resources/printer-drivers/xprinter/xprinter-xp-370b",
    isDirectDownload: false,
    instructions: [
      "افتح صفحة التعريف الرسمية لطابعة XP-370B وحمّل حزمة Windows Driver (ملصقات + إيصالات).",
      "وصل الطابعة بكابل الـ USB وتأكد من اختيار منفذ USBPRINT الصحيح (مثل USB005).",
      "إذا كنت تستخدم بكرة فواتير 80mm عادية يمكنك استخدام تعريف Xprinter XP-80 مباشرة، وإذا كنت تستخدم استيكر باركود فاختر تعريف XP-370B (TSPL).",
      "اضغط باستمرار على زر FEED أثناء تشغيل الطاقة لمعايرة مقاس الاستيكر أوتوماتيكياً.",
    ],
  },
  {
    id: "rongta",
    name: "تعريف طابعات رونجتا الحرارية (Rongta Thermal POS Driver)",
    vendor: "Rongta Technology Co.",
    version: "Official Portal",
    compatibility: "Windows 7, 8, 10, 11 (32/64-bit)",
    supportedModels: ["RP326", "RP80", "RP58", "RP328", "Rongta 80mm Series"],
    recommendedFor: "طابعات الكاشير رونجتا الشائعة في الفروع",
    downloadUrl: "https://www.rongtaglobal.com/",
    fallbackUrl: "https://www.rongtatech.com/",
    isDirectDownload: false,
    instructions: [
      "افتح بوابة رونجتا الرسمية وانتقل إلى قسم Support ➔ Driver Download.",
      "اختر طراز الطابعة (80mm Receipt Printer Driver) وحمّل حزمة الويندوز.",
      "اختر منفذ USB الموصل به الطابعة واضغط Install.",
    ],
  },
  {
    id: "epson",
    name: "تعريف إبسون الرسمي (Epson Thermal POS Support)",
    vendor: "Seiko Epson Corp.",
    version: "APD Official Portal",
    compatibility: "Windows 8, 10, 11 (32/64-bit)",
    supportedModels: ["TM-T20", "TM-T20II", "TM-T20III", "TM-T88V", "TM-T82", "TM-m30"],
    recommendedFor: "طابعات إبسون الأصلية عالية الاعتمادية",
    downloadUrl: "https://epson.com/Support/Point-of-Sale/Thermal-Printers/sh/s2",
    fallbackUrl: "https://epson.com",
    isDirectDownload: false,
    instructions: [
      "اختر موديل طابعة إبسون من صفحة الدعم الرسمية وحمّل حزمة Epson APD.",
      "اختر موديل TM-T20 أو TM-T88 وحدد منفذ USB أثناء التثبيت.",
      "اضغط Next لإنهاء التثبيت واختبار الطباعة.",
    ],
  },
  {
    id: "zadig",
    name: "أداة زاديج لمعالجة منافذ الـ USB (Zadig USB Driver Tool)",
    vendor: "Akeo Consulting / libwdi",
    version: "v2.9",
    compatibility: "Windows 7, 8, 10, 11",
    supportedModels: ["للمتخصصين: إصلاح تعارضات USB غير المعروفة / WinUSB"],
    recommendedFor: "تُستخدم فقط إذا ظهر علامة تعجب صفراء في Device Manager (لا تستبدل تعريف POS-80 لو ظاهر طبيعي)",
    downloadUrl: "https://github.com/pbatard/libwdi/releases/download/v1.5.1/zadig-2.9.exe",
    fallbackUrl: "https://zadig.akeo.ie/",
    isDirectDownload: true,
    instructions: [
      "افتح الأداة واضغط Options ➔ List All Devices فقط عند وجود خطأ تعريف.",
      "تُستخدم لإصلاح تعريفات USB المفقودة أو تمكين اتصال WebUSB المباشر عند الحاجة.",
    ],
  },
];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const shouldDownload = searchParams.get("download") === "true";

  if (type) {
    const driver = DRIVER_CATALOG.find((d) => d.id === type.toLowerCase());
    if (!driver) {
      return NextResponse.json(
        { success: false, error: "نوع التعريف المطلوب غير موجود." },
        { status: 404, headers: corsHeaders }
      );
    }

    if (shouldDownload) {
      const target = driver.downloadUrl.startsWith("/")
        ? new URL(driver.downloadUrl, req.url).toString()
        : driver.downloadUrl;
      return NextResponse.redirect(target, { headers: corsHeaders });
    }

    return NextResponse.json({ success: true, driver }, { headers: corsHeaders });
  }

  return NextResponse.json(
    {
      success: true,
      catalog: DRIVER_CATALOG,
      totalDrivers: DRIVER_CATALOG.length,
      note: "يمكن تنزيل تعريف Xprinter الرسمي مباشرة من /drivers/Xprinter_POS80_Windows_Driver.zip",
    },
    { headers: corsHeaders }
  );
}
