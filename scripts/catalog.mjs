// Compare the projects on this page with the tool catalog. Needs only Node and a catalog checkout.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const owner = "https://github.com/Real-Fruit-Snacks/";
const decode = (s) =>
  s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

export function projects(html) {
  return html
    .split(/(?=<div role="region" id=")/)
    .slice(1)
    .map((section) => {
      const find = (pattern) => decode(section.match(pattern)?.[1] ?? "");
      const alts = [...section.matchAll(/<img class="only-(?:dark|light)"[^>]* alt="([^"]*)"/g)];
      return {
        repo: find(/^<div role="region" id="([^"]+)"/),
        title: find(/<h3[^>]*>([^<]+)</),
        platform: find(/<p class="platform">([^<]+)</),
        site: find(/<div class="actions">\s*<a href="([^"]+)"/),
        source: find(/<a href="([^"]+)" class="source"/),
        previews: alts.map((m) => decode(m[1])),
      };
    });
}

export function compare(page, tools, sameFile) {
  const problems = [];
  const here = page.map((p) => p.repo).join(", ");
  const there = tools.map((t) => t.repo).join(", ");
  if (here !== there) problems.push(`Project order\n    page     ${here}\n    catalog  ${there}`);
  for (const tool of tools) {
    const project = page.find((p) => p.repo === tool.repo);
    if (!project) continue;
    for (const [field, actual, expected] of [
      ["title", project.title, tool.title],
      ["platform", project.platform, tool.platform],
      ["site", project.site, tool.site],
      ["source", project.source, owner + tool.repo],
      ["dark image text", project.previews[0], tool.preview],
      ["light image text", project.previews[1], tool.preview],
    ]) {
      if (actual !== expected) {
        problems.push(`${tool.repo} ${field}\n    page     ${actual}\n    catalog  ${expected}`);
      }
    }
    for (const file of [
      `assets/tools/${tool.repo}.svg`,
      `assets/examples/${tool.repo}-dark.webp`,
      `assets/examples/${tool.repo}-light.webp`,
    ]) {
      if (!sameFile(file)) problems.push(`${file} differs from the catalog`);
    }
  }
  return problems;
}

// Node resolves links in the module address, so resolve them in the command as well.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [catalog, extra] = process.argv.slice(2);
  if (!catalog || extra || catalog.startsWith("-")) {
    console.error("[x] Usage · node scripts/catalog.mjs <catalog checkout>");
    process.exitCode = 2;
  } else {
    try {
      const { tools } = JSON.parse(readFileSync(resolve(catalog, "tools.json"), "utf8"));
      const page = projects(readFileSync(resolve(root, "index.html"), "utf8"));
      const problems = compare(page, tools, (file) => {
        const [ours, theirs] = [root, catalog].map((folder) => resolve(folder, file));
        return existsSync(ours) && existsSync(theirs) && readFileSync(ours).equals(readFileSync(theirs));
      });
      for (const problem of problems) console.error("[x] " + problem);
      if (problems.length) process.exitCode = 1;
      else console.log(`[ok] ${page.length} projects match the catalog`);
    } catch (error) {
      console.error("[x] Could not compare the projects. " + error.message);
      process.exitCode = 1;
    }
  }
}
