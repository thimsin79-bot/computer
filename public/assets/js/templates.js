/* ==========================================================
   Templates — functions that return HTML strings
   Uses: api.js, utils.js
   Products are referred to by their code (e.g. "LAL-0027").
   ========================================================== */

/* ---- Product pictures ---- */

/** Shared gradient for a brand-coloured screen */
function screenGradient(p, id) {
  const [light, dark] = BRAND_COLORS[p.brand] || DEFAULT_COLORS;
  return `
    <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${light}"/>
      <stop offset="1" stop-color="${dark}"/>
    </linearGradient>`;
}

/** Drawn laptop */
function laptopSvg(p, id) {
  const g = "grad-" + id;
  return `
    <svg viewBox="0 0 200 120" aria-hidden="true">
      <defs>${screenGradient(p, g)}</defs>
      <ellipse cx="100" cy="114" rx="88" ry="5" fill="#06222e" opacity=".18"/>
      <rect x="34" y="6" width="132" height="88" rx="6" fill="#1b3a48"/>
      <rect x="40" y="12" width="120" height="76" rx="2" fill="url(#${g})"/>
      <path d="M40 70 C70 55 100 85 160 60 V88 H40Z" fill="#06222e" opacity=".25"/>
      <text x="100" y="54" text-anchor="middle" font-family="Space Grotesk,sans-serif"
            font-weight="700" font-size="16" fill="#fff">${escapeHtml(p.brand)}</text>
      <path d="M14 96 H186 L178 108 Q176 111 172 111 H28 Q24 111 22 108Z" fill="#b8c8cf"/>
      <rect x="14" y="93" width="172" height="4" rx="2" fill="#dbe5ea"/>
      <rect x="84" y="97" width="32" height="3" rx="1.5" fill="#8aa1ab"/>
    </svg>`;
}

/** Drawn desktop: tower, mini PC or all-in-one */
function desktopSvg(p, id) {
  const g = "grad-" + id;
  const brand = `<text x="88" y="52" text-anchor="middle" font-family="Space Grotesk,sans-serif"
            font-weight="700" font-size="15" fill="#fff">${escapeHtml(p.brand)}</text>`;

  // All-in-one: one big screen on a stand
  if (p.form === "All-in-One") {
    return `
      <svg viewBox="0 0 200 120" aria-hidden="true">
        <defs>${screenGradient(p, g)}</defs>
        <ellipse cx="100" cy="114" rx="70" ry="5" fill="#06222e" opacity=".18"/>
        <rect x="26" y="4" width="148" height="92" rx="6" fill="#1b3a48"/>
        <rect x="31" y="9" width="138" height="78" rx="2" fill="url(#${g})"/>
        <path d="M31 68 C70 52 110 84 169 58 V87 H31Z" fill="#06222e" opacity=".25"/>
        <text x="100" y="52" text-anchor="middle" font-family="Space Grotesk,sans-serif"
              font-weight="700" font-size="16" fill="#fff">${escapeHtml(p.brand)}</text>
        <rect x="26" y="88" width="148" height="8" rx="3" fill="#b8c8cf"/>
        <path d="M90 96 H110 L116 110 H84Z" fill="#8aa1ab"/>
        <rect x="70" y="108" width="60" height="5" rx="2.5" fill="#b8c8cf"/>
      </svg>`;
  }

  // Tower or mini PC beside a monitor
  const box = p.form === "Mini PC"
    ? `<rect x="150" y="88" width="40" height="18" rx="3" fill="#2b4a58"/>
       <rect x="154" y="95" width="16" height="2" rx="1" fill="#8aa1ab"/>
       <circle cx="182" cy="97" r="2" fill="#6fd3ff"/>`
    : `<rect x="152" y="20" width="38" height="88" rx="4" fill="#2b4a58"/>
       <rect x="157" y="28" width="28" height="3" rx="1.5" fill="#8aa1ab"/>
       <rect x="157" y="35" width="28" height="3" rx="1.5" fill="#8aa1ab"/>
       <circle cx="171" cy="96" r="3" fill="#6fd3ff"/>`;

  return `
    <svg viewBox="0 0 200 120" aria-hidden="true">
      <defs>${screenGradient(p, g)}</defs>
      <ellipse cx="100" cy="114" rx="92" ry="5" fill="#06222e" opacity=".18"/>
      <rect x="10" y="10" width="156" height="84" rx="5" fill="#1b3a48"/>
      <rect x="15" y="15" width="146" height="72" rx="2" fill="url(#${g})"/>
      <path d="M15 70 C55 54 100 84 161 60 V87 H15Z" fill="#06222e" opacity=".25"/>
      ${brand}
      <path d="M78 94 H98 L102 108 H74Z" fill="#8aa1ab"/>
      <rect x="62" y="106" width="52" height="5" rx="2.5" fill="#b8c8cf"/>
      ${box}
    </svg>`;
}

/** Picture for any product */
function productSvg(p, id) {
  return p.category === "desktop" ? desktopSvg(p, id) : laptopSvg(p, id);
}


