import assert from "node:assert/strict";
import { test } from "node:test";
import { createCashfreeRefund, getCashfreeRefund, type CashfreeConfig } from "./cashfree-core";

const config: CashfreeConfig = { appId: "test-app", secretKey: "test-secret", mode: "sandbox" };

test("Cashfree refund initiation uses the provider order and unique refund reference", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedBody: Record<string, unknown> = {};
  globalThis.fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return Response.json({ refund_id: "QTRABC123", refund_status: "PENDING", cf_refund_id: "cf-1" });
  };
  try {
    const refund = await createCashfreeRefund(config, { orderId: "order/123", refundId: "QTRABC123", amount: 10.5, note: "Customer request" });
    assert.equal(requestedUrl, "https://sandbox.cashfree.com/pg/orders/order%2F123/refunds");
    assert.deepEqual(requestedBody, { refund_amount: 10.5, refund_id: "QTRABC123", refund_note: "Customer request", refund_speed: "STANDARD" });
    assert.equal(refund.refund_status, "PENDING");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cashfree refund initiation rejects an unverified response reference", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ refund_id: "different-id", refund_status: "SUCCESS" });
  try {
    await assert.rejects(() => createCashfreeRefund(config, { orderId: "order-1", refundId: "QTRABC123", amount: 10, note: "Reason" }), /could not be verified/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Cashfree refund refresh reads only the configured order and refund reference", async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = "";
  let requestedMethod = "";
  globalThis.fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedMethod = init?.method ?? "GET";
    return Response.json({ refund_id: "QTRABC123", refund_status: "SUCCESS", refund_arn: "bank-ref" });
  };
  try {
    const refund = await getCashfreeRefund(config, "cashfree-order", "QTRABC123");
    assert.equal(requestedUrl, "https://sandbox.cashfree.com/pg/orders/cashfree-order/refunds/QTRABC123");
    assert.equal(requestedMethod, "GET");
    assert.equal(refund.refund_status, "SUCCESS");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
