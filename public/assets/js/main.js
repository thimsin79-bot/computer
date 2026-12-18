/* ==========================================================
   Main — starts the store: registers views, wires up buttons
   Load last (it is the end of the app bundle).
   ========================================================== */

/* ---- Views ---- */
route("/", listView("laptop"));
route("/desktops", listView("desktop"));
route("/deals", dealsView);
route("/search", searchView);
route("/product/:code", productView);
setNotFound(notFoundView);


/* ---- Buttons drawn by the views ---- */
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const d = btn.dataset;

  if (d.brand) {
    setBrand(d.brand);
  } else if (d.add != null) {
    addToCart(d.add);
    if (!btn.closest(".qty")) {
      const p = PRODUCT_BY_CODE[d.add];
      showToast(`${p.brand} ${p.name} added to cart`, { label: "View cart", run: () => openCart(true) });
    }
  } else if (d.minus != null) {
    removeOne(d.minus);
  } else if ("deals" in d) {
    navigate("/deals");
  }
});

document.addEventListener("change", (e) => {
  if (e.target.id === "sort") setSort(e.target.value);
});


/* ---- Search box ----
   Typing filters what is on screen. Enter searches the whole store. */
$("search").addEventListener("input", (e) => {
  const q = e.target.value;
  if (currentList) {
    setListQuery(q);
  } else if (location.pathname === "/search") {
    const clean = q.trim();
    renderSearchResults(clean);
    history.replaceState(history.state, "", "/search" + (clean ? "?q=" + encodeURIComponent(clean) : ""));
  }
});

$("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("search").value.trim();
  if (currentList) LIST_STATE[currentList].query = ""; // the list stays unfiltered when you come back
  navigate("/search" + (q ? "?q=" + encodeURIComponent(q) : ""));
  $("search").blur(); // closes the phone keyboard
});


/* ---- Cart drawer ---- */
$("cart-open").addEventListener("click", () => openCart(true));
$("cart-close").addEventListener("click", () => openCart(false));
$("shade").addEventListener("click", () => {
  openCart(false);
  openMenu(false);
});
$("checkout").addEventListener("click", checkout);

addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  openCart(false);
  openMenu(false);
  openBrands(false);
});


/* ---- Fresh data: when the tab comes back after a minute, ask the server ---- */
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible" || Date.now() - productsLoadedAt < 60000) return;
  try {
    await loadProducts({ fresh: true });
  } catch (e) {
    return; // keep showing what we have
  }
  initCart();
  renderBrandMenus();
  if (currentList) {
    renderChips();
    renderList();
  } else {
    renderRoute();
  }
});


/* ---- Start ---- */
(async () => {
  try {
    await loadProducts();
  } catch (err) {
    $("app").innerHTML = `<div class="wrap">${loadErrorHtml(err)}</div>`;
    return;
  }
  initCart();
  renderBrandMenus();
  renderSocial(window.__NOVA__?.social);
  startRouter();
})();
