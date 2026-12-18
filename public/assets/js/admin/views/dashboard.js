/* ==========================================================
   Dashboard view — /admin
   Counts, products per brand, best deals, recently changed.
   ========================================================== */

/** "2026-12-18 13:05:00" (UTC from SQLite) → local date and time */
function formatUpdated(value) {
  if (!value) return "";
  const d = new Date(value.replace(" ", "T") + "Z");
  return isNaN(d) ? "" : d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function dashboardView() {
  const list = ADMIN.products;
  const laptops = list.filter((p) => p.category === "laptop").length;
  const deals = list.filter((p) => p.was).sort((a, b) => discount(b) - discount(a));
  const avg = list.length ? Math.round(list.reduce((t, p) => t + p.price, 0) / list.length) : 0;

  const tiles = [
    ["Products", list.length, "/admin/products"],
    ["Laptops", laptops, "/admin/products?category=laptop"],
    ["Desktops", list.length - laptops, "/admin/products?category=desktop"],
    ["On sale", deals.length, "/admin/products?sale=1", "accent"],
    ["Average price", usd(avg)],
  ];

  // Products per brand, biggest first
  const counts = {};
  list.forEach((p) => (counts[p.brand] = (counts[p.brand] || 0) + 1));
  const brands = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const most = brands[0]?.[1] || 1;

  const recent = [...list]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 5);

  const item = (p, right) =>
    `<li><a href="${editUrl(p.code)}">${escapeHtml(fullName(p))}</a>${right}</li>`;

  view(`
    <div class="view-head">
      <div>
        <h1>Dashboard</h1>
        <p class="view-sub">Hello ${escapeHtml(ADMIN.user.username)}. Here's the catalogue at a glance.</p>
      </div>
      <a class="btn btn-primary" href="/admin/products/new">Add product</a>
    </div>

    <div class="stats">
      ${tiles.map(([label, n, href, cls = ""]) => href
        ? `<a class="stat ${cls}" href="${href}"><b>${n}</b><span>${label}</span></a>`
        : `<div class="stat ${cls}"><b>${n}</b><span>${label}</span></div>`).join("")}
    </div>

    <div class="panels">
      <section class="panel">
        <h2>Products per brand</h2>
        <div class="bars">
          ${brands.map(([brand, n]) => `
            <div class="bar-row">
              <span>${escapeHtml(brand)}</span>
              <div class="bar-track"><div class="bar-fill" style="width:${(n / most) * 100}%"></div></div>
              <b>${n}</b>
            </div>`).join("") || `<p>No products yet.</p>`}
        </div>
      </section>

      <section class="panel">
        <h2>Biggest discounts</h2>
        <ul class="mini-list">
          ${deals.slice(0, 5).map((p) => item(p, `<span class="save">−${usd(discount(p))}</span>`)).join("")
            || `<li>No products on sale.</li>`}
        </ul>
      </section>

      <section class="panel">
        <h2>Recently changed</h2>
        <ul class="mini-list">
          ${recent.map((p) => item(p, `<span>${formatUpdated(p.updatedAt)}</span>`)).join("")
            || `<li>No products yet.</li>`}
        </ul>
        <div class="quick">
          <a class="btn btn-line" href="/admin/products">All products</a>
          <a class="btn btn-line" href="/admin/backup">Backup</a>
        </div>
      </section>
    </div>`);

  return { title: "Dashboard", nav: "dashboard" };
}
