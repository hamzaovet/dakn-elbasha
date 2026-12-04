import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "Missing image id" }, { status: 400 });
    }

    const record = await prisma.uploadedImage.findUnique({
      where: { id },
      select: { mimeType: true, data: true },
    });

    if (!record) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const buffer = Buffer.from(record.data, "base64");
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": record.mimeType || "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Error reading image" }, { status: 500 });
  }
}
