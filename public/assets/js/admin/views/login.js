/* ==========================================================
   Login view — /admin/login (?next=/admin/... to return after)
   ========================================================== */

function loginView(params, query) {
  const next = safeNext(query);
  if (ADMIN.user) {
    queueMicrotask(() => navigate(next, { replace: true }));
    return { title: "Log in" };
  }

  view(`
    <div class="login-wrap">
      <form class="login-card" id="login-form" novalidate>
        <span class="logo"><img class="logo-mark" src="/assets/images/logo.svg" width="30" height="30" alt="">Nova <span class="admin-tag">Admin</span></span>
        <h1>Log in</h1>
        <p class="view-sub">Manage products, prices and backups.</p>

        <label class="field">
          <span>Username</span>
          <input name="username" autocomplete="username" required>
        </label>

        <label class="field">
          <span>Password</span>
          <input name="password" type="password" autocomplete="current-password" required>
        </label>

        <p class="err" id="login-error" role="alert"></p>
        <button type="submit" class="btn btn-primary">Log in</button>
        <a class="back-link" href="/">← Back to the store</a>
      </form>
    </div>`);

  const form = $("login-form");
  form.elements.username.focus();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    $("login-error").textContent = "";
    btn.disabled = true;

    try {
      const { user } = await api("POST", "/api/auth/login", {
        username: form.elements.username.value,
        password: form.elements.password.value,
      });
      setUser(user);
      navigate(next, { replace: true });
    } catch (err) {
      $("login-error").textContent = err.message;
      form.elements.password.select();
    } finally {
      btn.disabled = false;
    }
  });

  return { title: "Log in" };
}
