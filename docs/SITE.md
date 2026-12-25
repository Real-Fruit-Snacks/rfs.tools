# Maintaining rfs.tools

The [homepage](https://rfs.tools/) introduces a selection of projects.
The [catalog](https://real-fruit-snacks.github.io/#catalog) has search, platform
filters and the full list of repositories. Each tool’s own page has its
current downloads and setup instructions.

## Preview

Run `python -m http.server 8000 --bind 127.0.0.1` at the repository root.
Open [the homepage](http://127.0.0.1:8000/) and [the recovery page](http://127.0.0.1:8000/404.html).
Both pages have a content policy that allows only files from this site. To add
a component that draws its icon from a `data:` image, such as the shared
accordion or checkbox, extend `img-src` in both pages.
Keep theme.js last in the head of both pages. With a policy in the page, Chrome
waits for the first blocking script before it requests anything that follows.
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
   Use matching pixel sizes for the two themes. Copy the preview query
   string from the catalog to both images and the dark fallback link.
   The test checks the first 12 hex digits of SHA-256 over the dark WebP
   followed by the light WebP. Replacing either file updates both URLs.
4. Run `node scripts/catalog.mjs` with the path to a checkout of the catalog
   repository. It lists any name, platform, link, image text, icon or screenshot
   that differs. The descriptions here are longer, so it leaves them out.
5. Open the project link, check its screenshot at full size and try its
   source link. The copy button derives the clone command from that link.
   Without scripts, the page lists all the sections in document order.

Use the [catalog assets](https://github.com/Real-Fruit-Snacks/Real-Fruit-Snacks.github.io/tree/64eb065bdb8c54b6d8671ed72b8ab9fcfb6ded82/assets)
for the project icons and local typefaces. Use the [catalog previews](https://github.com/Real-Fruit-Snacks/Real-Fruit-Snacks.github.io/tree/64eb065bdb8c54b6d8671ed72b8ab9fcfb6ded82/assets/examples)
for both themes. Check each landscape when an app changes. Confirm that the
new preview and its description show the same part of the app. To update
Screen Mark, open the [demo](https://real-fruit-snacks.github.io/screen-mark/#tools)
with the [Afterglow scene](https://real-fruit-snacks.github.io/rfs-brand/#library).
Draw a yellow box around all five geese and point to it with an arrow.
Capture the full toolbar, scene and color controls in both themes.

The [catalog guide](https://github.com/Real-Fruit-Snacks/Real-Fruit-Snacks.github.io/blob/64eb065bdb8c54b6d8671ed72b8ab9fcfb6ded82/docs/CATALOG.md#refresh-shared-art)
documents the weight ranges. Keep the [font license](../assets/fonts/OFL.txt)
with the files. Use the [organization icons](https://github.com/Real-Fruit-Snacks/rfs-brand/tree/a33b4b7862eb52ff3a6c88f0c0e42a31d8debe6b/brand/web)
at the root. The header uses the [RFS portrait](https://real-fruit-snacks.github.io/rfs-brand/#identity).
The desktop grid uses each app’s own mark. On small screens or with larger
text, choose a name from the project menu or use Previous and Next.
Check arrow keys in the grid and the menu, including after resizing.
Update the local components and motion helper together from the same
[brand kit](https://github.com/Real-Fruit-Snacks/rfs-brand/tree/a33b4b7862eb52ff3a6c88f0c0e42a31d8debe6b/docs/assets).
Both HTML pages request their files with one asset version. Raise it in both when
a style sheet, a script, the kit or the artwork changes. Browsers may keep a file
for ten minutes, so an old number can mix old and new files. Use the kit’s number
for a new kit and count on from it for a change here, as in `3.3.2.1`.

## Rebuild the artwork

The landscape extends the Afterglow ridges around the lake without stretching
the sun. The page stacks it from the layers in [assets/hero](../assets/hero/).
The ridges hold thousands of shapes, so they are a WebP. The sky, sun, lake,
glints and birds stay as SVGs. The [stylesheet](../styles.css) moves only the sun,
the glints and the birds, and leaves them in place once the sun is up. The
generator also resizes the portrait in the header. The README uses two self-contained SVGs and matching PNGs for reduced
motion. The social image is a
1280 × 640 PNG. Both use the site name and summary in
[manifest.webmanifest](../manifest.webmanifest).

Use Python 3.13 in a virtual environment from the repository root. The
[workflow](../.github/workflows/site.yml) uses the same brand revision.
Run the generator only with a trusted checkout. It imports the brand tools.

1. Run `git clone --filter=blob:none --no-checkout https://github.com/Real-Fruit-Snacks/rfs-brand.git brand-source`.
2. Select the required paths with `git -C brand-source sparse-checkout set --no-cone /tools/ /brand/org.toml /brand/tokens/rfs.tokens.json`.
3. Run `git -C brand-source checkout --detach a33b4b7862eb52ff3a6c88f0c0e42a31d8debe6b`.
4. Install the rendering dependencies with `python -m pip install -r scripts/requirements.txt`.
5. Verify all 19 images with `python scripts/artwork.py brand-source --check`.
   Omit `--check` to write the images. Review both themes and the
   [social preview](../assets/og.png) before publishing.

## Check the site

Use Node.js 24 for the browser tests. Run these commands from the root.

1. `npm install --no-save --package-lock=false --ignore-scripts playwright@1.65.2`
2. `npx playwright install --only-shell chromium firefox webkit`
3. `node --test scripts/site.test.mjs scripts/catalog.test.mjs`

This runs the browser tests in Chromium. Set `BROWSER` to `firefox` or `webkit`
to repeat them in Firefox or in Safari’s engine. The workflow runs all three.

The tests serve files directly to an isolated browser. They check project
selection, the copy fallback, previews, keyboard focus across responsive layouts
and navigation without scripts.
They also measure the flock’s outer wing and check the position and size of
the controls when you switch projects or the clipboard is unavailable.
Also try the arrow keys, Home, End and Escape. Check phone and desktop layouts,
light and dark themes, and the reduced motion preference.

## Publish

GitHub Pages serves this directory from `main`. Keep [CNAME](../CNAME)
set to `rfs.tools` and leave [.nojekyll](../.nojekyll) in place.
After deployment, check the homepage, a project link and a missing URL.
When the artwork changes, use `assets/og.png` for the GitHub social preview.
