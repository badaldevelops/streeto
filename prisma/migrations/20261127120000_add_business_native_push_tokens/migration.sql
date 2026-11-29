CREATE TABLE "BusinessNativePushToken" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BusinessNativePushToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BusinessNativePushToken_token_key" ON "BusinessNativePushToken"("token");
CREATE INDEX "BusinessNativePushToken_companyId_idx" ON "BusinessNativePushToken"("companyId");
CREATE INDEX "BusinessNativePushToken_userId_idx" ON "BusinessNativePushToken"("userId");

ALTER TABLE "BusinessNativePushToken"
    ADD CONSTRAINT "BusinessNativePushToken_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessNativePushToken"
    ADD CONSTRAINT "BusinessNativePushToken_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
