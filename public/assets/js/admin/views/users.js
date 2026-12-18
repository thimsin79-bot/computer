/* ==========================================================
   Users view — /admin/users
   List admins, add one, give one a new password, delete one.
   A new or reset password is shown once so it can be passed on.
   ========================================================== */

/** Random password that is easy to read out: no 0/O, 1/l/I */
function generatePassword(length = 14) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

const shortDate = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

/** Box showing a login once, with a copy button */
function showLogin(title, username, password) {
  const box = $("new-login");
  box.hidden = false;
  box.innerHTML = `
    <div>
      <b>${escapeHtml(title)}</b>
      <p>Copy it now and pass it on safely. It won't be shown again.</p>
      <dl>
        <dt>Username</dt><dd><code>${escapeHtml(username)}</code></dd>
        <dt>Password</dt><dd><code>${escapeHtml(password)}</code></dd>
      </dl>
    </div>
    <div class="new-login-actions">
      <button type="button" class="btn btn-primary" id="copy-login">Copy</button>
      <button type="button" class="btn btn-line" id="hide-login">Done</button>
    </div>`;

  $("copy-login").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`Username: ${username}\nPassword: ${password}\nLog in: ${location.origin}/admin`);
      showToast("Copied.");
    } catch {
      showToast("Couldn't copy: select the text instead.");
    }
  });
  $("hide-login").addEventListener("click", () => {
    box.hidden = true;
    box.innerHTML = "";
  });
  box.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function userRow(u) {
  const name = escapeHtml(u.username);
  return `
    <tr>
      <td data-l="Username"><b>${name}</b> ${u.you ? `<span class="cat-pill">you</span>` : ""}</td>
      <td data-l="Added">${escapeHtml(shortDate(u.createdAt))}</td>
      <td>
        <div class="row-actions">
          ${u.you
            ? `<a href="/admin/account">Edit on Account</a>`
            : `<button data-reset="${u.id}" data-name="${name}">New password</button>
               <button data-delete="${u.id}" data-name="${name}" class="danger">Delete</button>`}
        </div>
      </td>
    </tr>`;
}

async function usersView() {
  view(`<p class="loading">Loading users…</p>`);
  let list;
  try {
    list = await api("GET", "/api/users");
  } catch (err) {
    handleError(err);
    return { title: "Users", nav: "users" };
  }

  view(`
    <div class="view-head">
      <div>
        <h1>Users</h1>
        <p class="view-sub">${list.length} ${list.length === 1 ? "person" : "people"} can log in to this admin. Every user can do everything.</p>
      </div>
    </div>

    <div class="new-login" id="new-login" role="status" hidden></div>

    <div class="panels users-panels">
      <section class="panel">
        <h2>Add a user</h2>
        <form class="account-form" id="user-form" novalidate>
          <label class="field">
            <span>Username</span>
            <input name="username" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30">
            <small class="err" data-err="username"></small>
          </label>

          <label class="field">
            <span>Password</span>
            <div class="pass-row">
              <input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200">
              <button type="button" class="btn btn-line" id="gen-pass">Generate</button>
              <button type="button" class="btn btn-line" id="show-pass" aria-pressed="false">Show</button>
            </div>
            <small class="err" data-err="password"></small>
          </label>

          <div><button type="submit" class="btn btn-primary">Add user</button></div>
        </form>
      </section>

      <section class="panel">
        <h2>All users</h2>
        <div class="table-wrap">
          <table class="admin-table users-table">
            <thead><tr><th>Username</th><th>Added</th><th class="col-actions">Actions</th></tr></thead>
            <tbody>${list.map(userRow).join("")}</tbody>
          </table>
        </div>
      </section>
    </div>`);

  /* ---- Add ---- */
  const form = $("user-form");
  const passInput = form.elements.password;

  const showPassword = (show) => {
    passInput.type = show ? "text" : "password";
    $("show-pass").textContent = show ? "Hide" : "Show";
    $("show-pass").setAttribute("aria-pressed", String(show));
  };

  $("gen-pass").addEventListener("click", () => {
    passInput.value = generatePassword();
    showPassword(true);
  });
  $("show-pass").addEventListener("click", () => showPassword(passInput.type === "password"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = form.elements.username.value.trim();
    const password = passInput.value;
    const errors = {};
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(username)) errors.username = "Use 3–30 letters, digits, dots, dashes or underscores";
    if (password.length < 8) errors.password = "Use at least 8 characters";
    if (Object.keys(errors).length) return showErrors(form, errors);

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const { user } = await api("POST", "/api/users", { username, password });
      await renderRoute();
      showLogin(`User “${user.username}” added`, user.username, password);
    } catch (err) {
      if (err.data?.errors) showErrors(form, err.data.errors);
      else handleError(err);
      btn.disabled = false;
    }
  });

  /* ---- New password, delete ---- */
  $("admin-app").querySelector(".users-table").addEventListener("click", async (e) => {
    const reset = e.target.closest("[data-reset]");
    const del = e.target.closest("[data-delete]");

    if (reset) {
      const name = reset.dataset.name;
      const ok = await askConfirm({
        title: `New password for ${name}?`,
        text: `Their old password stops working and they are logged out everywhere.`,
        ok: "Make new password", danger: false,
      });
      if (!ok) return;
      const password = generatePassword();
      try {
        await api("PUT", `/api/users/${reset.dataset.reset}/password`, { password });
        showLogin(`New password for “${name}”`, name, password);
      } catch (err) {
        handleError(err);
      }
    }

    if (del) {
      const name = del.dataset.name;
      const ok = await askConfirm({
        title: `Delete ${name}?`,
        text: `${name} won't be able to log in any more. This can't be undone.`,
      });
      if (!ok) return;
      try {
        await api("DELETE", `/api/users/${del.dataset.delete}`);
        await renderRoute();
        showToast(`Deleted ${name}.`);
      } catch (err) {
        handleError(err);
      }
    }
  });

  return { title: "Users", nav: "users" };
}
