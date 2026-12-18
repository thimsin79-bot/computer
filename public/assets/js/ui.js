/* ==========================================================
   UI — toast message (used by every page)
   Uses: utils.js
   ========================================================== */

let toastTimer;

/**
 * Show a short message at the bottom of the screen.
 * Optional action adds a button: showToast("Deleted", { label: "Undo", run: fn })
 */
function showToast(message, action) {
  const el = $("toast");
  el.textContent = message;

  if (action) {
    const btn = document.createElement("button");
    btn.className = "toast-action";
    btn.textContent = action.label;
    btn.addEventListener("click", () => {
      action.run();
      el.classList.remove("show");
    });
    el.append(btn);
  }

  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), action ? 6000 : 2200);
}

/** Message shown in place of content when loading fails */
function loadErrorHtml(err) {
  return `<p class="empty">${escapeHtml(err.message)}<br>
    <button class="btn btn-primary" onclick="location.reload()" style="margin-top:12px">Try again</button></p>`;
}
