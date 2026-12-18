/* ==========================================================
   Settings view — /admin/settings
   Social media links shown in the store's top bar, footer and
   phone menu. An empty box hides that icon.
   ========================================================== */

const SOCIAL_HINTS = {
  facebook: "https://facebook.com/yourpage",
  instagram: "https://instagram.com/yourname",
  tiktok: "https://tiktok.com/@yourname",
  youtube: "https://youtube.com/@yourchannel",
  telegram: "https://t.me/yourname",
  x: "https://x.com/yourname",
};

async function settingsView() {
  view(`<p class="loading">Loading settings…</p>`);
  let social;
  try {
    ({ social } = await api("GET", "/api/settings"));
  } catch (err) {
    handleError(err);
    return { title: "Settings", nav: "settings" };
  }

  view(`
    <div class="view-head">
      <div>
        <h1>Settings</h1>
        <p class="view-sub">Shown on the store for every visitor.</p>
      </div>
    </div>

    <section class="panel">
      <h2>Social media links</h2>
      <p>Paste the link to each page. The store shows an icon for every box that has a link,
         in the top bar, the footer and the phone menu. Leave a box empty to hide it.</p>

      <form class="settings-form" id="social-form" novalidate>
        ${SOCIAL.map((s) => `
          <label class="field social-field">
            <span><i class="social-badge">${socialIcon(s, 18)}</i>${s.label}</span>
            <input name="${s.key}" type="url" inputmode="url" autocomplete="off" spellcheck="false"
                   placeholder="${SOCIAL_HINTS[s.key]}" value="${escapeHtml(social[s.key] || "")}">
            <small class="err" data-err="${s.key}"></small>
          </label>`).join("")}

        <div class="settings-actions">
          <button type="submit" class="btn btn-primary">Save links</button>
          <a class="btn btn-line" href="/" target="_blank" rel="noopener">View store</a>
        </div>
      </form>
    </section>`);

  const form = $("social-form");
  const values = () => Object.fromEntries(SOCIAL.map((s) => [s.key, form.elements[s.key].value.trim()]));
  let saved = JSON.stringify(values());
  setLeaveGuard(() => JSON.stringify(values()) === saved ||
    askConfirm({ title: "Leave without saving?", text: "Your link changes will be lost.", ok: "Leave" }));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const result = await api("PUT", "/api/settings", { social: values() });
      // Show links the way they were saved (https:// added when missing)
      for (const s of SOCIAL) form.elements[s.key].value = result.social[s.key] || "";
      saved = JSON.stringify(values());
      clearErrors(form);
      const n = Object.keys(result.social).length;
      showToast(n ? `Saved. The store shows ${n} social ${n === 1 ? "link" : "links"}.` : "Saved. No social links are shown.");
    } catch (err) {
      if (err.data?.errors) showErrors(form, err.data.errors);
      else handleError(err);
    } finally {
      btn.disabled = false;
    }
  });

  return { title: "Settings", nav: "settings" };
}
