CREATE TABLE "AppDownloadMetric" ("app" TEXT NOT NULL, "total" INTEGER NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "AppDownloadMetric_pkey" PRIMARY KEY ("app"));
