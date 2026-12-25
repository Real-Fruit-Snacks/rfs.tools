import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmdirSync, symlinkSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compare, projects } from "./catalog.mjs";

const page = projects(readFileSync(new URL("../index.html", import.meta.url), "utf8"));
const catalog = () =>
  page.map(({ repo, title, platform, site, previews }) => ({
    repo,
    title,
    platform,
    site,
    preview: previews[0],
  }));

test("every project on the page can be compared", () => {
  assert.ok(page.length > 1);
  for (const project of page) {
    for (const [field, value] of Object.entries(project)) assert.ok(value.length, project.repo + " " + field);
    assert.equal(project.previews.length, 2);
    assert.equal(project.previews[0], project.previews[1]);
  }
  assert.deepEqual(compare(page, catalog(), () => true), []);
});

test("a change in the catalog is reported with its project and field", () => {
  for (const field of ["title", "platform", "site", "preview"]) {
    const tools = catalog();
    tools[1][field] += " changed";
    const problems = compare(page, tools, () => true).join("\n");
    assert.ok(problems.includes(tools[1].repo + " " + (field === "preview" ? "dark image text" : field)));
  }
  const added = [...catalog(), { ...catalog()[0], repo: "new-app" }];
  assert.match(compare(page, added, () => true).join("\n"), /Project order[^]*new-app/);
  assert.match(compare(page, catalog().slice(1), () => true).join("\n"), /Project order/);
  assert.match(compare(page, catalog(), (file) => !file.endsWith("-light.webp"))[0], /light\.webp differs/);
});

test("the check also runs from a linked folder", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "catalog-"));
  const link = join(folder, "scripts");
  symlinkSync(fileURLToPath(new URL(".", import.meta.url)), link, "junction");
  t.after(() => {
    unlinkSync(link);
    rmdirSync(folder);
  });
  const { status, stderr } = spawnSync(process.execPath, [join(link, "catalog.mjs")], { encoding: "utf8" });
  assert.match(stderr, /Usage/);
  assert.equal(status, 2);
});
