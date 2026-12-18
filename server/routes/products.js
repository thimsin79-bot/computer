/* ==========================================================
   Product routes — /api/products

   Public (store pages):
     GET    /                 list  (?category=laptop&brand=Acer&q=ryzen)
     GET    /:code            one product

   Admin only (must be logged in):
     POST   /                 create
     PUT    /:code            update
     DELETE /:code            delete (returns the deleted product, for undo)
     POST   /import           replace everything  { products: [...] }
     POST   /reset            back to the sample catalogue
   ========================================================== */

const express = require("express");
const products = require("../models/products");
const { validateProduct } = require("../validate");
const { requireAdmin } = require("../middleware/auth");

const router = express.Router();

const notFound = (res) => res.status(404).json({ error: "Product not found" });

/* ---- Public ---- */

router.get("/", (req, res) => {
  const { category, brand, q } = req.query;
  res.json(products.list({
    category: typeof category === "string" ? category : undefined,
    brand: typeof brand === "string" ? brand : undefined,
    q: typeof q === "string" ? q.trim() : undefined,
  }));
});

router.get("/:code", (req, res) => {
  const product = products.getByCode(req.params.code);
  if (!product) return notFound(res);
  res.json(product);
});

/* ---- Admin ---- */

// Bulk routes come before "/:code" routes that use the same method
router.post("/import", requireAdmin, (req, res) => {
  const list = req.body?.products;
  if (!Array.isArray(list) || !list.length) {
    return res.status(400).json({ error: "Send { products: [...] } with at least one product" });
  }

  const clean = [];
  const seen = new Set();
  for (const [i, item] of list.entries()) {
    const { product, errors } = validateProduct(item);
    const key = String(product.code || "").toLowerCase();
    if (seen.has(key)) errors.code = "Used twice in the file";
    if (Object.keys(errors).length) {
      return res.status(400).json({ error: `Product ${i + 1} (${product.code || "no code"}) is invalid`, errors });
    }
    seen.add(key);
    clean.push(product);
  }

  res.json({ count: products.replaceAll(clean) });
});

router.post("/reset", requireAdmin, (req, res) => {
  res.json({ count: products.resetToSeed() });
});

router.post("/", requireAdmin, (req, res) => {
  const { product, errors } = validateProduct(req.body);
  if (product.code && products.exists(product.code)) errors.code = "Another product uses this code";
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the form", errors });

  res.status(201).json(products.create(product));
});

router.put("/:code", requireAdmin, (req, res) => {
  const oldCode = req.params.code;
  if (!products.exists(oldCode)) return notFound(res);

  const { product, errors } = validateProduct(req.body);
  const codeChanged = product.code && product.code.toLowerCase() !== oldCode.toLowerCase();
  if (codeChanged && products.exists(product.code)) errors.code = "Another product uses this code";
  if (Object.keys(errors).length) return res.status(400).json({ error: "Check the form", errors });

  res.json(products.update(oldCode, product));
});

router.delete("/:code", requireAdmin, (req, res) => {
  const deleted = products.remove(req.params.code);
  if (!deleted) return notFound(res);
  res.json(deleted);
});

module.exports = router;
