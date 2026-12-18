/* ==========================================================
   API — talks to the Node server, holds the product list
   Load first on every page.
   ========================================================== */

/* Screen colours for each brand's drawing: [light, dark] */
const BRAND_COLORS = {
  Acer:   ["#83c96f", "#1e7f5c"],
  ASUS:   ["#4fb3ff", "#2d4bd1"],
  Dell:   ["#6fd3ff", "#0a6fa8"],
  HP:     ["#ffb36b", "#e0447a"],
  Lenovo: ["#ff7a7a", "#9b2c5c"],
  AOC:    ["#b48cff", "#4d3ab0"],
  MSI:    ["#ff5a5a", "#5a0f22"],
};

/* Colours for a brand not listed above */
const DEFAULT_COLORS = ["#9fc0cc", "#47616c"];

/**
 * Call the API. Returns the JSON reply, or throws an Error with
 * .status (HTTP code) and .data (the server's JSON, e.g. { error, errors }).
 */
async function api(method, url, body) {
  const options = { method, headers: { Accept: "application/json" } };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, options);
  } catch (e) {
    const err = new Error("Can't reach the server. Is it running?");
    err.status = 0;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/* ---- Product list for the store ---- */
let PRODUCTS = [];
let PRODUCT_BY_CODE = {};
let productsLoadedAt = 0;

function setProducts(list) {
  PRODUCTS = list;
  PRODUCT_BY_CODE = Object.fromEntries(list.map((p) => [p.code, p]));
  productsLoadedAt = Date.now();
}

/**
 * Get every product. The store page arrives with the list built in
 * (window.__NOVA__), so the first call needs no request.
 * Pass { fresh: true } to ask the server again.
 */
async function loadProducts({ fresh = false } = {}) {
  const embedded = window.__NOVA__?.products;
  if (!fresh && embedded && !productsLoadedAt) {
    setProducts(embedded);
  } else {
    setProducts(await api("GET", "/api/products"));
  }
  return PRODUCTS;
}

/** Link to a product's own page */
const productUrl = (code) => "/product/" + encodeURIComponent(code);
