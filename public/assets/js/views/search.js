/* ==========================================================
   Search view (/search?q=...) and Deals view (/deals)
   Both show products from every category, one section per category.
   ========================================================== */

/** Text that search looks through */
const searchText = (p) =>
  [p.brand, p.name, p.code, p.cpu, p.ram, p.storage, p.screen, p.gpu, p.os, p.form]
    .join(" ").toLowerCase();

/** One section per category, in a fixed order */
function sectionsByCategory(list, info) {
  return ["laptop", "desktop"].map((cat) => {
    const group = list.filter((p) => p.category === cat);
    return group.length ? productSection(CATEGORY_INFO[cat].title, info(group), group) : "";
  }).join("");
}

/* ---- Search ---- */

function renderSearchResults(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? PRODUCTS.filter((p) => words.every((w) => searchText(p).includes(w))) : [];

  $("search-count").textContent = !words.length
    ? "Type in the search box to find laptops and desktops."
    : `${found.length} result${found.length === 1 ? "" : "s"} for “${q}”`;

  $("results").innerHTML = found.length
    ? sectionsByCategory(found, (g) => `${g.length} found`)
    : words.length ? `<p class="empty">Nothing matches. Try a brand (Dell), a CPU (i5, Ryzen) or a size (14").</p>` : "";
}

function searchView(params, query) {
  currentList = null;
  const q = (query.get("q") || "").trim();

  $("app").innerHTML = `
    <div class="wrap page">
      <div class="page-head">
        <h1>Search</h1>
        <p class="page-sub" id="search-count"></p>
      </div>
      <div id="results"></div>
    </div>`;

  $("search").value = q;
  renderSearchResults(q);
  return { title: q ? `“${q}”` : "Search", nav: null };
}

/* ---- Deals ---- */

function dealsView() {
  currentList = null;
  const deals = PRODUCTS.filter((p) => p.was).sort((a, b) => discount(b) - discount(a));
  const best = deals[0];

  $("app").innerHTML = `
    <div class="wrap page">
      <div class="page-head">
        <h1>Deals</h1>
        <p class="page-sub">${deals.length
          ? `${deals.length} products on sale${best ? ` · save up to ${usd(discount(best))}` : ""}`
          : "No deals right now. Check back soon."}</p>
      </div>
      ${sectionsByCategory(deals, (g) => `${g.length} on sale`)}
    </div>`;

  $("search").value = "";
  return { title: "Deals", nav: "deals" };
}
