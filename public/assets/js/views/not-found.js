/* ==========================================================
   Not-found view — any URL the store doesn't know
   Also used by the product view for a missing product.
   ========================================================== */

function notFoundView(params, query, message = {}) {
  currentList = null;
  const heading = message.heading || "Page not found";
  const text = message.text || "The page you asked for doesn't exist or has moved.";

  $("app").innerHTML = `
    <div class="wrap page not-found">
      <h1>${escapeHtml(heading)}</h1>
      <p class="page-sub">${escapeHtml(text)}</p>
      <div class="pd-actions">
        <a class="btn btn-primary" href="/">Browse laptops</a>
        <a class="btn btn-line" href="/desktops">Browse desktops</a>
      </div>
    </div>`;

  return { title: heading, nav: null };
}
