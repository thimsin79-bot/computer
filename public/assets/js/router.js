/* ==========================================================
   Router — changes views without reloading the page
   Shared by the store and the admin app.

   route("/product/:code", view)   registers a view
   setNotFound(view)                view for unknown URLs
   navigate("/desktops")            goes to a URL
   setLeaveGuard(fn)                ask before leaving (e.g. unsaved form);
                                    fn returns true (or a Promise of true) to allow
   startRouter({ inScope, titleSuffix })
                                    draws the current URL, handles link clicks
                                    and the Back button

   A view is a function (params, query) that draws the page and returns
   { title, nav } (or a Promise of it). "nav" marks the active menu link.
   ========================================================== */

const ROUTES = [];
let fallbackView = null;

const ROUTER = {
  // Which links this app handles itself (others load normally)
  inScope: (path) => !/^\/(admin|api|assets)(\/|$)/.test(path),
  titleSuffix: "Nova",
  leaveGuard: null,
  currentUrl: "",
  renderId: 0,
};

/** Register a view. ":name" parts become params.name */
function route(pattern, view) {
  const keys = [];
  const regex = new RegExp("^" + pattern.replace(/:(\w+)/g, (m, key) => {
    keys.push(key);
    return "([^/]+)";
  }) + "/?$");
  ROUTES.push({ regex, keys, view });
}

function setNotFound(view) {
  fallbackView = view;
}

function setLeaveGuard(fn) {
  ROUTER.leaveGuard = fn;
}

/** True if leaving the current view is allowed */
async function canLeave() {
  if (!ROUTER.leaveGuard) return true;
  return Boolean(await ROUTER.leaveGuard());
}

/** Find the view for the current URL and draw it */
async function renderRoute() {
  const id = ++ROUTER.renderId;
  const path = location.pathname;
  const query = new URLSearchParams(location.search);
  let view = fallbackView;
  const params = {};

  for (const r of ROUTES) {
    const m = path.match(r.regex);
    if (m) {
      view = r.view;
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      break;
    }
  }

  ROUTER.leaveGuard = null; // each view sets its own guard
  ROUTER.currentUrl = location.pathname + location.search;

  const result = (await view(params, query)) || {};
  if (id !== ROUTER.renderId) return; // a newer navigation already took over

  document.title = result.title ? `${result.title} · ${ROUTER.titleSuffix}` : ROUTER.titleSuffix;

  document.querySelectorAll("[data-nav]").forEach((a) => {
    const on = a.dataset.nav === result.nav;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

/** Remember where the reader had scrolled, for the Back button */
function saveScroll() {
  history.replaceState({ ...history.state, scroll: scrollY }, "");
}

/**
 * Go to a URL inside the app. Returns false if the leave guard said no.
 * options: replace (no new history entry), keepScroll, force (skip the guard)
 */
async function navigate(url, { replace = false, keepScroll = false, force = false } = {}) {
  if (!force && !(await canLeave())) return false;
  ROUTER.leaveGuard = null;

  if (!replace) saveScroll();
  history[replace ? "replaceState" : "pushState"]({ scroll: 0 }, "", url);
  await renderRoute();

  if (!keepScroll) {
    const target = hashTarget(url);
    if (target) target.scrollIntoView();
    else scrollTo(0, 0);
    // move keyboard / screen reader focus to the new content
    const heading = document.querySelector("main h1");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }
  return true;
}

/** The element a URL's #hash points at, if it is on the page */
function hashTarget(url) {
  const hash = new URL(url, location.href).hash;
  if (!/^#[\w-]+$/.test(hash)) return null;
  return document.getElementById(hash.slice(1));
}

/** Should this link be handled here, without a page load? */
function isAppLink(a, e) {
  if (!a || e.defaultPrevented || e.button !== 0) return false;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (a.target || a.hasAttribute("download")) return false;
  const url = new URL(a.href, location.href);
  return url.origin === location.origin && ROUTER.inScope(url.pathname);
}

function startRouter(options = {}) {
  Object.assign(ROUTER, options);
  history.scrollRestoration = "manual";

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!isAppLink(a, e)) return;
    const url = new URL(a.href, location.href);
    e.preventDefault();

    // Same-page anchor such as #shop: just scroll
    if (url.pathname === location.pathname && url.search === location.search && url.hash) {
      document.querySelector(url.hash)?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    navigate(url.pathname + url.search + url.hash);
  });

  addEventListener("popstate", async (e) => {
    // Back/Forward already changed the URL; if the guard says stay, put it back
    if (!(await canLeave())) {
      history.pushState({ scroll: scrollY }, "", ROUTER.currentUrl);
      return;
    }
    await renderRoute();
    scrollTo(0, e.state?.scroll || 0);
  });

  renderRoute().then(() => {
    if (history.state?.scroll) scrollTo(0, history.state.scroll);
    else hashTarget(location.href)?.scrollIntoView(); // e.g. /?brand=Dell#shop
  });
}
