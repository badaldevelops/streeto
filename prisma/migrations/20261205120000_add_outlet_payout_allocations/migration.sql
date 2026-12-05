CREATE TABLE "OutletPayoutAllocation" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OutletPayoutAllocation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OutletPayoutAllocation_requestId_paymentId_key"
ON "OutletPayoutAllocation"("requestId", "paymentId");

CREATE INDEX "OutletPayoutAllocation_paymentId_idx"
ON "OutletPayoutAllocation"("paymentId");

ALTER TABLE "OutletPayoutAllocation"
ADD CONSTRAINT "OutletPayoutAllocation_requestId_fkey"
FOREIGN KEY ("requestId") REFERENCES "OutletPayoutRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OutletPayoutAllocation"
ADD CONSTRAINT "OutletPayoutAllocation_paymentId_fkey"
FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
