/* ==========================================================
   Utils — small helpers shared by every other script
   ========================================================== */

/** Get an element by id */
const $ = (id) => document.getElementById(id);

/** Make text safe to put inside HTML */
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

/** 1299 → "$1,299" */
const usd = (n) => "$" + n.toLocaleString("en-US");

/** How much a product is discounted (0 if not on sale) */
const discount = (p) => (p.was ? p.was - p.price : 0);
