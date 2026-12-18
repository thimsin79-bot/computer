/* ==========================================================
   Validate — checks product data sent to the API
   Returns { product, errors }. errors is {} when everything is fine.
   ========================================================== */

const TEXT_FIELDS = ["brand", "name", "code", "form", "cpu", "ram", "storage",
                     "screen", "gpu", "os", "weight", "warranty"];
const REQUIRED = ["brand", "name", "code", "cpu", "ram", "storage", "screen", "os"];
const CATEGORIES = ["laptop", "desktop"];
const FORMS = ["Tower", "Mini PC", "All-in-One"];
const MAX_TEXT = 120;
const MAX_PRICE = 100000;

function validateProduct(input) {
  const body = input && typeof input === "object" ? input : {};
  const errors = {};
  const product = {};

  // Category
  product.category = body.category;
  if (!CATEGORIES.includes(product.category)) errors.category = "Choose laptop or desktop";

  // Text fields: trimmed, empty → left out
  for (const name of TEXT_FIELDS) {
    const value = body[name] == null ? "" : String(body[name]).trim();
    if (value.length > MAX_TEXT) errors[name] = `Keep it under ${MAX_TEXT} characters`;
    if (value) product[name] = value;
  }
  for (const name of REQUIRED) {
    if (!product[name]) errors[name] = "Required";
  }

  // Code: letters, digits and dashes only (it is used in URLs)
  if (product.code && !/^[A-Za-z0-9-]{2,30}$/.test(product.code)) {
    errors.code = "Use 2–30 letters, digits or dashes";
  }

  // Category-only fields
  if (product.category === "desktop") {
    delete product.weight;
    product.form = product.form || "Tower";
    if (!FORMS.includes(product.form)) errors.form = "Choose Tower, Mini PC or All-in-One";
  } else {
    delete product.form;
  }

  // Prices: whole dollars
  product.price = Number(body.price);
  if (!Number.isInteger(product.price) || product.price < 1 || product.price > MAX_PRICE) {
    errors.price = `Enter a whole number from 1 to ${MAX_PRICE}`;
  }

  if (body.was != null && body.was !== "") {
    product.was = Number(body.was);
    if (!Number.isInteger(product.was) || product.was > MAX_PRICE) {
      errors.was = "Enter a whole number";
    } else if (product.was <= product.price) {
      errors.was = "Must be higher than the price";
    }
  }

  return { product, errors };
}

/* ---- Admin accounts ---- */

const USERNAME_RULE = /^[A-Za-z0-9._-]{3,30}$/;

/** Problem with a username, or "" if it's fine */
function usernameError(username) {
  return USERNAME_RULE.test(username) ? "" : "Use 3–30 letters, digits, dots, dashes or underscores";
}

/** Problem with a new password, or "" if it's fine */
function passwordError(password) {
  if (password.length < 8) return "Use at least 8 characters";
  if (password.length > 200) return "Keep it under 200 characters";
  return "";
}

module.exports = { validateProduct, usernameError, passwordError };
