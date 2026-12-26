# rfs.tools

Find local-first tools from Real-Fruit-Snacks

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: light)" srcset="docs/assets/cover-light.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/cover-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/cover-light.svg#intro">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cover-dark.svg#intro">
  <img src="docs/assets/cover-dark.svg" width="100%" alt="rfs.tools beside an orange sunrise over an alpine lake.">
</picture>

[Visit rfs.tools](https://rfs.tools/) ·
[Browse the projects](https://rfs.tools/#projects) ·
[See all repositories](https://github.com/Real-Fruit-Snacks?tab=repositories)

## Quick start

Open [Projects](https://rfs.tools/#projects) and choose a tool to see it in use.
Start with [Screen Mark](https://rfs.tools/#screen-mark) for screenshots or
[Open File](https://rfs.tools/#open-file) for a game of chess.

- Search by name, task, platform or language, such as `screenshot` or `linux`.
- Choose a project from the grid or the menu on a smaller screen.
- Check the supported platforms before opening a project.
- Enlarge a screenshot and switch to full size to read the details.
- Open the source or copy a Git command to clone the repository.
- Share the address of the selected project.

## Preview locally

From the repository root, run `python -m http.server 8000 --bind 127.0.0.1`.
Open [the local site](http://127.0.0.1:8000/) in a browser.
The site serves its own fonts, artwork, icons and scripts.
There is no build step to preview it.

The projects come from [tools.json](tools.json). After a change, run
`node scripts/catalog.mjs` to update the page and the sitemap.

## Documentation

The [site guide](docs/SITE.md) explains how to update a project, rebuild
the artwork and check the page before publishing.
See the [brand manual](https://real-fruit-snacks.github.io/rfs-brand/) for design guidance.
[Report a broken link](https://github.com/Real-Fruit-Snacks/rfs.tools/issues) in this repository.

## License

[MIT](LICENSE), artwork included. The fonts use the [SIL Open Font License](assets/fonts/OFL.txt).
The two Open File screenshots show chess pieces by Colin M.L. Burnett and use
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) instead.
The RFS name and logo are not covered. Check each project’s repository for the license that applies to its code.
