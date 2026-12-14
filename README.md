# brandon-best-ca

Personal website. A scroll-driven walk through the workshop photo: the camera
moves from object to object, and each object that stands for a chapter of the
story lights up and moves when its card or story opens. Built with Astro and a
small TypeScript scroll engine (no runtime libraries, no API calls).

## Run it on your computer

You need Node.js 20 or newer (https://nodejs.org).

```sh
npm install     # first time only
npm run dev     # then open http://localhost:4321
```

`npm run build` makes the final site in `dist/`.

## Deploying

The site is hosted on Vercel at https://www.brandonbest.ca (the bare
`brandonbest.ca` redirects there). Every push to `main` on GitHub deploys it
automatically; pushes to other branches get their own preview link.

## Where things live

- `src/data/content.ts`: all the long-form words (bio, story popups, links).
- `src/data/workshop.ts`: the scroll story. Which object stands for which
  chapter, its glow colour and motion, where the camera looks for each beat,
  and the short card copy.
- `src/data/layers.json`: where each object sits in the picture. Written by
  the art script below, so don't edit it by hand.
- `src/scripts/workshop.ts`: the scroll engine (camera, parallax, glows,
  hotspots, dialogs).
- `src/styles/site.css`: all styling, including each object's motion
  (look for `data-motion`).
- `public/assets/layers/`: the room (`scene.webp`, 3840 x 2160) and the
  person in front of it (`near.webp`).
- `public/assets/heroes/`: the cut-out objects that glow and move, stored a
  little sharper than the room because the camera zooms in on them.

## Changing which object tells which story

In `src/data/workshop.ts`, each object in `meta` has a `story` (the popup it
opens when clicked) and each beat in `beats` has `lights` (the object it
spotlights) and `cam` (where the camera looks: `x`/`y` on the picture from 0
to 1, `z` for zoom, `ax` for where on screen that point lands).

## Swapping in new art

The art script reads the source layers from `work/user/` (all the same size,
lined up when stacked) and writes the web-ready files plus `layers.json`:

```sh
node work/prepare.mjs      # web assets from the original layers, plus layers.json
node work/assemble4k.mjs   # swap in the 4K NB3 re-renders (same positions, sharper)
```

The 4K step uses four Nano Banana re-renders in `work/4k/raw/`: the empty room
at 3840 x 2160, and close-ups of the left shelves, of Brandon, and of the cap.
`work/crops.mjs` holds the crop boxes and writes the reference crops to
`work/4k/ref/`. The script checks each render lines up with the original,
cuts the objects out with the original masks, and matches their tone. If you
change a layer, re-render the crop it sits in with `layer_pipeline.mjs
generate` (the nano-banana-parallax skill), then run both steps again.

Source files it expects: `background.jpeg` (the room), `person.png`, and one
transparent PNG per object (`games`, `drone`, `solar`, `microscope`, `arm`,
`cap`). The poster is cut straight from the room picture. To add an object,
drop its PNG in `work/user/`, add its id to the list in `work/prepare.mjs`, and
give it an entry in `meta` in `src/data/workshop.ts`.

`work/` holds source art and test tooling and is left out of git on purpose
(see `.gitignore`). Keep a copy somewhere safe if you want to re-run it later.

## Testing hooks

- `?p=0.62` jumps to a point in the scroll (0 to 1).
- `?screenshot=1` turns off smoothing and animation for still captures.
- `?reducedMotion=1` previews the reduced-motion version.
