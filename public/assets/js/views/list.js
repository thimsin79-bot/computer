/* ==========================================================
   List view — laptops (/) and desktops (/desktops)
   Hero, brand chips, sort, and products grouped by brand.
   Filters are remembered per category while the page is open.
   ========================================================== */

const CATEGORY_INFO = {
  laptop: {
    path: "/",
    label: "laptops",
    title: "Laptops",
    heading: "Laptops for study, work and play",
    intro: "Seven brands, honest specs, real warranties. Compare models side by side and check out in a minute.",
    image: "/assets/images/hero-laptop.svg",
    imageAlt: "Laptop illustration",
    perks: ["Official warranty", "Same-day delivery", "Pay on delivery"],
  },
  desktop: {
    path: "/desktops",
    label: "desktops",
    title: "Desktops",
    heading: "Desktops for office, home and gaming",
    intro: "Towers, mini PCs and all-in-ones. Compare specs, pick a size that fits your desk and check out in a minute.",
    image: "/assets/images/hero-desktop.svg",
    imageAlt: "Desktop computer illustration",
    perks: ["Official warranty", "Free setup on all-in-ones", "Pay on delivery"],
  },
};

const SORTERS = {
  low:  (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  deal: (a, b) => discount(b) - discount(a),
};

/* Filters for each category: { brand, sort, query } */
const LIST_STATE = {
  laptop:  { brand: "All", sort: "brand", query: "" },
  desktop: { brand: "All", sort: "brand", query: "" },
};

/* Category of the list on screen, or null on other views */
let currentList = null;

const categoryProducts = (cat) => PRODUCTS.filter((p) => p.category === cat);

/** Known brands first (in BRAND_COLORS order), then any new ones */
function brandsFor(list) {
  return [...Object.keys(BRAND_COLORS), ...list.map((p) => p.brand).sort()]
    .filter((b, i, all) => all.indexOf(b) === i && list.some((p) => p.brand === b));
}

/* ---- Drawing ---- */

function renderChips() {
  const state = LIST_STATE[currentList];
  const brands = brandsFor(categoryProducts(currentList));
  $("chips").innerHTML = ["All", ...brands]
    .map((b) => `<button class="chip${state.brand === b ? " active" : ""}" data-brand="${escapeHtml(b)}"
                  aria-pressed="${state.brand === b}">${escapeHtml(b)}</button>`)
    .join("");
}

function renderList() {
  const cat = currentList;
  const state = LIST_STATE[cat];
  const info = CATEGORY_INFO[cat];
  const all = categoryProducts(cat);
  const q = state.query.toLowerCase();

  const list = all.filter((p) =>
    (state.brand === "All" || p.brand === state.brand) &&
    (!q || searchText(p).includes(q)));

  if (!list.length) {
    $("list").innerHTML = state.query
      ? `<p class="empty">No ${info.label} match “${escapeHtml(state.query)}”.</p>`
      : `<p class="empty">No ${info.label} in stock right now.</p>`;
    return;
  }

  if (state.sort === "brand") {
    $("list").innerHTML = brandsFor(list).map((brand) => {
      const group = list.filter((p) => p.brand === brand);
      const from = Math.min(...group.map((p) => p.price));
      return productSection(brand, `${group.length} models · from ${usd(from)}`, group);
    }).join("");
  } else {
    const sorted = [...list].sort(SORTERS[state.sort]);
    $("list").innerHTML = productSection("All " + info.label, `${sorted.length} models`, sorted);
  }
}

function sortOptions(selected) {
  return [
    ["brand", "Sort: by brand"],
    ["low", "Price: low to high"],
    ["high", "Price: high to low"],
    ["deal", "Biggest discount"],
  ].map(([v, label]) => `<option value="${v}"${v === selected ? " selected" : ""}>${label}</option>`).join("");
}

/* ---- The view ---- */

/** Brand from ?brand= (any letter case), or "All" */
function brandFromQuery(cat, query) {
  const wanted = (query?.get("brand") || "").toLowerCase();
  return brandsFor(categoryProducts(cat)).find((b) => b.toLowerCase() === wanted) || "All";
}

function listView(cat) {
  return (params, query) => {
    const info = CATEGORY_INFO[cat];
    const state = LIST_STATE[cat];
    currentList = cat;
    state.brand = brandFromQuery(cat, query); // the URL says which brand: /?brand=Dell

    $("app").innerHTML = `
      <section class="hero">
        <div class="wrap">
          <div>
            <h1>${info.heading}</h1>
            <p>${info.intro}</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="#shop">Shop ${info.label}</a>
              <button class="btn btn-ghost" data-deals>See today's deals</button>
            </div>
            <div class="perks">${info.perks.map((p) => `<span>${p}</span>`).join("")}</div>
          </div>
          <img class="hero-art" src="${info.image}" width="520" height="330" alt="${info.imageAlt}" fetchpriority="high">
        </div>
      </section>

      <div class="wrap shop" id="shop">
        <div class="toolbar">
          <div class="chips" id="chips" role="group" aria-label="Brand"></div>
          <select id="sort" aria-label="Sort by">${sortOptions(state.sort)}</select>
        </div>
        <div id="list"></div>
      </div>`;

    $("search").value = state.query;
    renderChips();
    renderList();
    return { title: info.title, nav: cat };
  };
}

/* ---- Actions (called from main.js) ---- */

function setBrand(brand) {
  LIST_STATE[currentList].brand = brand;
  // Keep the URL in step, so Back and shared links keep the brand
  const path = CATEGORY_INFO[currentList].path;
  history.replaceState(history.state, "", brand === "All" ? path : `${path}?brand=${encodeURIComponent(brand)}`);
  ROUTER.currentUrl = location.pathname + location.search;
  renderChips();
  renderList();
}

function setSort(sort) {
  LIST_STATE[currentList].sort = sort;
  $("sort").value = sort;
  renderList();
}

function setListQuery(text) {
  LIST_STATE[currentList].query = text.trim();
  renderList();
}
