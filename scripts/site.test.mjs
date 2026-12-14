// Run from the repository root. No server, public site or live clipboard required.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const origin = "https://rfs.tools";
const pageRoot = "https://real-fruit-snacks.github.io/";
let browser;

before(async () => {
  assert.equal((await readFile("CNAME", "utf8")).trim(), new URL(origin).hostname);
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function localPage(t, width, height, javaScriptEnabled = true) {
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme: "light",
    reducedMotion: "reduce",
    javaScriptEnabled,
  });
  page.setDefaultTimeout(6000);
  const failures = [];
  t.after(async () => {
    await page.close();
    assert.deepEqual(failures, []);
  });
  page.on("pageerror", (e) => failures.push(e.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = resolve("." + (url.pathname === "/" ? "/index.html" : url.pathname));
    if (url.origin !== origin || !path.startsWith(process.cwd() + sep)) {
      failures.push(url.href);
      return route.abort();
    }
    try {
      await route.fulfill({ path });
    } catch {
      failures.push(url.pathname);
      await route.abort();
    }
  });
  return page;
}

for (const [width, height] of [
  [390, 844],
  [1440, 900],
]) {
  test(`Explore projects at ${width} px in both themes`, async (t) => {
    const page = await localPage(t, width, height);
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      }),
    );
    await page.goto(origin + "/#projects");
    await page.evaluate(() => document.fonts.ready);
    const tabs = page.getByRole("tab");
    const panel = page.getByRole("tabpanel");
    const dialog = page.getByRole("dialog");
    assert.ok((await tabs.count()) > 1);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.locator("#theme").click();
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
      for (const tab of await tabs.all()) {
        await tab.click();
        const slug = new URL(page.url()).hash.slice(1);
        assert.match(slug, /^[a-z0-9-]+$/);
        assert.equal(await tab.getAttribute("aria-selected"), "true");
        assert.equal(await panel.getAttribute("id"), await tab.getAttribute("aria-controls"));
        assert.equal(await panel.locator("h3").textContent(), await tab.getAttribute("aria-label"));
        assert.equal(
          await panel.locator(".actions a").first().getAttribute("href"),
          pageRoot + slug + "/",
        );
        await panel.locator(".copy").click();
        assert.equal(
          await page.evaluate(() => window.copied),
          `git clone https://github.com/Real-Fruit-Snacks/${slug}.git`,
        );
        assert.ok(await page.locator("#page").evaluate((e) => e.scrollWidth <= e.clientWidth));
        const preview = panel.locator(".preview");
        await preview.click();
        await dialog.locator("img").evaluate((img) => img.decode());
        assert.equal(
          await dialog.locator("img").getAttribute("src"),
          `/assets/examples/${slug}-${theme}.webp`,
        );
        const scale = dialog.locator("#scale");
        if (await scale.isVisible()) {
          await scale.click();
          assert.ok(await dialog.locator("img").evaluate((img) => img.clientWidth === img.naturalWidth));
          await scale.click();
        }
        await page.keyboard.press("Escape");
        assert.ok(await preview.evaluate((e) => document.activeElement === e));
      }
    }
    await tabs.last().focus();
    await page.keyboard.press("ArrowRight");
    assert.ok(await tabs.first().evaluate((e) => document.activeElement === e));
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
    assert.equal(await tabs.first().getAttribute("aria-selected"), "true");
  });
}

test("A direct link and a blocked clipboard", async (t) => {
  const page = await localPage(t, 320, 640);
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto(origin + "/#open-file");
  const panel = page.getByRole("tabpanel");
  assert.equal(await panel.locator("h3").textContent(), "Open File");
  await panel.locator(".copy").click();
  const field = panel.locator("input");
  assert.equal(await field.inputValue(), "git clone https://github.com/Real-Fruit-Snacks/open-file.git");
  assert.ok(
    await field.evaluate((e) => document.activeElement === e && e.selectionEnd === e.value.length),
  );
});

test("Page keys and a missing screenshot recover without a reload", async (t) => {
  const page = await localPage(t, 390, 844);
  await page.route("**/screen-mark-dark.webp", (route) => route.abort(), { times: 1 });
  await page.goto(origin + "/");
  const region = page.locator("#page");
  await page.keyboard.press("PageDown");
  await page.waitForFunction(() => document.getElementById("page").scrollTop > 0);
  await page.keyboard.press("Home");
  assert.equal(await region.evaluate((e) => e.scrollTop), 0);
  await page.locator(".mast nav a").first().click();
  const retry = page.getByRole("button", { name: "Retry preview" });
  await retry.waitFor();
  await retry.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement.matches(".preview"));
  assert.ok(
    await page
      .getByRole("tabpanel")
      .locator("img.only-dark")
      .evaluate((e) => e.naturalWidth > 0),
  );
});

test("Projects, images and the recovery page work without scripts", async (t) => {
  const page = await localPage(t, 390, 844, false);
  await page.goto(origin + "/");
  assert.ok((await page.locator(".project:visible").count()) > 1);
  for (const link of await page.locator(".preview").all()) {
    assert.ok(await link.isVisible());
    assert.match(await link.getAttribute("href"), /-dark\.webp$/);
  }
  await page.goto(origin + "/404.html");
  await page.locator(".hero a").first().click();
  assert.equal(page.url(), origin + "/");
});
