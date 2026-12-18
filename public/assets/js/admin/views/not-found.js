/* ==========================================================
   Admin not-found view — unknown /admin/... URLs
   Also used by the product form for a missing product.
   ========================================================== */

function adminNotFoundView(params, query, message = {}) {
  const heading = message.heading || "Page not found";
  const text = message.text || "There is no admin page at this address.";

  view(`
    <div class="view-head">
      <div>
        <h1>${escapeHtml(heading)}</h1>
        <p class="view-sub">${escapeHtml(text)}</p>
      </div>
    </div>
    <div class="quick">
      <a class="btn btn-primary" href="/admin">Dashboard</a>
      <a class="btn btn-line" href="/admin/products">All products</a>
    </div>`);

  return { title: heading, nav: null };
}