/* ---- Cards and sections ---- */

/** Price, with the old price crossed out when on sale */
function priceHtml(p) {
  const old = p.was ? `<s>${usd(p.was)}</s>` : "";
  return `<div class="price"><b>${usd(p.price)}</b>${old}</div>`;
}

/** Second spec line: screen for laptops, form + monitor for desktops */
function displayLine(p) {
  return p.category === "desktop" ? `${p.form} · ${p.screen}` : `${p.storage} · ${p.screen}`;
}

/** One product card in the grid */
function productCard(p) {
  const code = escapeHtml(p.code);
  const url = escapeHtml(productUrl(p.code));
  const badge = p.was ? `<span class="badge-off">-${usd(discount(p))}</span>` : "";

  return `
    <article class="card">
      ${badge}
      <a class="card-pic" href="${url}" tabindex="-1" aria-hidden="true">
        ${productSvg(p, code)}
      </a>
      <span class="code">${code}</span>
      <h3><a href="${url}">${escapeHtml(p.brand)} ${escapeHtml(p.name)}</a></h3>
      <ul class="specs">
        <li>${escapeHtml(p.cpu)} · ${escapeHtml(p.ram)}</li>
        <li>${escapeHtml(displayLine(p))}</li>
        <li>${escapeHtml(p.os)}</li>
      </ul>
      ${priceHtml(p)}
      <button class="add-btn" data-add="${code}">Add to cart</button>
    </article>`;
}

/** A titled section holding a grid of cards */
function productSection(title, info, products) {
  return `
    <section class="brand-section">
      <div class="section-head">
        <h2>${escapeHtml(title)}</h2>
        <span>${info}</span>
      </div>
      <div class="product-grid">${products.map(productCard).join("")}</div>
    </section>`;
}


/* ---- Cart and dialog ---- */

/** One row in the cart drawer */
function cartRow(p, qty) {
  const code = escapeHtml(p.code);
  return `
    <div class="cart-item">
      <b>${escapeHtml(p.brand)} ${escapeHtml(p.name)}</b>
      <span>${usd(p.price * qty)}</span>
      <div class="qty">
        <button data-minus="${code}" aria-label="Remove one">−</button>
        <span>${qty}</span>
        <button data-add="${code}" aria-label="Add one">+</button>
      </div>
    </div>`;
}

/** Spec rows for a product: [label, value], skipping empty fields */
function specRows(p) {
  return [
    ["Type", p.form || (p.category === "laptop" ? "Laptop" : "")],
    ["CPU", p.cpu],
    ["Memory", p.ram],
    ["Storage", p.storage],
    [p.category === "desktop" ? "Monitor" : "Display", p.screen],
    ["Graphics", p.gpu],
    ["OS", p.os],
    ["Weight", p.weight],
    ["Warranty", p.warranty],
  ].filter(([, v]) => v);
}

/** Spec table */
function specTable(p) {
  return `
    <table class="spec-table">
      ${specRows(p).map(([k, v]) => `<tr><td>${k}</td><td>${escapeHtml(v)}</td></tr>`).join("")}
    </table>`;
}


/* ---- Social media ----
   Platforms in the order they are shown. Links come from the server
   (admin → Settings); a platform without a link isn't shown. */
const SOCIAL = [
  { key: "facebook",  label: "Facebook",
    icon: `<path fill="currentColor" d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21z"/>` },
  // Solid badge; the note is cut out in the background colour (--social-cut)
  { key: "tiktok",    label: "TikTok",
    icon: `<rect x="3" y="3" width="18" height="18" rx="4.5" fill="currentColor"/><path class="social-cut" transform="translate(12 12) scale(.6) translate(-12 -12)" d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3.1a7 7 0 0 1-3.9-1.2v6.1a5.8 5.8 0 1 1-5.8-5.8l.6.1v3.2a2.7 2.7 0 1 0 2 2.6V3z"/>` },
  { key: "instagram", label: "Instagram",
    icon: `<rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"/>` },
  { key: "telegram",  label: "Telegram",
    icon: `<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M21 4.5 2.8 11.4l6.1 2.2L19 7.2l-8.3 8V20l3.3-3.6 4.6 3.4z"/>` },
  { key: "youtube",   label: "YouTube",
    icon: `<rect x="2.6" y="5.4" width="18.8" height="13.2" rx="4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M10.2 9.4v5.2l4.4-2.6z"/>` },
  { key: "x",         label: "X",
    icon: `<path fill="currentColor" d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.9 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z"/>` },
];

const socialIcon = (s, size = 22) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${s.icon}</svg>`;

/** Icon links for the platforms that have a link. links: { facebook: "https://…", … } */
function socialLinks(links = {}) {
  return SOCIAL.filter((s) => links[s.key])
    .map((s) => `<a class="social-link" href="${escapeHtml(links[s.key])}" target="_blank" rel="noopener"
                   aria-label="Nova on ${s.label}" title="${s.label}">${socialIcon(s)}</a>`)
    .join("");
}
