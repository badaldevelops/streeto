import {
  type CashfreeConfig,
  createCashfreeOrder,
  getCashfreeVendor,
  getCashfreeOrder,
  createCashfreeRefund,
  getCashfreeRefund,
  saveCashfreeVendor,
  verifyCashfreeWebhook,
} from "./cashfree-core";

function getConfig(): CashfreeConfig | null {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secretKey) return null;
  return {
    appId,
    secretKey,
    mode: process.env.CASHFREE_MODE === "production" ? "production" : "sandbox",
  };
}

export function getCashfreeConfig() {
  return getConfig();
}

export function getCashfreeMode() {
  return getConfig()?.mode ?? null;
}

export async function startCashfreeOrder(input: Parameters<typeof createCashfreeOrder>[1]) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return createCashfreeOrder(config, input);
}

export async function fetchCashfreeOrder(orderId: string) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return getCashfreeOrder(config, orderId);
}

export async function initiateCashfreeRefund(input: Parameters<typeof createCashfreeRefund>[1]) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return createCashfreeRefund(config, input);
}

export async function fetchCashfreeRefund(orderId: string, refundId: string) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return getCashfreeRefund(config, orderId, refundId);
}

export async function validateCashfreeWebhook(
  rawBody: string,
  timestamp: string,
  signature: string
) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return verifyCashfreeWebhook(config.secretKey, rawBody, timestamp, signature);
}

export async function registerCashfreeVendor(
  input: Parameters<typeof saveCashfreeVendor>[1]
) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return saveCashfreeVendor(config, input);
}

export async function fetchCashfreeVendor(vendorId: string) {
  const config = getConfig();
  if (!config) throw new Error("Cashfree credentials are not configured.");
  return getCashfreeVendor(config, vendorId);
}
