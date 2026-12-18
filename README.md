# Nova laptop store

A computer shop website with a **Node.js + SQLite** backend.
The store is a **single-page app**: one page whose views (laptops, desktops,
deals, search, each product) change instantly without reloading.
The admin is a second single-page app at `/admin`, behind a login.

## Run it

Needs **Node.js 22.13 or newer** (SQLite is built in, nothing else to install).

```bash
git clone <this repository> laptop-store
cd laptop-store
npm install        # once: installs Express and compression
npm start          # http://localhost:3000
```

On the first start the server:

1. creates the database file `data/nova.db`,
2. fills it with 49 sample products,
3. creates an admin account and **prints the password in the terminal**. Save it.

Other commands:

| Command | What it does |
|---|---|
| `npm run dev` | Start and restart automatically when server files change |
| `npm run set-password -- admin NEW_PASSWORD` | Change a password (or add another admin) |
| `npm run reset-db` | Put the sample products back (admin accounts are kept) |
| `npm test` | Run the tests (uses a throwaway database, never your real one) |

Settings go in a `.env` file. Copy `.env.example` to `.env` and edit it
(port, database path, first admin username and password).

## Pages

| URL | View | Drawn by |
|---|---|---|
| `/` | Laptops | `public/assets/js/views/list.js` |
| `/desktops` | Desktops | `views/list.js` |
| `/deals` | Everything on sale | `views/search.js` |
| `/search?q=ryzen` | Search both categories | `views/search.js` |
| `/product/LAL-0027` | One product: picture, price, specs, similar products | `views/product.js` |
| anything else | Not found (HTTP 404) | `views/not-found.js` |

### Admin

| URL | View | Drawn by `public/assets/js/admin/views/` |
|---|---|---|
| `/admin/login` | Log in (returns to the page you asked for) | `login.js` |
| `/admin` | Dashboard: counts, products per brand, best deals, recently changed | `dashboard.js` |
| `/admin/products` | Table: search, filters, sort; edit, copy, view, delete with undo | `products.js` |
| `/admin/products/new` | Add (`?from=CODE` copies a product) | `product-form.js` |
| `/admin/products/CODE/edit` | Edit or delete; warns before leaving with unsaved changes | `product-form.js` |
| `/admin/backup` | Download / copy JSON, import, reset (with undo) | `backup.js` |
| `/admin/account` | Change your username or password (a new password signs out other devices) | `account.js` |

When you are logged in, the server builds your user and the product list into the
admin page, so views draw at once. Logged out, it sends only `{ "user": null }`.
The admin page is never cached.

Every store URL gets the same page shell, `public/index.html`. The router
(`router.js`) draws the right view, catches link clicks so pages change without
reloading, and keeps the Back button and scroll position working.

## Why it is fast

- **One CSS file and one JS file per app.** The server joins the CSS imports and the scripts
  into `store.<hash>.css/js` and `admin.<hash>.css/js` (`server/render.js`). No build step needed.
- **Cached for a year.** The file name changes when the content changes, so browsers keep
  bundles until there is something new.
- **Compressed.** Every text response is gzipped (about 10 KB of JavaScript over the wire).
- **No waiting for data.** The product list is built into the first HTML, so the page draws
  straight away. Moving between views uses that list, with no further requests.
- **Fresh when it matters.** If the tab was away for over a minute, the store asks the
  server for the latest products when you come back.
- **Light drawing.** Product pictures are small inline SVGs, and off-screen sections are
  skipped by the browser (`content-visibility`).

## Responsive

| Width | Layout |
|---|---|
| over 1024px | Full header, hero beside its picture, 4–5 cards per row |
| 761–1024px | Tighter spacing, 3–4 cards per row |
| up to 760px | Search under the logo, tabs share the width, hero stacked, brand chips swipe sideways, product page stacked |
| up to 560px | Two cards per row with compact text; full-width cart |
| up to 360px | One card per row |

It also respects iPhone notches (safe areas), keeps tap targets around 44px,
and turns animations off for people who ask their device for less motion.

## API

Everyone can read; changes need an admin login (session cookie).

