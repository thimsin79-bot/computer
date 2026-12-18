/* ==========================================================
   Product form view
     /admin/products/new              add
     /admin/products/new?from=CODE    add a copy of CODE
     /admin/products/CODE/edit        edit (and delete)
   Live card preview. Warns before leaving with unsaved changes.
   ========================================================== */

const FORM_FIELDS = ["category", "brand", "name", "code", "form", "weight", "cpu", "ram",
                     "storage", "screen", "gpu", "os", "warranty", "price", "was"];
const REQUIRED_FIELDS = ["brand", "name", "code", "cpu", "ram", "storage", "screen", "os", "price"];

/* Set while a form is open, so closing the tab can warn too */
let formIsDirty = () => false;

/** One labelled input. opts: { type, list, placeholder, full, only } */
function fieldHtml(name, label, opts = {}) {
  const attrs = [
    `name="${name}"`, `id="f-${name}"`,
    opts.type ? `type="${opts.type}"` : "",
    opts.type === "number" ? `min="1" step="1" inputmode="numeric"` : "",
    opts.list ? `list="${opts.list}"` : "",
    opts.placeholder ? `placeholder="${escapeHtml(opts.placeholder)}"` : "",
    `autocomplete="off"`,
  ].filter(Boolean).join(" ");

  return `
    <label class="field${opts.full ? " full" : ""}"${opts.only ? ` data-only="${opts.only}"` : ""}>
      <span${name === "screen" ? ` id="f-screen-label"` : ""}>${label}</span>
      <input ${attrs}>
      <small class="err" data-err="${name}"></small>
    </label>`;
}

function formHtml(title, back, mode) {
  return `
    <a class="back-link" href="/admin/products">← All products</a>
    <div class="view-head">
      <div>
        <h1>${escapeHtml(title)}</h1>
        ${back ? `<p class="view-sub">${back}</p>` : ""}
      </div>
    </div>

    <form id="product-form" novalidate>
      <div class="edit-layout">
        <div class="form-grid">
          <h2 class="form-section">Basics</h2>
          <label class="field">
            <span>Category</span>
            <select name="category" id="f-category">
              <option value="laptop">Laptop</option>
              <option value="desktop">Desktop</option>
            </select>
          </label>
          ${fieldHtml("brand", "Brand", { list: "brand-list" })}
          ${fieldHtml("name", "Model name", { full: true })}
          ${fieldHtml("code", "Code", { placeholder: "e.g. LAL-0100" })}
          <label class="field" data-only="desktop">
            <span>Type</span>
            <select name="form" id="f-form">
              <option>Tower</option>
              <option>Mini PC</option>
              <option>All-in-One</option>
            </select>
          </label>
          ${fieldHtml("weight", "Weight", { placeholder: "e.g. 1.6kg", only: "laptop" })}

          <h2 class="form-section">Specs</h2>
          ${fieldHtml("cpu", "CPU")}
          ${fieldHtml("ram", "Memory", { placeholder: "e.g. 8GB DDR5" })}
          ${fieldHtml("storage", "Storage", { placeholder: "e.g. 512GB SSD" })}
          ${fieldHtml("screen", "Display", { placeholder: 'e.g. 15.6" FHD IPS' })}
          ${fieldHtml("gpu", "Graphics")}
          ${fieldHtml("os", "Operating system", { list: "os-list" })}
          ${fieldHtml("warranty", "Warranty", { list: "warranty-list" })}

          <h2 class="form-section">Price</h2>
          ${fieldHtml("price", "Price (USD)", { type: "number" })}
          ${fieldHtml("was", "Was (optional, for a sale)", { type: "number" })}
        </div>

        <aside class="preview">
          <span class="preview-label">Card preview</span>
          <div id="preview"></div>
        </aside>
      </div>

      <datalist id="brand-list">${allBrands().map((b) => `<option value="${escapeHtml(b)}">`).join("")}</datalist>
      <datalist id="os-list"><option>DOS</option><option>Windows 11 Home</option><option>Windows 11 Pro</option></datalist>
      <datalist id="warranty-list"><option>1 year</option><option>2 years</option><option>3 years</option></datalist>

      <div class="save-bar">
        ${mode === "edit" ? `<button type="button" class="btn btn-line danger btn-delete" id="delete-btn">Delete product</button>` : `<span class="dirty-note" id="dirty-note"></span>`}
        <a class="btn btn-line" href="/admin/products">Cancel</a>
        <button type="submit" class="btn btn-primary" id="save-btn">${mode === "edit" ? "Save changes" : "Add product"}</button>
      </div>
    </form>`;
}

/** Form values → product object (empty optional fields left out) */
function readProductForm(form) {
  const p = {};
  for (const name of FORM_FIELDS) {
    const v = String(form.elements[name]?.value ?? "").trim();
    if (v !== "") p[name] = v;
  }
  p.price = Number(p.price) || 0;
  if (p.was) p.was = Number(p.was);
  if (p.category === "desktop") delete p.weight;
  else delete p.form;
  return p;
}

