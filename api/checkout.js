// POST /api/checkout {product, full_name, email} -> {payment_url}
// Price comes from the server-side map in _lib.js, never from the client.
"use strict";
const lib = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return lib.sendJson(res, 405, { error: "method_not_allowed" });
  if (!lib.configured()) return lib.sendJson(res, 500, { error: "not_configured" });

  const body = await lib.readJsonBody(req);
  const product = String(body.product || "");
  const fullName = String(body.full_name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const info = lib.PRODUCTS[product];
  if (!info) return lib.sendJson(res, 400, { error: "unknown_product" });
  if (!fullName) return lib.sendJson(res, 400, { error: "name_required" });
  if (!lib.validEmail(email)) return lib.sendJson(res, 400, { error: "email_invalid" });

  const r = await lib.uddokta("/api/checkout-v2", {
    full_name: fullName,
    email,
    amount: String(info.price),
    metadata: { product, email },
    redirect_url: lib.SITE + "/payment/success/?product=" + encodeURIComponent(product),
    cancel_url: lib.SITE + info.page,
    return_type: "GET",
  });
  const paymentUrl = r.data && r.data.payment_url;
  if (!r.ok || !paymentUrl) {
    return lib.sendJson(res, 502, { error: "checkout_failed" });
  }
  // Last path segment of payment_url is the invoice_id (verified live).
  const invoiceId = String(paymentUrl).replace(/\/+$/, "").split("/").pop();

  // Record the order; if this fails the buyer can still pay — /api/verify
  // reconstructs the order from UddoktaPay metadata.
  let recorded = true;
  try {
    const ins = await lib.insertOrder({
      invoice_id: invoiceId,
      product,
      email,
      full_name: fullName,
      amount: info.price,
      status: "initiated",
    });
    recorded = ins.ok; if(!ins.ok) console.error("order insert failed", ins.status, JSON.stringify(ins.data).slice(0,300));
  } catch (e) { recorded = false; }

  return lib.sendJson(res, 200, { payment_url: paymentUrl, invoice_id: invoiceId, recorded });
};
