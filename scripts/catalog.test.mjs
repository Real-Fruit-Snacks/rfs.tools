import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { render, sitemap, unusedImages, validate, webpSize } from "./catalog.mjs";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const page = read("index.html");
const list = JSON.parse(read("tools.json"));

test("the page and the sitemap match the list", () => {
  assert.equal(render(page, list), page);
  assert.equal(sitemap(list), read("sitemap.xml"));
  for (const { repo, title } of list.tools) {
    assert.ok(page.includes(`<h3 id="${repo}-name">${title}</h3>`));
    assert.ok(page.includes(`href="https://real-fruit-snacks.github.io/${repo}/"`));
    assert.ok(page.includes(`href="https://github.com/Real-Fruit-Snacks/${repo}"`));
  }
});

test("a change in the list reaches the page, the structured data and the sitemap", () => {
  for (const field of ["title", "platform", "language", "description", "action", "preview", "keywords"]) {
    const data = structuredClone(list);
    data.tools[1][field] += " changed";
    assert.notEqual(render(page, data), page, field);
  }
  const data = structuredClone(list);
  data.tools.pop();
  const html = render(page, data);
  assert.doesNotMatch(html, /id="pwn-term"/);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^]+?)<\/script>/)[1]);
  assert.equal(schema["@type"], "WebSite");
  assert.equal(schema.mainEntity.numberOfItems, data.tools.length);
  assert.deepEqual(schema.mainEntity.itemListElement.map((item) => item.name), data.tools.map((tool) => tool.title));
  assert.doesNotMatch(sitemap(data), /pwn-term/);
  assert.equal(render(html, list), page);
});

test("text stays text in the page and in the structured data", () => {
  const data = structuredClone(list);
  data.tools[0].title = 'A & B </script><b>"quoted"</b> $&';
  const html = render(page, data);
  assert.ok(html.includes("A &amp; B &lt;/script&gt;&lt;b&gt;&quot;quoted&quot;&lt;/b&gt; $&amp;</h3>"));
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^]+?)<\/script>/)[1]);
  assert.equal(schema.mainEntity.itemListElement[0].name, data.tools[0].title);
});

test("mistakes in the list stop the build", () => {
  for (const entry of [{ repo: "../a" }, { repo: "A b" }, { title: " " }, { preview: null }, { site: "https://example.org/" }]) {
    const data = structuredClone(list);
    Object.assign(data.tools[0], entry);
    assert.throws(() => validate(data), JSON.stringify(entry));
  }
  assert.throws(() => validate({ ...list, resources: [list.tools[0].repo] }), /listed twice/);
  assert.throws(() => webpSize(Buffer.alloc(40), "a.webp"), /Expected a WebP/);
  const files = list.tools.flatMap(({ repo }) => [repo + ".svg", repo + "-dark.webp", repo + "-light.webp"]);
  assert.deepEqual(unusedImages(list, files), []);
  assert.deepEqual(unusedImages(list, ["old.svg", ...files.slice(1)]), ["old.svg", files[0] + " is missing"]);
});

test("nothing sends visitors to the former catalog, which only leads back here", () => {
  for (const file of ["index.html", "404.html", "README.md", "docs/SITE.md", "sitemap.xml"]) {
    assert.doesNotMatch(read(file), /https:\/\/real-fruit-snacks\.github\.io\/?(?![\w/-])/i, file);
  }
});
