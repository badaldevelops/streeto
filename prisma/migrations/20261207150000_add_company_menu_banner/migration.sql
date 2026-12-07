CREATE TABLE "CompanyMenuBanner" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyMenuBanner_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CompanyMenuBanner_companyId_key" ON "CompanyMenuBanner"("companyId");

ALTER TABLE "CompanyMenuBanner"
ADD CONSTRAINT "CompanyMenuBanner_companyId_fkey"
FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
