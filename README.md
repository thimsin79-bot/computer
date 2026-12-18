# Nova laptop store

A computer shop website with a **Node.js + Postgres** backend, ready to deploy on **Vercel** with a **Neon** database.
The store is a **single-page app**: one page whose views (laptops, desktops,
deals, search, each product) change instantly without reloading.
The admin is a second single-page app at `/admin`, behind a login.

## Run it

Needs **Node.js 22.13 or newer**. No database to install: without a `DATABASE_URL`,
it runs a built-in Postgres (PGlite) saved in `data/pglite`.

```bash
git clone <this repository> laptop-store
cd laptop-store
npm install        # once
npm start          # http://localhost:3000
```

On the first start the server:

1. creates the tables (in `data/pglite`, or in Postgres if `DATABASE_URL` is set),
2. fills it with 49 sample products,
3. creates an admin account and **prints the password in the terminal**. Save it.

Other commands:

| Command | What it does |
|---|---|
| `npm run dev` | Start and restart automatically when server files change |
| `npm run set-password -- admin NEW_PASSWORD` | Change a password (or add another admin) |
| `npm run db:check` | Test the database connection (Neon or local) and create the tables if missing |
| `npm run reset-db` | Put the sample products back (admin accounts are kept) |
| `npm test` | Run the tests (uses a throwaway database, never your real one) |

Settings go in a `.env` file. Copy `.env.example` to `.env` and edit it
(port, `DATABASE_URL`, first admin username and password).
To use your Neon database locally too, put its connection string in `DATABASE_URL`
(Neon dashboard → your project → **Connect** → copy the string), then run `npm run db:check`.

## Deploy to Vercel (with Neon Postgres)

Vercel runs the server as short-lived functions with no lasting disk, so the
data lives in Neon. One-time setup:

1. **Import the project.** On vercel.com: *Add New → Project*, pick this GitHub
   repository. Leave the build settings as they are (`vercel.json` sets them). Deploy.
   The first deploy shows an error page until the database is added; that is expected.
2. **Add the database.** In the project: *Storage → Create Database → Neon*
   (free plan), and connect it to the project. This sets `DATABASE_URL`.
3. **Set the admin login.** *Settings → Environment Variables*: add
   `ADMIN_PASSWORD` (at least 8 characters) and, if you like, `ADMIN_USER`.
4. **Redeploy.** *Deployments → … → Redeploy*. The first visit creates the tables,
   adds the 49 sample products and the admin account.
5. Open `https://<your-project>.vercel.app/admin` and log in.

After that, every `git push` to `main` deploys automatically.

Notes:

- `ADMIN_PASSWORD` is only used to create the first admin. Change the password
  later on `/admin/account`.
- To run `npm run set-password` or `npm run reset-db` against Neon, put its
  connection string in `DATABASE_URL` in your local `.env` first.
- The login rate limit is kept in memory, so on Vercel each server instance
  counts separately.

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
| `/admin/settings` | Social media links (Facebook, Instagram, TikTok, YouTube, Telegram, X) shown on the store | `settings.js` |
| `/admin/users` | Add users (admin logins), give one a new password, delete one | `users.js` |
| `/admin/account` | Change your username or password (a new password signs out other devices) | `account.js` |

When you are logged in, the server builds your user and the product list into the
admin page, so views draw at once. Logged out, it sends only `{ "user": null }`.
The admin page is never cached.

Every store URL gets the same page shell, `server/templates/index.html`. The router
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
| GET | `/api/users` | admin | List admin users (no passwords) |
| POST | `/api/users` | admin | `{ "username", "password" }` add a user |
| PUT | `/api/users/:id/password` | admin | `{ "password" }` new password for another user (signs them out) |
| DELETE | `/api/users/:id` | admin | Delete another user (not yourself) |
| GET | `/api/settings` | public | `{ social: { facebook: "https://…", … } }` |
| PUT | `/api/settings` | admin | `{ social: { … } }` save the links (`""` hides one) |

