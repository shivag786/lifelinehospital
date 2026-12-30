# Lifeline Hospital: dynamic website + admin panel

| Part | Tech | Folder | URL (dev) | URL (production) |
|---|---|---|---|---|
| API | Node.js, Express 5, MySQL/MariaDB | `server/` | http://localhost:5000/api | `/api` |
| Public website | React 19 + Vite (reuses `assets/css/style.css`) | `client/` | http://localhost:5173 | `/` |
| Admin panel | React 19 + Vite, dnd-kit, Recharts | `admin/` | http://localhost:5174/admin/ | `/admin` |

The original static `.html` files are kept in the project root. They are only read by `server/db/extract-legacy.js`, which
turned them into `server/db/seed-data.json`. Old links such as `/service-mri.html` or `/blog-healthy-liver-tips.html`
are redirected (301) to their new URLs.

## Live chat (website ⇄ reception)

* The website chat window answers quick questions itself (services, doctors, emergency numbers, location). Any other
  question, "Talk to reception" and every appointment request starts a **live conversation**: the visitor gives name +
  mobile once, then chats normally. The conversation survives page changes and reloads.
* Staff with the **Live Chat** permission (Receptionist, Administrator, Super Admin by default) see it in
  *Admin → Live chat*. While any admin page is open, new visitor messages **ring a chime**, show a pop-up, and appear in
  the sidebar badge and browser-tab title (plus a desktop notification when the tab is in the background).
* Top bar of the admin: **Available / Away** (visitors see "Reception online" or "Leave a message") and
  **sound on/off** (saved per staff member). Browsers only play sound after one click on the page.
* Chat appointment requests are also saved in *Appointments* (source "chatbot"). "Save as appointment" in a chat
  creates one manually.
* *Site settings → Booking & chat*: turn live chat off (the chat falls back to WhatsApp) and edit the welcome,
  "connected" and "nobody available" messages.
* Messages are delivered by polling every few seconds (no WebSocket needed, works on Hostinger). Run
  `npm run db:setup` once after updating: it creates the chat tables and gives existing roles the new permission.

## Facebook & Instagram feed

* Section type **Facebook & Instagram feed** (`social_feed`), placed on the home page after the FAQ. It can be added to
  any page from the section library.
* **Facebook** uses the official Page Plugin with the page link from *Site settings → Social media*. No token is
  needed, but the page must be public.
* **Instagram** uses the official Instagram API (professional account). Paste a long-lived token in
  *Site settings → Instagram feed* and use *Test connection*. The token stays on the server and is renewed
  automatically every week. Posts are cached for 1 hour. Without a token, or if Instagram is down, a "Follow us" card is shown.

## SEO (moving from the WordPress site)

`server/src/seo.js` keeps the rankings of the old WordPress/Yoast site at lifelinesuperspecialityhospital.com:

* **301 redirects** for every old URL: `/about-us/` → `/about`, `/ultrasound/` → `/services/ultrasound`, old blog slugs
  (including the Hindi ones) → `/blog/...`, `/dr-*/` → `/doctors`, department pages → `/departments`,
  `sitemap_index.xml` → `/sitemap.xml`, `/category/*`, `/tag/*`, `/feed/` → `/blog`. Trailing slashes are removed.
* **Server-rendered head** on every page: title, description, canonical, Open Graph/Twitter, JSON-LD (Hospital,
  WebSite, WebPage, BreadcrumbList, BlogPosting / MedicalProcedure), the 3 Search Console verification tags and
  Google Tag Manager `GTM-KMMBTJV4` + Google tag `GT-K8FZ6RZ9` (editable in *Admin → Site settings → SEO*).
* `/robots.txt` and `/sitemap.xml` are generated from the database. Unknown URLs return a real 404 with `noindex`.
* Pages are indexable on the `SITE_URL` domain (or with `NODE_ENV=production`); on any other address every page is `noindex`, so a staging copy never gets indexed. `SEO_ALLOW_INDEX=true/false` overrides this.
* `server/db/seo-live.js` holds the old site's custom titles/descriptions. Run `npm run db:seo` once on an existing
  database to apply them (a fresh `db:setup` applies them automatically).
