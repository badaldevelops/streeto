import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MAX_BANNER_BYTES = 380 * 1024;

function isAllowedImage(contentType: string, bytes: Uint8Array) {
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    return bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  }
  if (contentType === "image/webp") {
    return bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "BUSINESS_ADMIN" || !user.companyId) {
    return NextResponse.json({ error: "Business admin access is required." }, { status: user ? 403 : 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose a menu image to upload." }, { status: 400 });
  }
  const image = form.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json({ error: "Choose a menu image to upload." }, { status: 400 });
  }
  if (image.size > MAX_BANNER_BYTES) {
    return NextResponse.json({ error: "The optimized image must be 380 KB or smaller." }, { status: 413 });
  }

  const data = new Uint8Array(await image.arrayBuffer());
  if (!isAllowedImage(image.type, data)) {
    return NextResponse.json({ error: "Upload a valid JPG, PNG, or WebP image." }, { status: 400 });
  }

  try {
    const banner = await prisma.companyMenuBanner.upsert({
      where: { companyId: user.companyId },
      create: { companyId: user.companyId, contentType: image.type, data },
      update: { contentType: image.type, data, updatedAt: new Date() },
      select: { updatedAt: true },
    });
    return NextResponse.json({ success: true, updatedAt: banner.updatedAt.toISOString() });
  } catch (error) {
    console.error("Save business menu banner error:", error);
    return NextResponse.json({ error: "Unable to save the menu image." }, { status: 500 });
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user || user.role !== "BUSINESS_ADMIN" || !user.companyId) {
    return NextResponse.json({ error: "Business admin access is required." }, { status: user ? 403 : 401 });
  }
  try {
    await prisma.companyMenuBanner.deleteMany({ where: { companyId: user.companyId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Remove business menu banner error:", error);
    return NextResponse.json({ error: "Unable to remove the menu image." }, { status: 500 });
  }
}
