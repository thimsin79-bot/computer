/* ==========================================================
   Admin main — registers views, wires the shell, starts
   Load last (end of the admin bundle).
   ========================================================== */

/* ---- Views ---- */
route("/admin/login", loginView);
route("/admin", requireLogin(dashboardView));
route("/admin/products", requireLogin(productsView));
route("/admin/products/new", requireLogin(productFormView));
route("/admin/products/:code/edit", requireLogin(productFormView));
route("/admin/backup", requireLogin(backupView));
route("/admin/users", requireLogin(usersView));
route("/admin/settings", requireLogin(settingsView));
route("/admin/account", requireLogin(accountView));
setNotFound(requireLogin(adminNotFoundView));


/* ---- Shell ---- */
$("logout-btn").addEventListener("click", async () => {
  if (!(await canLeave())) return;
  await api("POST", "/api/auth/logout").catch(() => {});
  setUser(null);
  await navigate("/admin/login", { force: true });
  showToast("You have logged out.");
});

$("confirm-ok").addEventListener("click", () => closeConfirm(true));
$("confirm-cancel").addEventListener("click", () => closeConfirm(false));
$("confirm-dialog").addEventListener("cancel", () => closeConfirm(false)); // Escape key
$("confirm-dialog").addEventListener("click", (e) => {
  if (e.target === $("confirm-dialog")) closeConfirm(false); // click on the backdrop
});

/* Closing the tab with an unsaved product form */
addEventListener("beforeunload", (e) => {
  if (location.pathname.startsWith("/admin/products/") && formIsDirty()) {
    e.preventDefault();
    e.returnValue = "";
  }
});


/* ---- Start: the server built in who is logged in (and their products) ---- */
const startData = window.__NOVA__ || {};
setUser(startData.user || null);
if (startData.products) setAdminProducts(startData.products);

startRouter({
  inScope: (path) => /^\/admin(\/|$)/.test(path),
  titleSuffix: "Nova Admin",
});
