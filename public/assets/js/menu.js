/* ==========================================================
   Menu — the Brands dropdown, the phone menu (☰) and social links
   Uses: utils.js, templates.js (socialLinks), views/list.js (brandsFor)
   ========================================================== */

/* ---- Brands: built from the products, so new brands show up by themselves ---- */

/** Brand links for one category: /?brand=Dell#shop */
function brandLinks(cat) {
  const list = categoryProducts(cat);
  const path = CATEGORY_INFO[cat].path;
  return brandsFor(list).map((b) => {
    const n = list.filter((p) => p.brand === b).length;
    const url = `${path}?brand=${encodeURIComponent(b)}#shop`;
    return `<a href="${escapeHtml(url)}">${escapeHtml(b)} <span>${n}</span></a>`;
  }).join("");
}

function renderBrandMenus() {
  const columns = [["laptop", "Laptops"], ["desktop", "Desktops"]]
    .filter(([cat]) => categoryProducts(cat).length);

  // Desktop: dropdown under "Brands"
  $("brands-panel").innerHTML = columns.map(([cat, label]) => `
    <div class="nav-panel-col">
      <h3>${label}</h3>
      ${brandLinks(cat)}
      <a class="nav-panel-all" href="${CATEGORY_INFO[cat].path}">All ${label.toLowerCase()} →</a>
    </div>`).join("");

  // Phone: chips inside the ☰ menu
  $("menu-brands").innerHTML = columns.map(([cat, label]) => `
    <div class="menu-section">
      <h3>${label} by brand</h3>
      <div class="menu-chips">${brandLinks(cat)}</div>
    </div>`).join("");
}

/* ---- Brands dropdown ---- */
function openBrands(open) {
  $("brands-panel").hidden = !open;
  $("brands-btn").setAttribute("aria-expanded", String(open));
  $("brands-drop").classList.toggle("open", open);
}

$("brands-btn").addEventListener("click", () => openBrands($("brands-panel").hidden));

// Close when clicking a link in it, or anywhere outside it
document.addEventListener("click", (e) => {
  if ($("brands-panel").hidden) return;
  if (e.target.closest("#brands-panel a") || !e.target.closest("#brands-drop")) openBrands(false);
});

// Close when keyboard focus leaves it
$("brands-drop").addEventListener("focusout", (e) => {
  if (!$("brands-drop").contains(e.relatedTarget)) openBrands(false);
});


/* ---- Phone menu (☰) ---- */
function openMenu(open) {
  const drawer = $("menu");
  if (drawer.classList.contains("show") === open) return;

  drawer.classList.toggle("show", open);
  drawer.setAttribute("aria-hidden", String(!open));
  drawer.toggleAttribute("inert", !open); // closed: links can't be tabbed to
  $("menu-open").setAttribute("aria-expanded", String(open));
  $("shade").classList.toggle("show", open);
  document.body.classList.toggle("no-scroll", open);

  if (open) $("menu-close").focus();
  else $("menu-open").focus({ preventScroll: true });
}

$("menu-open").addEventListener("click", () => openMenu(true));
$("menu-close").addEventListener("click", () => openMenu(false));

// Any link in the menu goes somewhere: close the menu
$("menu").addEventListener("click", (e) => {
  if (e.target.closest("a")) openMenu(false);
});

// The menu is for phones: close it if the window grows wide
matchMedia("(min-width: 761px)").addEventListener("change", (e) => {
  if (e.matches) openMenu(false);
});


/* ---- Social links (admin → Settings) ---- */
function renderSocial(links) {
  const html = socialLinks(links);
  document.querySelectorAll("[data-social]").forEach((el) => (el.innerHTML = html));
  document.querySelectorAll("[data-social-wrap]").forEach((el) => (el.hidden = !html));
}