Invalid data gets **400** with `{ "error": "...", "errors": { "field": "message" } }`.

## Folder structure

```
laptop-store/
├── package.json
├── .env.example                 Settings template (copy to .env)
├── test/
│   └── api.test.js              Tests for pages, API, login (npm test)
├── vercel.json                  Vercel: send every request to api/index.js
├── api/
│   └── index.js                 Vercel entry (loads server/server.js)
├── data/                        Local database, data/pglite (created on first start, not in git)
│
├── server/                      Backend (Node + Express + Postgres)
│   ├── server.js                Starts the app: pages, API, first-run setup
│   ├── render.js                Builds the CSS/JS bundles and the page shell
│   ├── config.js                Settings from .env
│   ├── db.js                    Connects to Neon (DATABASE_URL) or local PGlite
│   ├── schema.js                Tables: products, users, sessions
│   ├── setup.js                 First run: tables, sample products, first admin
│   ├── validate.js              Checks product data
│   ├── models/
│   │   ├── products.js          All product SQL
│   │   └── users.js             Admins, password hashing, sessions
│   ├── middleware/
│   │   └── auth.js              Reads the session cookie, guards admin routes
│   ├── routes/
│   │   ├── products.js          /api/products
│   │   ├── auth.js              /api/auth (with login rate limit)
│   │   ├── users.js             /api/users (add, reset, delete admin users)
│   │   └── settings.js          /api/settings (social links)
│   ├── templates/
│   │   ├── index.html           Store page shell (filled in by render.js)
│   │   └── admin.html           Admin page shell
│   ├── scripts/
│   │   ├── set-password.js
│   │   └── reset-db.js
│   └── data/
│       └── seed-products.json   Sample catalogue
│
└── public/                      Frontend (served as-is)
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
        │   ├── menu.js          Brands dropdown, phone menu (☰), social icons
        │   ├── main.js          Store: registers views, wires buttons, starts
        │   └── admin/
        │       ├── core.js      Admin state, login guard, confirm dialog, form helpers
        │       ├── views/       login, dashboard, products, product-form, backup, users, settings, account, not-found
        │       └── main.js      Admin: registers views, starts
        └── images/
```

## Script order

Both apps list their scripts, in load order, in `APPS` in `server/render.js`.
Add a new script there or it will not load. Shared: `api → utils → templates → ui → router`.

## Security notes

- Passwords are hashed with scrypt; the database never stores them in plain text.
- The login cookie is `HttpOnly` and `SameSite=Strict`; it is marked `Secure` when `NODE_ENV=production` and always on Vercel.
- Five wrong passwords from one IP blocks login for 15 minutes.
- Every product is checked on the server, whatever the browser sends.
- Vercel serves the site over HTTPS. Elsewhere, run behind HTTPS (for example Nginx or Caddy).

## Common tasks

| Task | Where |
|---|---|
| Add, edit or delete products | `/admin` |
| Change the sample catalogue | `server/data/seed-products.json`, then `npm run reset-db` |
| Add a brand colour | `BRAND_COLORS` in `public/assets/js/api.js` |
| Add a database column | `server/schema.js` (add an `ALTER TABLE … ADD COLUMN IF NOT EXISTS`), `COLUMNS` in `server/models/products.js`, `server/validate.js`, the admin form |
| Change colours or fonts | `public/assets/css/base/variables.css` |
| Add a menu link | `.cat-nav` (and `.menu-links` for phones) in `server/templates/index.html` |
| Change social links | `/admin/settings` |
| Add a social platform | `SOCIAL` in `public/assets/js/templates.js` and `SOCIAL_PLATFORMS` in `server/models/settings.js` |
| Add a new view | A file in `public/assets/js/views/`, add it to `JS_FILES` in `server/render.js`, `route(...)` in `main.js`, and a page route in `server/server.js` |