* **Blog**: the 7 articles were imported word-for-word from the WordPress site by `server/db/import-wp-blog.js`
  (Elementor wrappers removed, headings/lists/tables/FAQ and callout boxes kept, cover images saved in
  `assets/images/blog/`). They live in `seed-data.json`; run `npm run db:blogs` once to load them into an existing
  database (matched by slug, views/likes/comments kept).

## Setup

Requires Node.js 20+ and MySQL 5.7+/MariaDB 10.4+ (XAMPP's MySQL works as is).

```bash
cp server/.env.example server/.env   # set DB credentials, JWT_SECRET, first admin login
npm run setup                        # installs everything, creates the DB and seeds the real hospital content
npm run dev                          # API + website + admin with hot reload
```

Sign in at http://localhost:5174/admin/ with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`
(default `admin@lifelinehospital.in` / `Admin@12345`). **Change the password after first login** (My profile).

Production: `npm run build && npm start`. One Node process then serves the site, the admin and the API on `PORT`.

| Command | What it does |
|---|---|
| `npm run db:setup` | Create tables and seed if empty. Safe to re-run; it also syncs new permissions. |
| `npm run db:reset` | **Drops** the database and rebuilds it from the seed. |
| `npm run db:demo` | Adds sample appointments and page views to try the dashboard. Remove them with `npm run db:demo -- --clear`. Development only. |

## How "everything by position" works

* **Pages are stacks of sections** (`pages` → `page_sections.position`). In *Admin → Pages & sections* you can drag a
  section's handle to reorder it, use the switch to show or hide it, edit its content in the side drawer, and duplicate,
  delete or insert new sections from a library of 27 types. A live desktop/mobile preview reloads after each change.
* **Every list is ordered by position**: doctors, departments, services, testimonials, FAQs, gallery, phone directory,
  blog categories and the three menus. Drag to reorder; quick toggles control *Visible*, *Featured* and *Show on home*.
* Data sections (Doctors, Services, Departments, Blog…) choose *which* records to show (e.g. "featured doctors, max 4").
  The records' own order decides *where* each one appears.
* The **Service detail** and **Blog post** templates are also section stacks, so every service page and article shares
  one arrangeable layout.
* Inside a section, repeaters (slides, cards, checklist points, counters…) are drag-sortable too.
* Button links accept `whatsapp:<message>` (opens WhatsApp with that text), `tel:<number>` or a normal URL.

## Roles & permissions

65 permissions (module × action: view, create, edit, delete, publish, export) are grouped in a matrix under
*Admin → Roles & permissions*. Built-in roles:

| Role | Can do |
|---|---|
| Super Admin | Everything. Cannot be edited or deleted; at least one active Super Admin must always exist. |
| Administrator | Everything except managing roles and deleting users. |
| Content Editor | Pages, sections, media, hospital content and blog, but not deleting pages or managing users. |
| Receptionist | Dashboard, appointments (incl. CSV export), phone directory, read-only doctors/departments. |

Permission checks run on the server for every request and are re-read each time, so changes apply immediately. The admin
UI also hides what a role can't use. Only a Super Admin can create or modify Super Admin accounts.

## Data captured from the website

* The appointment form and the chat assistant save requests to **Appointments** and still hand off to WhatsApp.
  This can be switched in *Settings → Booking & chat*.
* Blog comments are held for moderation. Likes are counted per article and service.
* Anonymous daily page-view counts power the dashboard traffic charts. No personal data or cookies are used for this.

## Security notes

* Passwords are hashed with bcrypt, and the session is a JWT in an httpOnly, SameSite=Strict cookie. Login and public
  forms are rate-limited.
* Admin-authored HTML (rich text, blog content) is sanitised on save. Uploads are limited to images/PDF, max 8 MB.
* Before going live, set a long random `JWT_SECRET`, use a dedicated MySQL user (not root), serve over HTTPS and set
  `NODE_ENV=production`.
