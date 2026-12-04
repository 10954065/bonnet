# Mandy Hand Made — Handmade Satin Bonnets & Hair Rituals

A cinematic, editorial e-commerce storefront for handmade satin bonnets (personalised
with the customer's name), silk essentials and hair accessories, built for a client of
**Sunleon Router Enterprise**.

> *Your beauty. Your ritual. Your softness.*

The whole brand identity (name, tagline, palette, contact
details, social links, imagery) is centralised in [`src/config/brand.ts`](src/config/brand.ts)
and [`src/config/media.ts`](src/config/media.ts), and runtime-editable from `/admin`.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript strict |
| Styling & motion | Tailwind CSS 4, Motion (Framer Motion), Lucide icons |
| Data | PostgreSQL, Prisma 7 (driver adapter `@prisma/adapter-pg`), Zod |
| Payments | Paystack (server-side initialise + verify, signed webhooks) |
| Email | Resend (HTTP API) |
| Images | Cloudinary (falls back to local storage in development) |
| Tests | Vitest (unit), Playwright (end-to-end) |

## Highlights

- **3D customisation studio** (`/personalise`): each bonnet is shown in 3D (three.js / React Three Fiber),
  built from its own construction (banded or ruffle edge, real gathered folds) or from an uploaded `.glb`
  model. Customers turn and zoom it, choose the size, satin, pattern, lining, an embroidered name, a motif
  and extras, and see a live price.
  - Every choice is re-validated and re-priced on the server.
  - Each order line stores a full design snapshot with an ID such as `CFG-7K2M9-QXA4D`, which staff can
    open in 3D.
  - Without WebGL, the studio falls back to an illustrated preview.
  - Set-up is per product in the admin. See [docs/3D-MODELS.md](docs/3D-MODELS.md).
- **Guest-first shopping**: no account is needed to order, track an order or keep a wishlist.
- **Server-authoritative checkout** with Paystack, stock reservation and idempotent payment confirmation.

## Quick start

```bash
cp .env.example .env          # then edit values
npm install
npm run db:up                 # local Postgres in Docker (port 5442)
npm run db:migrate            # apply migrations
npm run db:seed               # settings, content, catalogue structure, sample products, admin
npm run dev                   # http://localhost:3000
```

The first administrator is created from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development, production build, production server |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright, against a production build and a mock Paystack; run `npm run build` first and use a development database) |
| `npm run db:migrate` / `db:deploy` | Create/apply migrations locally / apply in production |
| `npm run db:seed` | Idempotent seed |
| `npm run db:purge-samples` | Remove development sample products before launch |
| `npm run 3d:export` | Export a bonnet's reference model as a GLB for Blender (see [docs/3D-MODELS.md](docs/3D-MODELS.md)) |

## Sample data

Development sample products are flagged `isSample = true`. They are visible in
development, hidden in production unless `SHOW_SAMPLE_DATA=true`, and removed with
`npm run db:purge-samples`. Product photography in the seed is temporary Unsplash
imagery and does not depict the client's products.

## Documentation

| Guide | For |
| --- | --- |
| [Deployment](docs/DEPLOYMENT.md) | Vercel, database, environment variables, domain, launch checklist |
| [Admin setup](docs/ADMIN-SETUP.md) | First steps in `/admin`, team roles, orders, the production queue, products |
| [Payments](docs/PAYMENTS.md) | How Paystack payments are verified, test and live keys, refunds |
| [Image replacement](docs/IMAGE-REPLACEMENT.md) | Replacing the temporary photographs, sizes and focal points |
| [3D studio & models](docs/3D-MODELS.md) | Setting up each bonnet's 3D studio, sizes and prices, and the Blender model workflow |

## Installable app & SEO

The store can be installed to a phone's home screen (web manifest, generated icons, offline page).
Its service worker only caches build assets and images. Pages, prices, the bag, checkout, accounts and admin always come from
the network. `robots.txt` keeps private areas out of search engines, `sitemap.xml` lists every public page and
product, and product, breadcrumb and organisation structured data is included.
