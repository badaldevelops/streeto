import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ companyId: string }> }
) {
  const { companyId } = await params;
  if (!companyId || companyId.length > 64) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const banner = await prisma.companyMenuBanner.findUnique({
      where: { companyId },
      select: { contentType: true, data: true },
    });
    if (!banner) return new Response("Not found", { status: 404 });

    return new Response(new Uint8Array(banner.data), {
      headers: {
        "Content-Type": banner.contentType,
        "Content-Length": String(banner.data.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    console.error("Load customer menu banner error:", error);
    return new Response("Unable to load image", { status: 500 });
  }
}
