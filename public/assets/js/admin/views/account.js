/* ==========================================================
   Account view — /admin/account
   Change your username, or your password (signs out your other sessions).
   ========================================================== */

function accountView() {
  view(`
    <div class="view-head">
      <div>
        <h1>Account</h1>
        <p class="view-sub">Logged in as <b id="account-name">${escapeHtml(ADMIN.user.username)}</b>.</p>
      </div>
    </div>

    <div class="panels">
    <section class="panel">
      <h2>Change username</h2>
      <p>You use this name to log in. You stay logged in after changing it.</p>

      <form class="account-form" id="username-form" novalidate>
        <label class="field">
          <span>New username</span>
          <input name="username" autocomplete="username" value="${escapeHtml(ADMIN.user.username)}">
          <small class="err" data-err="username"></small>
        </label>

        <label class="field">
          <span>Current password</span>
          <input name="current" type="password" autocomplete="current-password">
          <small class="err" data-err="current"></small>
        </label>

        <div><button type="submit" class="btn btn-primary">Change username</button></div>
      </form>
    </section>

    <section class="panel">
      <h2>Change password</h2>
      <p>Changing it signs you out on every other device.</p>

      <form class="account-form" id="password-form" novalidate>
        <input type="text" name="username" autocomplete="username" value="${escapeHtml(ADMIN.user.username)}" hidden>

        <label class="field">
          <span>Current password</span>
          <input name="current" type="password" autocomplete="current-password">
          <small class="err" data-err="current"></small>
        </label>

        <label class="field">
          <span>New password</span>
          <input name="next" type="password" autocomplete="new-password" minlength="8">
          <small class="err" data-err="next"></small>
        </label>

        <label class="field">
          <span>Repeat new password</span>
          <input name="repeat" type="password" autocomplete="new-password">
          <small class="err" data-err="repeat"></small>
        </label>

        <div><button type="submit" class="btn btn-primary">Change password</button></div>
      </form>
    </section>
    </div>`);

  /* ---- Username ---- */
  const nameForm = $("username-form");

  nameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = nameForm.elements.username.value.trim();
    const current = nameForm.elements.current.value;
    const errors = {};
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) errors.username = "Use 3–30 letters, digits, dots, dashes or underscores";
    else if (username === ADMIN.user.username) errors.username = "That is already your username";
    if (!current) errors.current = "Required";
    if (Object.keys(errors).length) return showErrors(nameForm, errors);

    const btn = nameForm.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const { user } = await api("PUT", "/api/auth/username", { username, current });
      setUser(user);
      nameForm.elements.current.value = "";
      clearErrors(nameForm);
      $("account-name").textContent = user.username;
      showToast(`Username changed to ${user.username}. Use it next time you log in.`);
    } catch (err) {
      if (err.data?.errors) showErrors(nameForm, err.data.errors);
      else handleError(err);
    } finally {
      btn.disabled = false;
    }
  });

  /* ---- Password ---- */
  const form = $("password-form");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const current = form.elements.current.value;
    const next = form.elements.next.value;
    const errors = {};
    if (!current) errors.current = "Required";
    if (next.length < 8) errors.next = "Use at least 8 characters";
    if (form.elements.repeat.value !== next) errors.repeat = "The two new passwords don't match";
    if (Object.keys(errors).length) return showErrors(form, errors);

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      await api("PUT", "/api/auth/password", { current, next });
      form.reset();
      clearErrors(form);
      showToast("Password changed. Other devices were signed out.");
    } catch (err) {
      if (err.data?.errors) showErrors(form, err.data.errors);
      else handleError(err);
    } finally {
      btn.disabled = false;
    }
  });

  return { title: "Account", nav: "account" };
}
