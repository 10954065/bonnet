# 3D customisation studio & model pipeline

The studio at `/personalise` shows each bonnet in 3D. Customers can turn it and zoom in, choose a size, satin colour, pattern, lining, an embroidered name and extras, and see the price change as they go. This guide explains:

- where each bonnet's 3D model comes from;
- how to set a bonnet up in the admin;
- how to make an accurate model of a real bonnet in Blender.

## What is real today and what isn't

| Part | Status |
| --- | --- |
| 3D engine (three.js 0.187, React Three Fiber 9.8, drei 10.7) | Installed and running |
| Reference models built from each bonnet's construction settings | Working: banded and ruffle-edge styles, real gathered folds in the geometry |
| Upload of your own `.glb` model per bonnet and per size | Working |
| Satin and silk materials, sheen, folds, patterns that follow the folds, embroidery decals | Working |
| A model checked against the real bonnet | **Not yet.** The current product photos are temporary stock images, so nothing could be checked against Mandy's real bonnets. Every bonnet shows a **“Reference model”** label until you upload a model or tick *“I've checked this model against the real bonnet”* in the admin |
| Size measurements | The sample products use **placeholder** head sizes (52–63 cm). Replace them with your own measurements before launch |
| Blender | **Not installed on the build machine.** The workflow below is written out, but it hasn't been run there |

## How the reference model works

Each bonnet has its own *construction*, set in Admin → Products → (product) → **3D studio set-up**:

- **Style.** *Banded* is a gathered crown sewn into a wide elasticated band. *Ruffle edge* is a gathered crown with an elastic casing and a frill.
- **Fabric.** Satin is glossy, with a stretched highlight along the weave. Silk has a softer lustre.
- **Shape.** Crown fullness, crown height, how far the back drops, band height or frill width and fullness.
- **Gathers.** How many there are and how deep the deepest one is.

The model is built the way the bonnet is sewn. The crown is a circle of fabric pulled in by elastic, and the spare fabric becomes the gathers. Because of that:

- The folds are in the shape itself, not painted on, so they survive every colour and pattern change.
- Patterns are mapped from the flat circle of fabric, so a print runs into each fold the way the real cloth does.
- Changing the size changes the opening and the crown width only. The band height, frill width, seams and number of gathers stay at their real measurements.

The reference model is a good, honest approximation, not a scan. For an exact match, upload a model made from the real bonnet.

## Setting a bonnet up in the admin

Go to Admin → Products → the bonnet → **3D studio set-up →**.

1. **Status.** *Draft* is hidden from customers; *Published* is live. Publishing needs “Offer this in the personalisation studio” ticked on the product.
2. **Construction.** Adjust it while you watch the live preview on the right.
3. **3D model & materials.** Upload a `.glb` file (up to 20 MB) if you have one. The page lists each part of the model and the material zone it was matched to.
   - Parts whose names contain *outer*, *lining*, *band*, *ruffle*, *elastic* or *stitch* are recoloured with the customer's choices.
   - You can change these keywords under *Material zones*.
   - Set **“Modelled at head size”** so other sizes can be fitted from this model. Leave it blank and every size shows the model unchanged.
4. **Fabric texture maps (optional).** Normal, roughness and ambient-occlusion maps photographed or scanned from your satin. Without them, generated micro-crease maps are used.
5. **Options & prices.**
   - **Sizes:** your measured head-size range and crown depth, an optional extra price, and optionally a model made at that exact size.
   - **Patterns:** dots, leopard, floral, waves, or an uploaded tileable print, with the ink colour and repeat size.
   - **Linings:** a colour each.
   - **Extras:** gift box, scrunchie and so on.
   - **Codes:** each option's code is stored on orders, so don't reuse a code for something different.
6. **Opening view.** Turn the preview to the angle customers should see first, then press **Use this view as the opening view**.
7. **Save.**

Prices are always recalculated on the server, from these settings, when an item is added to the bag and again at checkout. Each order line also stores a full snapshot of the design: its options, prices and model settings, plus a design ID like `CFG-7K2M9-QXA4D`. Staff can open the exact ordered bonnet in 3D from the order page or the production queue, even if the product's settings change later.

## Making an accurate model in Blender

