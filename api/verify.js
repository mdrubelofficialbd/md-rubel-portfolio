// POST /api/verify {invoice_id} -> {status, product, files?|newsletter?}
// Idempotent: repeat calls return the same download token.
"use strict";
const lib = require("./_lib");

async function ensureSubscriber(order, v) {
  const started = new Date();
  const expires = new Date(started);
  expires.setFullYear(expires.getFullYear() + 1);
  // Unique invoice_id in subscribers makes this insert idempotent.
  await lib.sb("/rest/v1/subscribers?on_conflict=invoice_id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: {
      email: order.email,
      name: order.full_name || v.full_name || null,
      invoice_id: order.invoice_id,
      started_at: started.toISOString(),
      expires_at: expires.toISOString(),
    },
  });
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return lib.sendJson(res, 405, { error: "method_not_allowed" });
  if (!lib.configured()) return lib.sendJson(res, 500, { error: "not_configured" });

  const body = await lib.readJsonBody(req);
  const invoiceId = String(body.invoice_id || "").trim();
  if (!invoiceId || invoiceId.length > 200) {
    return lib.sendJson(res, 400, { error: "invoice_required" });
  }

  let order = null;
  try { order = await lib.getOrder(invoiceId); } catch (e) { order = null; }

  const r = await lib.uddokta("/api/verify-payment", { invoice_id: invoiceId });
  if (!r.ok || !r.data) return lib.sendJson(res, 502, { error: "verify_failed" });
  const v = r.data;
  const decision = lib.decideVerify(order, v);

  if (decision.outcome !== "paid") {
    return lib.sendJson(res, 200, {
      status: decision.outcome, // pending | failed | amount_mismatch | mismatch | unknown_product
      product: decision.product || null,
    });
  }

  const product = decision.product;
  const info = lib.PRODUCTS[product];

  // Reconstruct the order if the checkout-time insert never landed.
  if (!order) {
    const meta = (v.metadata && typeof v.metadata === "object") ? v.metadata : {};
    const ins = await lib.insertOrder({
      invoice_id: invoiceId,
      product,
      email: String(meta.email || v.email || "").toLowerCase(),
      full_name: v.full_name || null,
      amount: info.price,
      status: "initiated",
    });
    order = (ins.ok && Array.isArray(ins.data) && ins.data[0]) || {
      invoice_id: invoiceId, product,
      email: String(meta.email || v.email || "").toLowerCase(),
      full_name: v.full_name || null, amount: info.price,
    };
  }

  // Mark paid once; create the download token once (7-day expiry).
  let token = order.download_token || null;
  if (order.status !== "paid" || (info.files.length && !token)) {
    const patch = {
      status: "paid",
      paid_at: order.paid_at || new Date().toISOString(),
      sender_number: v.sender_number || null,
      transaction_id: v.transaction_id || null,
    };
    if (info.files.length && !token) {
      token = lib.newToken();
      patch.download_token = token;
      patch.token_expires_at = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    }
    const patched = await lib.patchOrder(invoiceId, patch);
    if (patched.ok && Array.isArray(patched.data) && patched.data[0]) {
      order = patched.data[0];
      token = order.download_token || token;
    }
  }

  if (product === "newsletter") {
    try { await ensureSubscriber(order, v); } catch (e) { /* welcome still shown */ }
    return lib.sendJson(res, 200, { status: "paid", product, newsletter: true, email: order.email });
  }

  const files = info.files.map((f) => ({
    label: f.label,
    url: "/api/download?token=" + encodeURIComponent(token || "") +
         "&file=" + encodeURIComponent(f.file),
  }));
  return lib.sendJson(res, 200, {
    status: "paid", product, files,
    token_expires_at: order.token_expires_at || null,
  });
};
