# Maintaining rfs.tools

The [homepage](https://rfs.tools/) introduces a selection of projects.
The [catalog](https://real-fruit-snacks.github.io/#catalog) has search, platform
filters and the full list of repositories. Each tool’s own page has its
current downloads and setup instructions.

## Preview

Run `python -m http.server 8000 --bind 127.0.0.1` at the repository root.
Open [the homepage](http://127.0.0.1:8000/) and [the recovery page](http://127.0.0.1:8000/404.html).
Serve the root so that the same asset paths work on a missing page at any depth.

The site defaults to dark, even on a computer set to light. The theme switch
saves a preference on this device and works for the current tab when storage
is off. Afterglow plays once. Reduced motion keeps the landscape still.

## Update a project

1. Check the name, supported platforms, website and repository against the
   [catalog data](https://github.com/Real-Fruit-Snacks/Real-Fruit-Snacks.github.io/blob/main/tools.json).
2. Edit its `.project` section in [index.html](../index.html). Keep the
   repository slug as the section ID. It also identifies shared links such as
   [the Open File preview](https://rfs.tools/#open-file). Give the heading
   its own ID and match the section’s `aria-labelledby` to it.
3. Use the project’s small SVG in [assets/tools](../assets/tools/). Put the
   two WebP screenshots in [assets/examples](../assets/examples/) with names
   like `open-file-dark.webp` and `open-file-light.webp`. Use sample data.
   Match each image’s dimensions and alternative text to the screenshot.
4. Open the project link, check its screenshot at full size and try its
   source link. The copy button derives the clone command from that link.
   Without scripts, the page lists all the sections in document order.

Use the [catalog assets](https://github.com/Real-Fruit-Snacks/Real-Fruit-Snacks.github.io/tree/7bd1504b7eb0e44bb3260db49fe7c78ff82d52dd/assets)
for the matching icons, examples and local typefaces. The
[catalog guide](https://github.com/Real-Fruit-Snacks/Real-Fruit-Snacks.github.io/blob/7bd1504b7eb0e44bb3260db49fe7c78ff82d52dd/docs/CATALOG.md#refresh-shared-art)
documents the weight ranges. Keep the [font license](../assets/fonts/OFL.txt)
with the files. Use the [organization icons](https://github.com/Real-Fruit-Snacks/rfs-brand/tree/8d1da08c6de3d62457bf8ce07074a77afa383797/brand/web)
at the root. The header uses the [RFS portrait](https://real-fruit-snacks.github.io/rfs-brand/#identity).
The project selector uses each app’s own mark. Keep the written names intact
at phone widths and check that the arrow keys follow the visible rows.

## Rebuild the artwork

The landscape extends the Afterglow ridges around the lake without stretching
the sun. The README uses two self-contained SVGs and matching PNGs for reduced
motion. The social image is a
1280 × 640 PNG. Both use the site name and summary in
[manifest.webmanifest](../manifest.webmanifest).

Use Python 3.13 in a virtual environment from the repository root. The
[workflow](../.github/workflows/links.yml) uses the same brand revision.
Run the generator only with a trusted checkout. It imports the brand tools.

1. Run `git clone --filter=blob:none --no-checkout https://github.com/Real-Fruit-Snacks/rfs-brand.git brand-source`.
2. Select the required paths with `git -C brand-source sparse-checkout set --no-cone /tools/ /brand/org.toml /brand/tokens/rfs.tokens.json`.
3. Run `git -C brand-source checkout --detach 8d1da08c6de3d62457bf8ce07074a77afa383797`.
4. Install the rendering dependencies with `python -m pip install -r scripts/requirements.txt`.
5. Verify all seven images with `python scripts/artwork.py brand-source --check`.
   Omit `--check` to write the images. Review both themes and the
   [social preview](../assets/og.png) before publishing.

## Check the site

Use Node.js 24 for the browser tests. Run these commands from the root.

1. `npm install --no-save --package-lock=false --ignore-scripts playwright@1.64.1`
2. `npx playwright install --only-shell chromium`
3. `node --test scripts/site.test.mjs`

The tests serve files directly to an isolated browser. They check project
selection, the copy fallback, previews, focus and navigation without scripts.
Also try the arrow keys, Home, End and Escape. Check phone and desktop layouts,
light and dark themes, and the reduced motion preference.

## Publish

GitHub Pages serves this directory from `main`. Keep [CNAME](../CNAME)
set to `rfs.tools` and leave [.nojekyll](../.nojekyll) in place.
After deployment, check the homepage, a project link and a missing URL.
When the artwork changes, use `assets/og.png` for the GitHub social preview.
