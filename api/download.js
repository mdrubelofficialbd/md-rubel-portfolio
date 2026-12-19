// GET /api/download?token=...&file=... -> redirect to a short-lived
// Supabase Storage signed URL from the private 'products' bucket.
"use strict";
const lib = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "GET") return lib.sendJson(res, 405, { error: "method_not_allowed" });
  if (!lib.configured()) return lib.sendJson(res, 500, { error: "not_configured" });

  const url = new URL(req.url, lib.SITE);
  const token = url.searchParams.get("token") || "";
  const file = url.searchParams.get("file") || "";
  if (!token || !file) return lib.sendJson(res, 400, { error: "token_and_file_required" });

  const r = await lib.sb(
    "/rest/v1/orders?download_token=eq." + encodeURIComponent(token) + "&select=*&limit=1");
  const order = (r.ok && Array.isArray(r.data) && r.data[0]) || null;
  if (!order || order.status !== "paid") {
    return lib.sendJson(res, 403, { error: "invalid_token" });
  }
  if (order.token_expires_at && new Date(order.token_expires_at).getTime() < Date.now()) {
    return lib.sendJson(res, 403, { error: "token_expired" });
  }
  const info = lib.PRODUCTS[order.product];
  const allowed = info && info.files.some((f) => f.file === file);
  if (!allowed) return lib.sendJson(res, 403, { error: "file_not_in_product" });

  const sign = await lib.sb(
    "/storage/v1/object/sign/products/" + file.split("/").map(encodeURIComponent).join("/"),
    { method: "POST", body: { expiresIn: 3600 } });
  const signed = sign.data && (sign.data.signedURL || sign.data.signedUrl);
  if (!sign.ok || !signed) return lib.sendJson(res, 502, { error: "sign_failed" });

  res.statusCode = 302;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Location", lib.env().sbUrl + "/storage/v1" + signed);
  res.end();
};
