# Squeeze Street brand

The logo is Squeezy, the lemon mascot: a cool lemon with a leaf quiff, shades pushed down his nose and a raised brow, over "Squeeze Street" in Bagel Fat One (fonts/).

## One model

Squeezy is drawn once, in `js/mascot.js` (the model sheet is at the top of that file). The game, the logo, the favicon and every file here are built from those same parts, so he looks the same everywhere. `png/model-sheet.png` shows all of it on one page.

- Body: a chubby lemon lying on its side, tilted 20 degrees. Lemon yellow, one pale shine top left, one amber shade lower right, a few peel pores, a heavy ink outline.
- Leaf: one green quiff sweeping up and back, a lit half and a shaded half.
- Face: shades slid down the nose, eyes peering over them (left lid heavy, right brow up), a big grin with a coral tongue.
- Hands: white gloves on short ink arms. They only come out to gesture. No legs: he is a sticker.
- Poses: talk (the mark), wave, cheer, wow, think, wink, worried, proud, sleepy, point.
- Outfit: `ceo` is a top hat and a bow tie. Gold is the same drawing cast in gold, with a sparkle on the shades.
- Small cut: under about 40 px the face is only the shades and the grin.

Colours come from `SS.ART.pal` in `js/core.js` (ink #1b1f3b, lemon #ffd83d, lemon deep #f2ae00, lemon pale #fff4b8, leaf #35c977, leaf deep #1c9655, coral #ff6257). Light comes from the top left.

The letters are cut like thick stickers: an ink outline, a deep lip under every bottom edge, a pale rim on every top edge.

## Files

- `logo.svg` is the stacked logo (the default). `logo-horizontal.svg` is for wide spaces. `mark.svg` is the lemon alone, for 64 px and up. `mark-small.svg` is the favicon cut, for 32 px and below.
- `png/` holds transparent renders: logo-2048, mark-1024, mark-512, favicon-32 and favicon-16, plus `model-sheet.png`. The game's `favicon.svg` and `favicon-32.png` are the small mark.
- Two renders have a background: `png/logo-sky-2048.png` (the logo on the brand sky, 2048 x 2048) and `png/logo-scene-3840.png` (the logo over the game's title-screen street, 3840 x 2160).
- To rebuild, run `node brand/concepts/mascot/build.js`. It writes these SVGs, the favicon and `js/logo.js` (the animated title-screen cut). Add `--png` to also re-render the PNGs with headless Chrome, and `--scene` with it to re-render the logo over the street (do that whenever the scene art changes).
- `concepts/` holds the other logo directions. The retired "Lemon S" finals are in `concepts/letter/final/`.
