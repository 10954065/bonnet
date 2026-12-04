# Deployment

This guide takes the store from this repository to a live site on **Vercel** with a managed
**PostgreSQL** database. Allow about an hour the first time.

## What you need

| Service | Why | Notes |
| --- | --- | --- |
| [Vercel](https://vercel.com) | Hosts the site | Hobby works for launch; Pro adds team access and higher limits. |
| PostgreSQL | Orders, products, accounts | Neon or Supabase (both on the Vercel Marketplace), or any Postgres 15+. |
| [Paystack](https://paystack.com) | Card and mobile money payments in GHS | See [PAYMENTS.md](PAYMENTS.md). |
| [Resend](https://resend.com) | Order and account emails | Needs a verified sending domain. |
| [Cloudinary](https://cloudinary.com) | Product and homepage image uploads | **Required in production** — uploads are not saved on Vercel's disk. |
| A domain | e.g. `mandyhandmade.com` | Point it at Vercel in step 6. |

## 1. Create the database

Create a Postgres database and copy its connection string. Use the **pooled** connection
string if your provider offers one, and make sure it ends with `?sslmode=require` (Neon and
Supabase include this).

## 2. Import the project into Vercel

1. In Vercel: **Add New → Project**, choose this GitHub repository.
2. Framework preset: **Next.js** (detected automatically).
3. The build command comes from `package.json` (`vercel-build`): it generates the Prisma
   client, **applies database migrations**, then builds. Leave Vercel's build command empty.

## 3. Set environment variables

In **Project → Settings → Environment Variables**, add these for **Production** (and Preview
if you use preview deployments with a separate database). Every name is documented in
[`.env.example`](../.env.example).

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Your live address, e.g. `https://mandyhandmade.com` (no trailing slash). Used for payment callbacks, emails and SEO. |
| `DATABASE_URL` | The connection string from step 1. |
| `PAYSTACK_SECRET_KEY` | `sk_test_…` first; switch to `sk_live_…` when going live. |
| `RESEND_API_KEY` | From Resend → API Keys. |
| `EMAIL_FROM` | e.g. `Mandy Hand Made <orders@mandyhandmade.com>` — the domain must be verified in Resend. |
| `ADMIN_NOTIFICATION_EMAIL` | Where new-order alerts go. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From the Cloudinary dashboard. |
| `CLOUDINARY_FOLDER` | Optional, defaults to `mandy-hand-made`. |
| `CRON_SECRET` | A long random string (e.g. `openssl rand -hex 32`). Vercel sends it to the scheduled job. |
| `SHOW_SAMPLE_DATA` | Leave unset (sample products are hidden in production). |

Do **not** set `PAYSTACK_API_BASE` in production — it exists only for automated tests.

## 4. Deploy

Click **Deploy**. The first build applies all migrations to the empty database.

## 5. Seed the store and create the first administrator

Run this once from your own computer, pointing at the **production** database:

```bash
# In a terminal in this project, with the production DATABASE_URL:
DATABASE_URL="postgresql://…" \
SEED_ADMIN_EMAIL="you@yourdomain.com" \
SEED_ADMIN_PASSWORD="a-long-unique-password" \
SEED_SAMPLE_DATA="false" \
npm run db:seed
```

This creates store settings, delivery fees for all 16 regions, categories, collections, the
homepage copy and your admin account. `SEED_SAMPLE_DATA="false"` skips the development sample
products so you start with an empty catalogue. Running the seed again never overwrites your
edits or changes an existing password.

Then sign in at `https://your-domain/admin/login` and follow [ADMIN-SETUP.md](ADMIN-SETUP.md).

## 6. Connect your domain

**Project → Settings → Domains → Add**, then create the DNS records Vercel shows at your domain
registrar. Once it is live, make sure `NEXT_PUBLIC_SITE_URL` matches the final domain exactly
and redeploy.

## 7. Finish payments and email

- Add the Paystack webhook URL and callback URL — see [Paystack set-up](PAYMENTS.md#set-up).
- In Resend, verify the sending domain (add the DNS records it shows).
- Place a test order end to end with a Paystack test card before switching to live keys.

## Scheduled job

`vercel.json` runs `/api/cron/expire-orders` daily at 03:00 UTC. Stock is reserved for 45
minutes while a customer pays; this job cancels orders left unpaid after that and returns their
stock. It refuses to run unless `CRON_SECRET` is set. Expired reservations are also released
whenever someone opens checkout, so a once-a-day job (the limit on Vercel Hobby) is enough.

## Updating the site

Push to the `main` branch; Vercel builds and deploys automatically, applying any new
migrations first. Database changes are always additive migrations in `prisma/migrations/`.

**Bonnets only.** The store sells bonnets only. If your database was seeded before that change,
run the seed once more (step 5, with `SEED_SAMPLE_DATA="false"`). It removes the old scrunchie,
pillowcase, hair-accessory, beauty and gift-set categories, collections and sample products, and
updates homepage text you haven't edited. Products you added yourself in those categories, and any
product on an order, are archived rather than deleted. The shop picks up the change within an hour,
or straight away after the next deploy.

## Backups

Turn on automated backups / point-in-time recovery in your database provider. Neon and
Supabase both offer this; check how many days are kept on your plan.

## Before launch checklist

- [ ] `NEXT_PUBLIC_SITE_URL` is the final `https://` domain
- [ ] A test order was paid with a Paystack **test** card and appeared in `/admin/orders`
- [ ] The confirmation email arrived (check spam the first time)
- [ ] Real contact email, phone and WhatsApp number saved in **Admin → Settings**
- [ ] Sample products removed or hidden (`npm run db:purge-samples` against production if you seeded them)
- [ ] Temporary Unsplash images replaced — see [IMAGE-REPLACEMENT.md](IMAGE-REPLACEMENT.md)
- [ ] Each bonnet's **3D studio set-up** has your real size measurements and prices, and either a model made
  from the real bonnet or the “checked against the real bonnet” box ticked — see [3D-MODELS.md](3D-MODELS.md)
- [ ] Paystack switched to **live** keys and the live webhook URL saved
- [ ] Database backups enabled

## Running the tests

```bash
npm run typecheck && npm run lint && npm test   # unit tests
npm run build && npm run test:e2e               # end-to-end (uses a mock Paystack)
```

End-to-end tests start the built site on port 3417 and a mock Paystack on 4545, and create
real orders in whatever `DATABASE_URL` points at — **use a development database, never
production.**
