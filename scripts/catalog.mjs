// Write the projects, structured data and sitemap from tools.json. Needs only Node.js 24.2 or newer.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const read = (file, encoding) => readFileSync(new URL("../" + file, import.meta.url), encoding);
const home = "https://rfs.tools/";
const pages = "https://real-fruit-snacks.github.io/";
const owner = "https://github.com/Real-Fruit-Snacks/";
const fields = ["repo", "title", "platform", "language", "description", "action", "preview", "keywords"];

const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const icon = (name) =>
  `<svg class="rfs-icon" width="20" height="20" aria-hidden="true"><use href="/assets/rfs-icons.svg#rfs-i-${name}"></use></svg>`;

export function validate({ tools, resources }) {
  for (const tool of tools) {
    const wrong = fields.filter((key) => typeof tool[key] !== "string" || !tool[key].trim());
    const extra = Object.keys(tool).filter((key) => !fields.includes(key));
    if (wrong.length || extra.length) throw Error(`Check ${[...wrong, ...extra].join(", ")} for ${tool.repo}`);
  }
  const names = [...tools.map((tool) => tool.repo), ...resources];
  for (const name of names) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw Error("Invalid repository name · " + name);
  }
  if (new Set(names).size !== names.length) throw Error("A repository is listed twice");
}

// Read the size from the WebP header, so no image library is needed.
export function webpSize(image, file) {
  if (image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP") {
    const type = image.toString("ascii", 12, 16);
    if (type === "VP8X") return [1 + image.readUIntLE(24, 3), 1 + image.readUIntLE(27, 3)];
    if (type === "VP8 ") return [image.readUInt16LE(26) & 0x3fff, image.readUInt16LE(28) & 0x3fff];
    if (type === "VP8L") {
      const bits = image.readUInt32LE(21);
      return [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)];
    }
  }
  throw Error("Expected a WebP image · " + file);
}

// Both screenshots share one size and one revision, which changes when either file does.
function screenshots(repo) {
  const hash = createHash("sha256");
  const [dark, light] = ["dark", "light"].map((theme) => {
    const file = `assets/examples/${repo}-${theme}.webp`;
    const image = read(file);
    hash.update(image);
    return webpSize(image, file).join(" x ");
  });
  if (dark !== light) throw Error(`Match the two screenshot sizes · ${repo} · ${dark} and ${light}`);
  const [width, height] = dark.split(" x ");
  return { width, height, revision: "?v=" + hash.digest("hex").slice(0, 12) };
}

function section(tool) {
  const { width, height, revision } = screenshots(tool.repo);
  const [title, platform, description, action, preview, terms] = [
    tool.title,
    tool.platform,
    tool.description,
    tool.action,
    tool.preview,
    tool.language + " " + tool.keywords,
  ].map(escape);
  const id = tool.repo;
  const image = (theme) =>
    `<img class="only-${theme}" src="/assets/examples/${id}-${theme}.webp${revision}" width="${width}" height="${height}" alt="${preview}" loading="lazy">`;
  return `          <div role="region" id="${id}" class="project" aria-labelledby="${id}-name" data-terms="${terms}">
            <div class="details">
              <p class="platform">${platform}</p>
              <h3 id="${id}-name">${title}</h3>
              <p class="description">${description}</p>
              <div class="actions">
                <a href="${pages}${id}/" class="rfs-btn rfs-btn-beacon">${action} ${icon("arrow-up-right")}</a>
                <a href="${owner}${id}" class="source" aria-label="Source code for ${title}">Source code ${icon("code")}</a>
              </div>
            </div>
            <a class="preview" href="/assets/examples/${id}-dark.webp${revision}" aria-label="Enlarge ${title} preview">
              ${image("dark")}
              ${image("light")}
              <span aria-hidden="true">${icon("plus")} Enlarge</span>
            </a>
          </div>
`;
}

function replace(html, start, end, content) {
  const from = html.indexOf(start) + start.length;
  const to = html.indexOf(end, from);
  if (from < start.length || to < 0) throw Error("index.html needs " + start.trim() + " and " + end.trim());
  return html.slice(0, from) + content(html.slice(from, to)) + html.slice(to);
}

export function render(html, data) {
  validate(data);
  const list = {
    "@type": "ItemList",
    numberOfItems: data.tools.length,
    itemListElement: data.tools.map((tool, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: tool.title,
      url: pages + tool.repo + "/",
    })),
  };
  const withData = replace(html, '<script type="application/ld+json">\n', "\n  </script>", (json) =>
    JSON.stringify({ ...JSON.parse(json), mainEntity: list }, null, 2).replaceAll("<", "\\u003c"),
  );
  return replace(withData, "<!-- Written from tools.json by scripts/catalog.mjs -->\n", "        </div>\n        <template", () =>
    data.tools.map(section).join(""),
  );
}

// The project pages live on the other host. Its robots.txt names this sitemap, which allows them here.
export function sitemap({ tools, resources }) {
  const urls = [home, ...[...tools.map((tool) => tool.repo), ...resources].map((repo) => pages + repo + "/")];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}
</urlset>
`;
}

export function unusedImages({ tools }, files) {
  const used = new Set(tools.flatMap(({ repo }) => [repo + ".svg", repo + "-dark.webp", repo + "-light.webp"]));
  return files.filter((file) => !used.delete(file)).concat([...used].map((file) => file + " is missing"));
}

function main(args) {
  if (args.length > 1 || (args.length && args[0] !== "--check")) {
    console.error("[x] Usage · node scripts/catalog.mjs [--check]");
    return 2;
  }
  const data = JSON.parse(read("tools.json", "utf8"));
  const page = read("index.html", "utf8");
  const files = { "index.html": render(page, data), "sitemap.xml": sitemap(data) };
  const images = ["assets/tools/", "assets/examples/"].flatMap((folder) =>
    readdirSync(new URL("../" + folder, import.meta.url)),
  );
  const problems = unusedImages(data, images).map((file) => "Check the project images · " + file);
  for (const [file, content] of Object.entries(files)) {
    if (!args.length) writeFileSync(new URL("../" + file, import.meta.url), content);
    else if (read(file, "utf8") !== content) problems.push("Run node scripts/catalog.mjs to update " + file);
  }
  for (const problem of problems) console.error("[x] " + problem);
  if (!problems.length) console.log(`[ok] ${data.tools.length} projects in index.html and sitemap.xml`);
  return problems.length ? 1 : 0;
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error("[x] " + error.message);
    process.exitCode = 1;
  }
}