/** Quick checks before sending (the server checks again) */
function validateProduct(p, originalCode) {
  const errors = {};
  for (const name of REQUIRED_FIELDS) {
    if (!p[name]) errors[name] = "Required";
  }
  if (p.code && !/^[A-Za-z0-9-]{2,30}$/.test(p.code)) errors.code = "Use 2–30 letters, digits or dashes";
  if (p.price && (!Number.isInteger(p.price) || p.price < 1)) errors.price = "Enter a whole number of dollars";
  if (p.was && p.was <= p.price) errors.was = "Must be higher than the price";

  const clash = p.code && findProduct(p.code);
  if (clash && clash.code !== originalCode) errors.code = "Another product uses this code";
  return errors;
}

function productFormView(params, query) {
  const editing = params.code ? findProduct(params.code) : null;
  if (params.code && !editing) {
    return adminNotFoundView({}, null, {
      heading: "Product not found",
      text: `There is no product with the code “${params.code}”. It may have been deleted.`,
    });
  }

  const source = editing || (query.get("from") && findProduct(query.get("from")));
  const mode = editing ? "edit" : "add";
  const title = editing ? `Edit ${fullName(editing)}` : source ? "Copy product" : "Add product";
  const back = editing ? `Code ${escapeHtml(editing.code)}` : source ? `Copy of ${escapeHtml(fullName(source))}. Give it a new code.` : "";

  view(formHtml(title, back, mode));
  const form = $("product-form");

  // Fill the form
  const start = source ? { ...source } : { category: "laptop", form: "Tower" };
  if (mode === "add" && source) start.code = "";
  for (const name of FORM_FIELDS) {
    if (form.elements[name]) form.elements[name].value = start[name] ?? "";
  }
  if (!form.elements.form.value) form.elements.form.value = "Tower";

  // Show the right fields for the category, redraw the preview
  const sync = () => {
    const cat = form.elements.category.value;
    form.querySelectorAll("[data-only]").forEach((el) => (el.hidden = el.dataset.only !== cat));
    $("f-screen-label").textContent = cat === "desktop" ? "Monitor" : "Display";

    const p = readProductForm(form);
    const sample = {
      brand: "Brand", name: "Model name", code: "CODE", cpu: "CPU", ram: "RAM",
      storage: "Storage", screen: "Screen", os: "OS", ...p, price: p.price || 0,
    };
    $("preview").innerHTML = productCard(sample).replace(/grad-/g, "pv-grad-");

    const note = $("dirty-note");
    if (note) note.textContent = isDirty() ? "Not saved yet" : "";
  };

  // Unsaved changes
  let saved = JSON.stringify(readProductForm(form));
  const isDirty = () => JSON.stringify(readProductForm(form)) !== saved;
  formIsDirty = isDirty;

  setLeaveGuard(async () => {
    if (!isDirty()) return true;
    return askConfirm({
      title: "Leave without saving?",
      text: "Your changes to this product haven't been saved.",
      ok: "Leave",
    });
  });

  sync();
  form.addEventListener("input", sync);
  form.addEventListener("change", sync);
  form.elements[source && mode === "add" ? "code" : "name"].focus();

  // Save
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = readProductForm(form);
    const errors = validateProduct(p, editing?.code);
    if (Object.keys(errors).length) return showErrors(form, errors);

    clearErrors(form);
    $("save-btn").disabled = true;
    try {
      if (editing) await api("PUT", "/api/products/" + encodeURIComponent(editing.code), p);
      else await api("POST", "/api/products", p);
    } catch (err) {
      $("save-btn").disabled = false;
      if (err.data?.errors) return showErrors(form, err.data.errors);
      return handleError(err);
    }

    saved = JSON.stringify(p); // no "unsaved" warning now
    await refreshProducts();
    await navigate("/admin/products", { force: true });
    showToast(`${editing ? "Saved" : "Added"} ${fullName(p)}`, {
      label: "Edit again",
      run: () => navigate(editUrl(p.code)),
    });
  });

  // Delete (edit mode only)
  $("delete-btn")?.addEventListener("click", async () => {
    const sure = await askConfirm({
      title: "Delete this product?",
      text: `${fullName(editing)} (${editing.code}) will be removed from the store. You can undo straight after.`,
      ok: "Delete",
    });
    if (!sure) return;

    try {
      await api("DELETE", "/api/products/" + encodeURIComponent(editing.code));
    } catch (err) {
      return handleError(err);
    }
    await refreshProducts();
    await navigate("/admin/products", { force: true });
    showToast(`Deleted ${fullName(editing)}`, {
      label: "Undo",
      run: () => runChange(() => api("POST", "/api/products", cleanProduct(editing)), "Restored"),
    });
  });

  return { title, nav: mode === "edit" ? "products" : "new" };
}
