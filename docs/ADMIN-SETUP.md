# Admin setup

Everything day to day happens at **`/admin`** — sign in at `https://your-domain/admin/login`
with the administrator account created during deployment
([DEPLOYMENT.md, step 5](DEPLOYMENT.md#5-seed-the-store-and-create-the-first-administrator)).

## First things to do (about 30 minutes)

1. **Settings → Brand**: check the store name, tagline and description (used by Google and
   when links are shared). Upload a logo if you have one; otherwise the typographic
   "Mandy / Hand Made" wordmark is used.
2. **Settings → Contact & social**: replace the placeholder email, phone and **WhatsApp
   number** (international format, e.g. `233241234567`). WhatsApp links across the site use
   this number.
3. **Settings → Delivery fees by region**: set the fee and delivery time for each region, and
   untick regions you don't deliver to. Under **Delivery, pickup & tax**, set the free-delivery
   threshold, pickup details and tax.
4. **Products**: add your bonnets and accessories (see below), or edit the samples.
5. **Homepage & pages**: replace the temporary photographs and adjust the copy.
6. **Settings → Team**: give staff their own access (see below). Don't share your password.

## Team access

Each person signs up for a normal account on the site first, then an administrator grants
access in **Settings → Team** by email:

| Access | Can do |
| --- | --- |
| **Staff** | Orders and fulfilment, the production queue, products, images, categories and collections, homepage content. |
| **Admin** | Everything staff can, plus discount codes, store settings, delivery fees and team access. |
| **Remove access** | Turns them back into a regular customer. |

Every change made in the admin is recorded in the **Activity log** with who made it and when.

## Orders

- **Orders** lists every order with filters by status and search by order number, name,
  email or phone.
- Open an order to see the items (including the exact personalisation), delivery address and
  payment. From there:
  - **Start making this order** → **Mark as shipped** (add the courier and tracking number, and optionally
    email the customer) → **Mark as delivered**.
  - Add private **notes** (never shown to the customer).
  - **Cancel** an order that hasn't shipped, or **Mark as refunded** after refunding in Paystack
    (see [PAYMENTS.md](PAYMENTS.md#refunds-and-cancellations)).

## Production queue (personalised bonnets)

**Production** shows every personalised piece from paid orders that hasn't shipped yet,
oldest first. Each card shows a picture of the design with the name, lettering, thread colour,
band and motif, so the maker can work straight from the screen. Orders waiting 3 days or more
are highlighted. A piece leaves the queue when its order is marked shipped.

Pieces designed in the 3D studio also show their design ID (for example `CFG-7K2M9-QXA4D`): size,
pattern, lining and extras, plus a **View in 3D** button. The button opens the bonnet exactly as it was
ordered, built from the order's own snapshot, so later product changes don't alter it.

## 3D studio set-up

Each bonnet's 3D studio is set up in **Products → (bonnet) → 3D studio set-up →**. It covers how the
bonnet is built (banded or ruffle edge, crown shape, gathers), an optional `.glb` model made from the real
bonnet, and the sizes, patterns, linings and extras customers can choose, with their prices. A live 3D
preview updates as you edit. Nothing is shown to customers until you choose **Published** and save.

Before launch, replace the sample size measurements with your own. Then either upload a model made from
the real bonnet or tick *“I've checked this model against the real bonnet”*. See
[3D-MODELS.md](3D-MODELS.md) for the full guide and the Blender workflow.

## Products

- **Products → New product**: name, description, price, category and collections.
- **Options** are the colours (or sizes) customers choose, each with its own stock, SKU and an
  optional colour swatch. At least one option is required.
- **Personalisation**: tick *Offer this in the personalisation studio* to offer the product in the studio at
  `/personalise`, and set the personalisation fee (leave empty to use the default GH₵30).
- **Images**: upload JPEG, PNG, WebP or AVIF up to 5 MB, drag them into order (the first is the
  main image) and describe each one for screen readers and Google. See
  [IMAGE-REPLACEMENT.md](IMAGE-REPLACEMENT.md).
- **Status**: *Draft* products are hidden; *Active* products are on sale; *Archived* products
  are hidden but kept for past orders. Deleting a product that has been ordered archives it instead, so order history stays intact.
- Badges (New arrival, Best seller, Limited edition, Sale) and *Featured* control how products are highlighted.

Sample products from development are labelled **Sample**. Remove them all at once with
`npm run db:purge-samples`, or archive them one by one.

## Discount codes (admin only)

Create percentage or fixed-amount codes with optional minimum spend, start and end dates,
total uses and uses per customer. Deleting a code that has already been used switches it off instead, so past orders stay accurate.

## Homepage & pages

Each homepage section (hero, statement, collections, best sellers, the personalise feature,
story, benefits, social and newsletter) can be edited, reordered, or hidden. **Save &
publish** updates the live site immediately. **Restore original copy** brings back the
default text (you still need to save).

## Uploads in production

Image uploads need **Cloudinary** configured (see [DEPLOYMENT.md](DEPLOYMENT.md)). Without it,
uploads work on a developer's computer but are refused on the live site, because the hosting
disk isn't permanent. You can always paste an `https://` link to an image already on
Cloudinary or Unsplash instead.

## If you get locked out

Use **Forgotten your password?** on the sign-in page. If no administrator can sign in, a developer can
re-run the seed with `SEED_ADMIN_EMAIL` set to an existing account to restore its admin role
(the password is not changed), then use *Forgotten your password?*.
