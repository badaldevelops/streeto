-- Add indexes for Super Admin list and summary queries. Existing rows are unchanged.
CREATE INDEX IF NOT EXISTS "Company_verificationStatus_verificationSubmittedAt_idx"
  ON "Company"("verificationStatus", "verificationSubmittedAt");
CREATE INDEX IF NOT EXISTS "Company_isActive_createdAt_idx"
  ON "Company"("isActive", "createdAt");
CREATE INDEX IF NOT EXISTS "Company_foodLicenseExpiry_idx"
  ON "Company"("foodLicenseExpiry");

CREATE INDEX IF NOT EXISTS "Outlet_city_name_id_idx"
  ON "Outlet"("city", "name", "id");
CREATE INDEX IF NOT EXISTS "Outlet_companyId_isActive_idx"
  ON "Outlet"("companyId", "isActive");

CREATE INDEX IF NOT EXISTS "User_role_createdAt_idx"
  ON "User"("role", "createdAt");
CREATE INDEX IF NOT EXISTS "User_companyId_role_idx"
  ON "User"("companyId", "role");
CREATE INDEX IF NOT EXISTS "User_outletId_role_idx"
  ON "User"("outletId", "role");

CREATE INDEX IF NOT EXISTS "Order_createdAt_id_idx"
  ON "Order"("createdAt", "id");
CREATE INDEX IF NOT EXISTS "Order_status_createdAt_idx"
  ON "Order"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_outletId_createdAt_idx"
  ON "Order"("outletId", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_customerId_createdAt_idx"
  ON "Order"("customerId", "createdAt");

CREATE INDEX IF NOT EXISTS "Payment_status_createdAt_idx"
  ON "Payment"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Payment_method_status_createdAt_idx"
  ON "Payment"("method", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Payment_outletPayoutStatus_createdAt_idx"
  ON "Payment"("outletPayoutStatus", "createdAt");
