import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const downloadFiles = {
  business: "qtoo-business.apk",
  customer: "qtoo-customer.apk",
} as const;

export async function GET(
  request: Request,
  context: RouteContext<"/api/app-downloads/[app]">
) {
  const { app } = await context.params;
  if (!Object.hasOwn(downloadFiles, app)) {
    return NextResponse.json({ error: "App not found." }, { status: 404 });
  }

  const appName = app as keyof typeof downloadFiles;
  try {
    await prisma.appDownloadMetric.upsert({
      where: { app: appName },
      create: { app: appName, total: 1 },
      update: { total: { increment: 1 } },
    });
  } catch (error) {
    console.error("App download metric error:", error);
  }

  return NextResponse.redirect(
    new URL(`/downloads/${downloadFiles[appName]}`, request.url),
    302
  );
}
