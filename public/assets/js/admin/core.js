/* ==========================================================
   Admin core — shared state and helpers for every admin view
   Uses: api.js, utils.js, ui.js, router.js
   ========================================================== */

const ADMIN = {
  user: null,      // { id, username } when logged in
  products: [],    // latest list from the server
  loaded: false,   // products fetched since login?
  busy: false,     // a change is being saved
};

/** Draw HTML into the admin view area */
const view = (html) => ($("admin-app").innerHTML = html);

/* ---- User ---- */
function setUser(user) {
  ADMIN.user = user;
  document.body.classList.toggle("logged-out", !user);
  $("admin-name").textContent = user ? user.username : "";
  if (!user) {
    ADMIN.products = [];
    ADMIN.loaded = false;
  }
}

/** Only allow "next" links back into the admin */
function safeNext(query) {
  const next = query?.get("next") || "";
  return /^\/admin(\/|$|\?)/.test(next) && !next.startsWith("//") ? next : "/admin";
}

/* ---- Products ---- */
function setAdminProducts(list) {
  ADMIN.products = list;
  ADMIN.loaded = true;
}

async function refreshProducts() {
  setAdminProducts(await api("GET", "/api/products"));
}

const findProduct = (code) =>
  ADMIN.products.find((p) => p.code === code) ||
  ADMIN.products.find((p) => p.code.toLowerCase() === String(code).toLowerCase());

/** Remove server-only fields before sending a product back */
const cleanProduct = ({ updatedAt, ...p }) => p;

const fullName = (p) => `${p.brand} ${p.name}`;
const editUrl = (code) => `/admin/products/${encodeURIComponent(code)}/edit`;

/* ---- Errors ---- */
function handleError(err) {
  if (err.status === 401) {
    setUser(null);
    navigate("/admin/login?next=" + encodeURIComponent(location.pathname + location.search), { replace: true, force: true });
    showToast("Your session ended. Please log in again.");
  } else {
    showToast(err.message);
  }
}

/**
 * Save a change on the server, reload the list, redraw the view.
 * Returns true if it worked. undo: optional { label, run } for the toast.
 */
async function runChange(request, message, undo) {
  if (ADMIN.busy) return false;
  ADMIN.busy = true;
  try {
    await request();
    await refreshProducts();
    await renderRoute();
    if (message) showToast(message, undo);
    return true;
  } catch (err) {
    handleError(err);
    return false;
  } finally {
    ADMIN.busy = false;
  }
}

/* ---- Views that need a login ---- */
function requireLogin(viewFn) {
  return async (params, query) => {
    if (!ADMIN.user) {
      const next = location.pathname + location.search;
      queueMicrotask(() => navigate("/admin/login?next=" + encodeURIComponent(next), { replace: true, force: true }));
      return { title: "Log in" };
    }
    if (!ADMIN.loaded) {
      view(`<p class="loading">Loading products…</p>`);
      try {
        await refreshProducts();
      } catch (err) {
        handleError(err);
        return { title: "Error" };
      }
    }
    return viewFn(params, query);
  };
}

/* ---- Confirm dialog: await askConfirm({...}) → true / false ---- */
let confirmResolve = null;

function askConfirm({ title, text, ok = "Delete", danger = true }) {
  $("confirm-title").textContent = title;
  $("confirm-text").textContent = text;
  $("confirm-ok").textContent = ok;
  $("confirm-ok").className = "btn " + (danger ? "btn-danger" : "btn-primary");
  $("confirm-dialog").showModal();
  $("confirm-ok").focus();
  return new Promise((resolve) => (confirmResolve = resolve));
}

function closeConfirm(answer) {
  if ($("confirm-dialog").open) $("confirm-dialog").close();
  if (confirmResolve) confirmResolve(answer);
  confirmResolve = null;
}

/* ---- Form helpers ---- */
function clearErrors(form) {
  form.querySelectorAll(".err").forEach((el) => (el.textContent = ""));
  form.querySelectorAll(".field").forEach((el) => el.classList.remove("invalid"));
}

/** errors: { fieldName: message }. Inputs are found by name. */
function showErrors(form, errors) {
  clearErrors(form);
  let first = null;
  for (const [name, msg] of Object.entries(errors)) {
    const el = form.querySelector(`[data-err="${name}"]`);
    if (!el) continue;
    el.textContent = msg;
    el.closest(".field")?.classList.add("invalid");
    first = first || form.elements[name];
  }
  first?.focus();
}
