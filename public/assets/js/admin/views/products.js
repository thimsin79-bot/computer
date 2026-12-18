/* ==========================================================
   Products view — /admin/products
   Table with search, filters, sorting; edit, copy, delete (with undo).
   Links can preset filters: ?category=desktop, ?sale=1, ?brand=Dell
   ========================================================== */

const TABLE = {
  query: "",
  category: "all",
  brand: "all",
  saleOnly: false,
  sortKey: null, // null = saved order (newest added first)
  sortDir: 1,    // 1 = ascending, -1 = descending
};

const safeId = (code) => String(code).replace(/[^\w-]/g, "_");

function allBrands() {
  return [...new Set([...Object.keys(BRAND_COLORS), ...ADMIN.products.map((p) => p.brand)])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

function visibleProducts() {
  const q = TABLE.query.toLowerCase();
  const list = ADMIN.products.filter((p) =>
    (TABLE.category === "all" || p.category === TABLE.category) &&
    (TABLE.brand === "all" || p.brand === TABLE.brand) &&
    (!TABLE.saleOnly || p.was) &&
    (!q || Object.values(p).join(" ").toLowerCase().includes(q)));

  const key = TABLE.sortKey;
  if (!key) return list;
  const value = (p) => key === "name" ? fullName(p) : p[key];
  return list.sort((a, b) => {
    const x = value(a), y = value(b);
    const diff = typeof x === "number" ? x - y : String(x).localeCompare(String(y));
    return diff * TABLE.sortDir;
  });
}

function tableRow(p) {
  const code = escapeHtml(p.code);
  const type = p.category === "desktop" ? `Desktop · ${escapeHtml(p.form || "")}` : "Laptop";

  return `
    <tr>
      <td data-l="Product">
        <div class="prod-cell">
          <span class="thumb">${productSvg(p, "t-" + safeId(p.code))}</span>
          <div>
            <b><a href="${editUrl(p.code)}">${escapeHtml(fullName(p))}</a></b>
            <span class="code">${code}</span>
          </div>
        </div>
      </td>
      <td data-l="Category"><span class="cat-pill">${type}</span></td>
      <td data-l="Specs" class="specs-cell">${escapeHtml(p.cpu)} · ${escapeHtml(p.ram)} · ${escapeHtml(p.storage)}</td>
      <td data-l="Price" class="price-cell"><b>${usd(p.price)}</b>${p.was ? `<s>${usd(p.was)}</s>` : ""}</td>
      <td>
        <div class="row-actions">
          <a href="${editUrl(p.code)}">Edit</a>
          <a href="/admin/products/new?from=${encodeURIComponent(p.code)}">Copy</a>
          <a href="${escapeHtml(productUrl(p.code))}" target="_blank" rel="noopener" aria-label="View ${escapeHtml(fullName(p))} in the store">View</a>
          <button data-delete="${code}" class="danger">Delete</button>
        </div>
      </td>
    </tr>`;
}

/** Redraw only the rows (keeps focus in the search box) */
function renderRows() {
  const list = visibleProducts();
  $("rows").innerHTML = list.length
    ? list.map(tableRow).join("")
    : `<tr><td colspan="5"><p class="empty">No products match these filters.</p></td></tr>`;
  $("a-count").textContent = `Showing ${list.length} of ${ADMIN.products.length}`;

  document.querySelectorAll("th button[data-sort]").forEach((b) => {
    if (b.dataset.sort === TABLE.sortKey) b.dataset.dir = TABLE.sortDir;
    else delete b.dataset.dir;
  });
}

async function deleteProduct(code) {
  const p = findProduct(code);
  if (!p) return;
  const sure = await askConfirm({
    title: "Delete this product?",
    text: `${fullName(p)} (${p.code}) will be removed from the store. You can undo straight after.`,
    ok: "Delete",
  });
  if (!sure) return;

  await runChange(
    () => api("DELETE", "/api/products/" + encodeURIComponent(code)),
    `Deleted ${fullName(p)}`,
    { label: "Undo", run: () => runChange(() => api("POST", "/api/products", cleanProduct(p)), "Restored") }
  );
}

function productsView(params, query) {
  // Filters passed in the link (from the dashboard tiles)
  if (query.has("category")) TABLE.category = query.get("category");
  if (query.has("brand")) TABLE.brand = query.get("brand");
  TABLE.saleOnly = query.get("sale") === "1";
  const brands = allBrands();
  if (TABLE.brand !== "all" && !brands.includes(TABLE.brand)) TABLE.brand = "all";

  const option = (value, label, current) =>
    `<option value="${escapeHtml(value)}"${value === current ? " selected" : ""}>${escapeHtml(label)}</option>`;

  view(`
    <div class="view-head">
      <div>
        <h1>Products</h1>
        <p class="view-sub">${TABLE.saleOnly ? "Showing products on sale. " : ""}Changes go live on the store straight away.</p>
      </div>
      <a class="btn btn-primary" href="/admin/products/new">Add product</a>
    </div>

    <div class="admin-tools">
      <input id="a-search" type="search" placeholder="Search name, code, CPU…" aria-label="Search products" value="${escapeHtml(TABLE.query)}">
      <select id="a-category" aria-label="Category">
        ${option("all", "All categories", TABLE.category)}
        ${option("laptop", "Laptops", TABLE.category)}
        ${option("desktop", "Desktops", TABLE.category)}
      </select>
      <select id="a-brand" aria-label="Brand">
        ${option("all", "All brands", TABLE.brand)}
        ${brands.map((b) => option(b, b, TABLE.brand)).join("")}
      </select>
      ${TABLE.saleOnly ? `<a class="btn btn-line" href="/admin/products">Show all</a>` : ""}
      <span class="count" id="a-count"></span>
    </div>

    <div class="table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th><button data-sort="name">Product</button></th>
            <th><button data-sort="category">Category</button></th>
            <th>Specs</th>
            <th><button data-sort="price">Price</button></th>
            <th class="col-actions">Actions</th>
          </tr>
        </thead>
        <tbody id="rows"></tbody>
      </table>
    </div>`);

  renderRows();

  $("a-search").addEventListener("input", (e) => { TABLE.query = e.target.value.trim(); renderRows(); });
  $("a-category").addEventListener("change", (e) => { TABLE.category = e.target.value; renderRows(); });
  $("a-brand").addEventListener("change", (e) => { TABLE.brand = e.target.value; renderRows(); });

  $("admin-app").querySelector(".admin-table").addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.delete) deleteProduct(btn.dataset.delete);
    if (btn.dataset.sort) {
      TABLE.sortDir = TABLE.sortKey === btn.dataset.sort ? -TABLE.sortDir : 1;
      TABLE.sortKey = btn.dataset.sort;
      renderRows();
    }
  });

  return { title: "Products", nav: "products" };
}
