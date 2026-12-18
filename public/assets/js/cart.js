/* ==========================================================
   Cart — items, totals, drawer and checkout
   Uses: api.js, utils.js, templates.js, ui.js (showToast)
   Shared by every page: items are stored by product code
   in this browser (localStorage).
   ========================================================== */

const CART_KEY = "nova-cart-v2";

let cart = {}; // { productCode: quantity } — filled by initCart()

/* ---- Storage ---- */
function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    // drop products that no longer exist
    for (const code of Object.keys(saved)) {
      if (!PRODUCT_BY_CODE[code]) delete saved[code];
    }
    return saved;
  } catch (e) {
    return {};
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (e) {
    /* storage not available: cart lasts for this visit only */
  }
}

/** Call once products have loaded */
function initCart() {
  cart = loadCart();
  renderCart();
}

/* ---- Actions ---- */
function addToCart(code) {
  if (!PRODUCT_BY_CODE[code]) return;
  cart[code] = (cart[code] || 0) + 1;
  renderCart();
}

function removeOne(code) {
  cart[code] -= 1;
  if (cart[code] <= 0) delete cart[code];
  renderCart();
}

function checkout() {
  if (!Object.keys(cart).length) {
    showToast("Your cart is empty");
    return;
  }
  cart = {};
  renderCart();
  openCart(false);
  showToast("Demo order placed. No payment taken.");
}

/* ---- Drawing ---- */
function renderCart() {
  const codes = Object.keys(cart);
  const count = codes.reduce((n, c) => n + cart[c], 0);
  const total = codes.reduce((t, c) => t + cart[c] * PRODUCT_BY_CODE[c].price, 0);

  $("cart-items").innerHTML = codes.length
    ? codes.map((c) => cartRow(PRODUCT_BY_CODE[c], cart[c])).join("")
    : `<p class="empty">Your cart is empty.</p>`;

  $("cart-count").textContent = count;
  $("cart-total").textContent = usd(total);
  saveCart();
}

function openCart(open) {
  const drawer = $("cart");
  if (drawer.classList.contains("show") === open) return;

  drawer.classList.toggle("show", open);
  drawer.setAttribute("aria-hidden", String(!open));
  $("shade").classList.toggle("show", open);
  document.body.classList.toggle("no-scroll", open); // page behind stays still

  if (open) $("cart-close").focus();
  else $("cart-open").focus({ preventScroll: true });
}

/* Keep the cart in step when another tab changes it */
addEventListener("storage", (e) => {
  if (e.key !== CART_KEY) return;
  cart = loadCart();
  renderCart();
});
