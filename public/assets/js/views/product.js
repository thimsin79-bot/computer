/* ==========================================================
   Product view — /product/CODE
   Breadcrumb, picture, price, add to cart, specs, similar products.
   ========================================================== */

/** Up to 4 similar products: same category, same brand first, then closest price */
function relatedProducts(p) {
  return PRODUCTS
    .filter((x) => x.category === p.category && x.code !== p.code)
    .sort((a, b) =>
      (b.brand === p.brand) - (a.brand === p.brand) ||
      Math.abs(a.price - p.price) - Math.abs(b.price - p.price))
    .slice(0, 4);
}

function productView({ code }) {
  currentList = null;
  const p = PRODUCT_BY_CODE[code] ||
            PRODUCTS.find((x) => x.code.toLowerCase() === code.toLowerCase());

  if (!p) {
    return notFoundView({}, null, {
      heading: "Product not found",
      text: `We couldn't find a product with the code “${code}”. It may have been removed.`,
    });
  }

  const info = CATEGORY_INFO[p.category];
  const fullName = `${p.brand} ${p.name}`;
  const related = relatedProducts(p);
  const summary = [p.cpu, p.ram, p.storage, p.screen].map(escapeHtml).join(" · ");

  $("app").innerHTML = `
    <div class="wrap product-main">
      <nav class="crumbs" aria-label="Breadcrumb">
        <a href="/">Home</a> <span aria-hidden="true">›</span>
        <a href="${info.path}">${info.title}</a> <span aria-hidden="true">›</span>
        <span aria-current="page">${escapeHtml(fullName)}</span>
      </nav>

      <div class="pd">
        <div class="pd-pic">
          ${p.was ? `<span class="badge-off">-${usd(discount(p))}</span>` : ""}
          ${productSvg(p, "pd")}
        </div>

        <div class="pd-info">
          <span class="code">${escapeHtml(p.code)}</span>
          <h1>${escapeHtml(fullName)}</h1>
          <p class="pd-sub">${summary}</p>

          <div class="pd-price">
            <b>${usd(p.price)}</b>
            ${p.was ? `<s>${usd(p.was)}</s><span class="pd-save">Save ${usd(discount(p))}</span>` : ""}
          </div>

          <div class="pd-actions">
            <button class="btn btn-primary" data-add="${escapeHtml(p.code)}">Add to cart</button>
            <a class="btn btn-line" href="${info.path}">Back to ${info.label}</a>
          </div>

          <ul class="pd-perks">
            ${p.warranty ? `<li>${escapeHtml(p.warranty)} official warranty</li>` : ""}
            <li>Free delivery in the city on orders over $300</li>
            <li>Pay on delivery</li>
          </ul>
        </div>
      </div>

      <section class="pd-specs">
        <h2>Specifications</h2>
        ${specTable(p)}
      </section>

      ${related.length ? productSection("You may also like", `More ${info.label}`, related) : ""}
    </div>`;

  return { title: fullName, nav: p.category };
}