| Method | URL | Login | What it does |
|---|---|---|---|
| GET | `/api/products` | – | List. Filters: `?category=laptop`, `?brand=Acer`, `?q=ryzen` |
| GET | `/api/products/:code` | – | One product (404 if missing) |
| POST | `/api/products` | admin | Create |
| PUT | `/api/products/:code` | admin | Update (the code may change) |
| DELETE | `/api/products/:code` | admin | Delete; returns the deleted product |
| POST | `/api/products/import` | admin | Replace all: `{ "products": [...] }` |
| POST | `/api/products/reset` | admin | Back to the sample catalogue |
| POST | `/api/auth/login` | – | `{ "username", "password" }` → sets the session cookie |
| POST | `/api/auth/logout` | – | Ends the session |
| GET | `/api/auth/me` | – | Who is logged in (401 if nobody) |
| PUT | `/api/auth/password` | admin | `{ "current", "next" }` change your password |
| PUT | `/api/auth/username` | admin | `{ "username", "current" }` change your username |

Invalid data gets **400** with `{ "error": "...", "errors": { "field": "message" } }`.

## Folder structure

```
laptop-store/
├── package.json
├── .env.example                 Settings template (copy to .env)
├── test/
│   └── api.test.js              Tests for pages, API, login (npm test)
├── data/                        Database file (created on first start, not in git)
│
├── server/                      Backend (Node + Express + SQLite)
│   ├── server.js                Starts the app: pages, API, first-run setup
│   ├── render.js                Builds the CSS/JS bundles and the page shell
│   ├── config.js                Settings from .env
│   ├── db.js                    Opens the database, creates tables
│   ├── schema.sql               Tables: products, users, sessions
│   ├── validate.js              Checks product data
│   ├── models/
│   │   ├── products.js          All product SQL
│   │   └── users.js             Admins, password hashing, sessions
│   ├── middleware/
│   │   └── auth.js              Reads the session cookie, guards admin routes
│   ├── routes/
│   │   ├── products.js          /api/products
│   │   └── auth.js              /api/auth (with login rate limit)
│   ├── scripts/
│   │   ├── set-password.js
│   │   └── reset-db.js
│   └── data/
│       └── seed-products.json   Sample catalogue
│
└── public/                      Frontend (served as-is)
    ├── index.html               Store page shell (filled in by server/render.js)
    ├── admin.html               Admin page shell
    └── assets/
        ├── css/
        │   ├── main.css         Imports base/, layout/, components/, responsive.css
        │   ├── base/  layout/  components/  responsive.css
        │   ├── admin.css        Admin bundle: main.css + pages/admin.css
        │   └── pages/
        │       └── admin.css    Admin layout and views
        ├── js/
        │   ├── api.js           fetch helper, product list, brand colours
        │   ├── utils.js         $, escapeHtml, usd, discount
        │   ├── templates.js     HTML builders (cards, drawings, spec table)
        │   ├── cart.js          Cart (kept in the browser)
        │   ├── ui.js            Toast messages
        │   ├── router.js        Changes views without reloading
        │   ├── views/
        │   │   ├── list.js      Laptops / desktops: hero, brands, sort
        │   │   ├── product.js   One product
        │   │   ├── search.js    Search and deals
        │   │   └── not-found.js
        │   ├── main.js          Store: registers views, wires buttons, starts
        │   └── admin/
        │       ├── core.js      Admin state, login guard, confirm dialog, form helpers
        │       ├── views/       login, dashboard, products, product-form, backup, account, not-found
        │       └── main.js      Admin: registers views, starts
        └── images/
```

## Script order

Both apps list their scripts, in load order, in `APPS` in `server/render.js`.
Add a new script there or it will not load. Shared: `api → utils → templates → ui → router`.

## Security notes

- Passwords are hashed with scrypt; the database never stores them in plain text.
- The login cookie is `HttpOnly` and `SameSite=Strict`; it is marked `Secure` when `NODE_ENV=production`.
- Five wrong passwords from one IP blocks login for 15 minutes.
- Every product is checked on the server, whatever the browser sends.
- In production, run behind HTTPS (for example a reverse proxy such as Nginx or Caddy).

## Common tasks

| Task | Where |
|---|---|
| Add, edit or delete products | `/admin` |
| Change the sample catalogue | `server/data/seed-products.json`, then `npm run reset-db` |
| Add a brand colour | `BRAND_COLORS` in `public/assets/js/api.js` |
| Add a database column | `server/schema.sql`, `COLUMNS` in `server/models/products.js`, `server/validate.js`, the admin form |
| Change colours or fonts | `public/assets/css/base/variables.css` |
| Add a menu link | `.cat-nav` in `public/index.html` |
| Add a new view | A file in `public/assets/js/views/`, add it to `JS_FILES` in `server/render.js`, `route(...)` in `main.js`, and a page route in `server/server.js` |
