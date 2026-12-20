// Shared helpers for UddoktaPay automation (Vercel serverless functions).
// Secrets come only from environment variables:
//   UDDOKTAPAY_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
"use strict";
const crypto = require("crypto");

const SITE = "https://md-rubel-portfolio.vercel.app";
const UDDOKTAPAY_BASE = "https://mdrubel.paymently.io";

// Server-side price map — the client never sends an amount.
const PRODUCTS = {
  "newsletter": {
    price: 299,
    label: "Business Info Insight — সাপ্তাহিক নিউজলেটার (১ বছর)",
    page: "/newsletter/",
    files: [],
  },
  "meta-master-book": {
    price: 299,
    label: "Meta Master — সম্পূর্ণ বই (PDF)",
    page: "/meta-master/",
    files: [{ file: "meta-master-book.pdf", label: "Meta Master বই (PDF) ডাউনলোড করুন" }],
  },
  "meta-master-bundle": {
    price: 350,
    label: "Meta Master — Complete Toolkit Bundle",
    page: "/meta-master/",
    files: [
      { file: "meta-master-book.pdf", label: "Meta Master বই (PDF) ডাউনলোড করুন" },
      { file: "winning-creative-lab.pdf", label: "Winning Creative Lab (PDF) ডাউনলোড করুন" },
      { file: "meta-master-templates.pdf", label: "Templates Pack (PDF) ডাউনলোড করুন" },
      { file: "meta-master-workbook.pdf", label: "Workbook ও Checklist (PDF) ডাউনলোড করুন" },
      { file: "meta-master-calculator.xlsx", label: "Calculator (Excel) ডাউনলোড করুন" },
    ],
  },
  "meta-master-website": {
    price: 5000,
    label: "Meta Master + ওয়েবসাইট তৈরি",
    page: "/meta-master/",
    files: [{ file: "meta-master-book.pdf", label: "Meta Master বই (PDF) ডাউনলোড করুন" }],
  },
};

function env() {
  return {
    apiKey: process.env.UDDOKTAPAY_API_KEY || "",
    sbUrl: (process.env.SUPABASE_URL || "").replace(/\/+$/, ""),
    sbKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  };
}

function configured() {
  const e = env();
  return Boolean(e.apiKey && e.sbUrl && e.sbKey);
}

function sendJson(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (e) { return {}; }
}

function validEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// ---- Supabase REST (service role; RLS bypassed, never exposed to browser) ----
async function sb(path, options) {
  const e = env();
  const res = await fetch(e.sbUrl + path, {
    method: (options && options.method) || "GET",
    headers: Object.assign({
      apikey: e.sbKey,
      // New sb_secret_ keys authenticate via apikey only; legacy JWTs need Bearer too.
      ...(e.sbKey.startsWith("sb_") ? {} : { Authorization: "Bearer " + e.sbKey }),
      "Content-Type": "application/json",
    }, (options && options.headers) || {}),
    body: options && options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (err) { data = text; }
  return { status: res.status, ok: res.ok, data };
}

async function getOrder(invoiceId) {
  const r = await sb("/rest/v1/orders?invoice_id=eq." + encodeURIComponent(invoiceId) + "&select=*&limit=1");
  if (!r.ok || !Array.isArray(r.data) || !r.data.length) return null;
  return r.data[0];
}

async function insertOrder(row) {
  return sb("/rest/v1/orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: row,
  });
}

async function patchOrder(invoiceId, patch) {
  return sb("/rest/v1/orders?invoice_id=eq." + encodeURIComponent(invoiceId), {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: patch,
  });
}

// ---- UddoktaPay ----
async function uddokta(path, body) {
  const e = env();
  const res = await fetch(UDDOKTAPAY_BASE + path, {
    method: "POST",
    headers: {
      "RT-UDDOKTAPAY-API-KEY": e.apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (err) { data = null; }
  return { status: res.status, ok: res.ok, data };
}

// Pure decision logic for verify (unit-tested with mocked responses).
// order: row from orders table or null; v: verify-payment response body.
function decideVerify(order, v) {
  if (!v || typeof v !== "object") return { outcome: "error" };
  const status = String(v.status || "").toUpperCase();
  const meta = (v.metadata && typeof v.metadata === "object") ? v.metadata : {};
  const product = (order && order.product) || meta.product || null;
  if (!product || !PRODUCTS[product]) return { outcome: "unknown_product", status };
  if (meta.product && meta.product !== product) return { outcome: "mismatch", status, product };
  if (status !== "COMPLETED") {
    return { outcome: status === "ERROR" ? "failed" : "pending", status, product };
  }
  const paidAmount = Number(v.amount);
  if (!isFinite(paidAmount) || Math.abs(paidAmount - PRODUCTS[product].price) > 0.01) {
    return { outcome: "amount_mismatch", status, product, paidAmount };
  }
  if (order && Number(order.amount) !== PRODUCTS[product].price) {
    return { outcome: "amount_mismatch", status, product };
  }
  return { outcome: "paid", status, product };
}

function newToken() {
  return crypto.randomBytes(24).toString("hex");
}

module.exports = {
  SITE, UDDOKTAPAY_BASE, PRODUCTS, env, configured, sendJson, readJsonBody,
  validEmail, sb, getOrder, insertOrder, patchOrder, uddokta, decideVerify, newToken,
};