Blender is free and open source: <https://www.blender.org/download/>. This workflow uses Blender 4.x.

### 1. Start from the reference model

```bash
# Banded, 56 cm head, uncompressed (best for editing in Blender)
npm run 3d:export -- --out bonnet-banded.glb

# Use the bonnet's own construction (copy the values from the admin)
npm run 3d:export -- --construction '{"style":"RUFFLE_EDGE","crownVolume":1.55,"gatherCount":64}' --head 58 --out ruffle-58.glb
```

The file is in metres, Blender's default. Each part is named after its zone (Outer, Lining, Band, Ruffle, Elastic, Stitching), and the fold shading is stored as vertex colours.

### 2. Match it to the real bonnet

1. **File → Import → glTF 2.0**, and choose the exported file.
2. Photograph the real bonnet from the front, side, back and top on a plain background, with a tape measure in the shot. Add the photos as reference images (**Add → Image → Reference**) and scale them to match the tape measure.
3. Edit the *Outer* mesh until its silhouette matches the photos. Proportional editing (O) works well for this. Keep the opening's circumference equal to the size you measured.
4. For natural folds, add a **Cloth** modifier to *Outer*:
   - **Physical properties:** satin preset or similar (mass about 0.15 kg, low bending stiffness).
   - **Shape → Pin group:** a vertex group on the elastic edge, so the gathers stay in place.
   - **Shape → Shrinking:** a small negative value, so the elastic pulls the fabric in.
   - Run the simulation, pick a frame you like, then **Apply** the modifier.
5. Sculpt fine creases if needed (Sculpt mode, the Cloth and Crease brushes).
6. Keep the *Lining* inside the *Outer* surface. Don't merge the parts: they must stay separate meshes so each zone can be recoloured.

### 3. UVs and texture maps

- Keep or redo the UVs so the outer fabric is unwrapped flat, the way it is cut.
- In the admin, set **Model UV scale** to the number of centimetres of fabric that one UV unit covers. This keeps patterns at their real size. The exported reference model uses 100.
- **Baking (optional).** Bake the folds into a normal map and an ambient-occlusion map (**Render → Bake**, using Cycles). Images embedded in the `.glb` are kept by the studio.

### 4. Export

**File → Export → glTF 2.0** with these settings:

- **Format:** glTF Binary (`.glb`). Images must be embedded, because external files are refused.
- **Include:** selected objects, or the visible ones.
- **Transform:** +Y up (the default).
- **Mesh:** apply modifiers, UVs, normals, vertex colours.
- **Compression:** *off*. Draco needs a decoder from Google's servers, which the site doesn't load, and Draco files are refused on upload. Compress with meshopt instead (step 5).

### 5. Compress with meshopt (recommended)

```bash
npx @gltf-transform/cli optimize bonnet.glb bonnet-web.glb --compress meshopt --texture-compress webp
```

Typical results are 5–10 times smaller files with no visible loss. The studio decodes meshopt in the browser with no extra downloads. KTX2 textures are not supported: use WebP, PNG or JPEG.

### 6. Upload and check

1. Upload `bonnet-web.glb` in the bonnet's 3D studio set-up and check that every part is matched to the right zone.
2. Compare the preview with the real bonnet from every view.
3. Once it matches, tick **“I've checked this model against the real bonnet”**. The customer-facing label then changes from “Reference model”.
4. For exact sizing, export one model per size and upload each to its size.

## Performance and devices

- three.js only downloads on pages that show the 3D studio. Only the chosen bonnet's model is loaded.
- Phones get a lighter mesh, and the resolution drops automatically if the frame rate falls. The scene only redraws when something changes.
- Without WebGL, or if a model fails to load, the studio shows the illustrated preview with a short explanation and a *Try again* button.

## Security notes

- Model uploads go to a staff-only endpoint (`/api/admin/models`) that checks the origin, is rate limited and has a 20 MB limit. Each file is checked by its contents: glTF 2.0 only, nothing linked from outside the file, and no extensions the site can't decode.
- The Content Security Policy allows `'wasm-unsafe-eval'`, for the meshopt decoder bundled with three.js, and `https://res.cloudinary.com` in `connect-src`, where uploaded models are stored. No third-party scripts are added.
