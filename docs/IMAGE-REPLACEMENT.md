# Replacing the temporary images

The photographs on the homepage and on the sample products are **free-licence Unsplash
stand-ins**. None of them show Mandy Hand Made's actual work. Replace them with your own
photography before launch; real photos of real bonnets sell far better.

Where each temporary image comes from is recorded (with photographer credits) in
[`src/config/media.ts`](../src/config/media.ts).

## Where to change images

| Image | Where |
| --- | --- |
| Homepage hero, editorial banner, brand story, collection tiles, social gallery | **Admin → Homepage & pages** → the section → its image |
| Product photos | **Admin → Products** → the product → Images |
| Category and collection images | **Admin → Categories & collections** |
| Logo | **Admin → Settings → Brand** |
| Browser-tab icon (favicon), app icon, home-screen icon | The logo mark: an italic “M” wearing a satin bonnet, drawn in code in [`src/lib/brand/logo.ts`](../src/lib/brand/logo.ts). After changing it, run `npm run brand:icons` to redraw `src/app/icon.svg`, `src/app/favicon.ico` and the files in `public/brand/`; the app icons update by themselves. |

**Brand files.** `public/brand/` holds the mark for use elsewhere: `mandy-hand-made-mark.svg` (for light
backgrounds, e.g. labels and stickers), `mandy-hand-made-icon.svg` (the dark square), and
`mandy-hand-made-icon-1024.png` (a profile picture for Instagram, WhatsApp Business and similar).

## Recommended sizes

Upload the largest good-quality version you have (up to 5 MB). The site automatically
creates smaller, modern-format copies for each screen size, so you never need to resize for
phones yourself.

| Image | Shape | Suggested size | Tips |
| --- | --- | --- | --- |
| Hero | Landscape 3:2 | 2400 × 1600 px | Keep the face or product away from the far left, where the headline sits. Set the **focal point** (and a separate one for phones) so the important part stays in frame. |
| Editorial banner | Wide 16:9 | 2400 × 1350 px | Calm, textured images work best behind text. |
| Brand story | Portrait 4:5 | 1600 × 2000 px | |
| Collection tiles | Portrait 4:5 | 1200 × 1500 px | |
| Product photos | **Portrait 4:5** | 1600 × 2000 px | Plain, light backgrounds; the same framing for every product; include one photo with the name visible on personalised pieces. |
| Social gallery | Square 1:1 | 1080 × 1080 px | |
| Logo | Wide, transparent PNG | 600 px wide | Optional — the typographic wordmark is used without one. |

**Focal point** is written as horizontal % then vertical %, e.g. `50% 30%` means centred,
toward the top. It decides what stays visible when the image is cropped for different screens.

## Describing images

Every image has a short description ("alt text") read aloud to blind customers and used by
Google. Describe what is in the picture, for example *"Royal blue satin bonnet with
'Nimoh' stitched in white script on a navy band"* — not *"image1.jpg"* or *"bonnet"*.

## Photography checklist

- Natural daylight, no harsh flash; satin shows its sheen best in soft side light.
- Shoot every product from the same angle and distance so the shop grid looks even.
- Show personalised bonnets with a real name and the motif clearly visible.
- Include a worn shot (on hair or a model) for each style.
- Only use photos you own or have permission to use.

## Removing the stand-ins completely

1. Replace every homepage image in **Admin → Homepage & pages**.
2. Remove the sample products: `npm run db:purge-samples` (or archive them in the admin).
3. Optionally delete the Unsplash entries in `src/config/media.ts`. They are only used to seed a
   new database, so this doesn't affect the live site.
