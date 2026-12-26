// Run from the repository root. No server, public site or live clipboard required.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { after, before, test } from "node:test";
import * as playwright from "playwright";

const origin = "https://rfs.tools";
const pageRoot = "https://real-fruit-snacks.github.io/";
// Set BROWSER to firefox or webkit to run the same checks in another engine.
const engine = process.env.BROWSER || "chromium";
let browser;

async function previewRevision(slug) {
  const hash = createHash("sha256");
  for (const theme of ["dark", "light"]) {
    hash.update(await readFile("assets/examples/" + slug + "-" + theme + ".webp"));
  }
  return "?v=" + hash.digest("hex").slice(0, 12);
}

before(async () => {
  assert.equal((await readFile("CNAME", "utf8")).trim(), new URL(origin).hostname);
  browser = await playwright[engine].launch();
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
  page.on("console", (message) => {
    if (/Content.Security.Policy/.test(message.text())) failures.push(message.text());
  });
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
    const tabs = page.locator("#tabs button");
    const chooser = page.getByRole("combobox", { name: "Choose a project" });
    const compact = width === 390;
    assert.equal(await chooser.isVisible(), compact);
    assert.equal(await tabs.first().isVisible(), !compact);
    const panel = page.getByRole("tabpanel");
    const dialog = page.getByRole("dialog");
    assert.ok((await tabs.count()) > 1);
    for (const id of ["screen-mark", "privacynotes-backup-opener", "pwn-term"]) {
      assert.equal(await page.locator("#select-" + id).count(), 1);
    }
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.locator("#theme").click();
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
      assert.equal(await page.locator('meta[name="color-scheme"]').getAttribute("content"), theme);
      for (const [index, tab] of (await tabs.all()).entries()) {
        if (compact) await chooser.selectOption({ index });
        else await tab.click();
        const slug = new URL(page.url()).hash.slice(1);
        assert.match(slug, /^[a-z0-9-]+$/);
        assert.equal(await tab.getAttribute("aria-selected"), "true");
        assert.equal(await page.locator("#project-choice").inputValue(), slug);
        assert.equal(await page.locator("#current-project").textContent(), await tab.getAttribute("aria-label"));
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
        const image = preview.locator("img.only-" + theme);
        await image.evaluate((img) => img.decode());
        const size = await image.evaluate((img) => ({
          actual: [img.naturalWidth, img.naturalHeight],
          declared: [Number(img.getAttribute("width")), Number(img.getAttribute("height"))],
        }));
        assert.deepEqual(size.actual, size.declared, slug + " " + theme);
        await preview.click();
        await dialog.locator("img").evaluate((img) => img.decode());
        assert.equal(
          await dialog.locator("img").getAttribute("src"),
          `/assets/examples/${slug}-${theme}.webp` + (await previewRevision(slug)),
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
    if (compact) {
      await chooser.focus();
      await page.keyboard.press("Home");
      assert.equal(await chooser.inputValue(), "screen-mark");
    } else {
      await tabs.last().focus();
      await page.keyboard.press("ArrowRight");
      assert.ok(await tabs.first().evaluate((e) => document.activeElement === e));
    }
    await page.reload();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
    assert.equal(await tabs.first().getAttribute("aria-selected"), "true");
  });
}

test("Search by name, task, platform or language", async (t) => {
  const page = await localPage(t, 1280, 800);
  await page.goto(origin + "/#projects");
  const search = page.getByRole("searchbox");
  const found = () => page.locator("#tabs button:enabled").evaluateAll((all) => all.map((el) => el.id.slice(7)));
  const selected = () => page.locator("#project-choice").inputValue();
  const all = await found();
  const grid = await page.locator("#tabs").boundingBox();
  for (const [text, expected] of [
    ["Open File", ["open-file"]],
    ["screenshots", ["screen-mark"]],
    ["PWN term", ["pwn-term"]],
    ["android", ["stage-floor"]],
    ["linux rust", ["screen-mark", "amazon-order-sync", "pwn-term"]],
  ]) {
    await search.fill(text);
    assert.deepEqual(await found(), expected, text);
    assert.ok(expected.includes(await selected()), text);
    assert.equal(new URL(page.url()).hash, "#" + (await selected()));
    assert.deepEqual(await page.locator("#tabs").boundingBox(), grid);
  }
  assert.equal(await page.locator("#announce").textContent(), "3 projects found");

  // Enter goes to the grid. The arrow keys and buttons stay within the matches.
  await search.press("Enter");
  assert.ok(await page.locator("#select-screen-mark").evaluate((e) => document.activeElement === e));
  for (const [key, slug] of [
    ["ArrowRight", "amazon-order-sync"],
    ["ArrowDown", "pwn-term"],
    ["ArrowUp", "amazon-order-sync"],
    ["End", "pwn-term"],
    ["Home", "screen-mark"],
    ["ArrowLeft", "pwn-term"],
  ]) {
    await page.keyboard.press(key);
    assert.equal(await selected(), slug, key);
  }
  await page.locator("#next").click();
  assert.equal(await selected(), "screen-mark");
  assert.equal(await page.locator("#announce").textContent(), "Screen Mark, 1 of 3");

  await search.fill("no such tool");
  assert.deepEqual(await found(), []);
  assert.equal(await page.locator("#count .rfs-label-slot > :first-child").textContent(), "No match");
  assert.ok(await page.locator("#next").isDisabled());
  // The project from before the search stays in sight, faded and out of reach.
  const showcase = page.locator(".showcase");
  assert.ok(await showcase.evaluate((el) => el.inert && getComputedStyle(el).opacity < 0.5));
  await search.press("Escape");
  assert.ok(await showcase.evaluate((el) => !el.inert && getComputedStyle(el).opacity === "1"));
  assert.equal(await search.inputValue(), "");
  assert.deepEqual(await found(), all);

  // A link to a project that the search has hidden clears the search.
  await search.fill("chess");
  await page.evaluate(() => (location.hash = "#carify"));
  await page.waitForFunction(() => document.querySelector("#project-choice").value === "carify");
  assert.equal(await search.inputValue(), "");
  assert.deepEqual(await found(), all);
});

test("Search on a phone narrows the menu and leads to it", async (t) => {
  const page = await localPage(t, 390, 844);
  await page.goto(origin + "/#projects");
  const search = page.getByRole("searchbox");
  const menu = page.locator("#project-choice");
  const open = () => menu.evaluate((el) => Array.from(el.options).filter((o) => !o.disabled).map((o) => o.value));
  const picker = () => page.locator(".project-picker").evaluate((el) => Number(getComputedStyle(el).opacity));
  await search.fill("linux rust");
  assert.deepEqual(await open(), ["screen-mark", "amazon-order-sync", "pwn-term"]);
  assert.equal(await picker(), 1);
  await search.press("Enter");
  assert.ok(await menu.evaluate((el) => document.activeElement === el));
  await search.fill("no such tool");
  assert.ok(await menu.isDisabled());
  assert.ok((await picker()) < 0.5);
  // The real menu lies over the drawn one and stays unseen, or the name would be there twice.
  assert.equal(await menu.evaluate((el) => getComputedStyle(el).opacity), "0");
  await search.press("Enter");
  assert.ok(await search.evaluate((el) => document.activeElement === el));
});

test("Links to the former catalog still open the right part", async (t) => {
  const page = await localPage(t, 1280, 800);
  const top = (id) => page.locator(id).evaluate((el) => {
    const region = document.querySelector("#page").getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { offset: Math.abs(box.top - region.top), inView: box.top >= region.top && box.bottom <= region.bottom };
  });
  for (const [hash, slug] of [
    ["#tool=certapi", "certapi"],
    ["#cue=lx-389&tool=carify", "carify"],
    ["#catalog", "screen-mark"],
  ]) {
    await page.goto(origin + "/404.html");
    await page.goto(origin + "/" + hash);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("#project-choice").inputValue(), slug);
    assert.ok((await top("#projects")).offset < 2, hash);
  }
  for (const id of ["#resources", "#repositories", "#standards"]) {
    await page.goto(origin + "/404.html");
    await page.goto(origin + "/" + id);
    await page.evaluate(() => document.fonts.ready);
    assert.ok((await top(id)).inView, id);
  }
});

test("Responsive project controls preserve keyboard focus", async (t) => {
  const page = await localPage(t, 1280, 800);
  await page.goto(origin + "/#port-sync");
  const tab = page.locator("#select-port-sync");
  const picker = page.locator("#project-choice");
  await tab.focus();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForSelector("#project-choice:focus");
  assert.equal(await picker.inputValue(), "port-sync");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForSelector("#select-port-sync:focus");
  await page.locator("#next").focus();
  await page.setViewportSize({ width: 390, height: 800 });
  await picker.waitFor({ state: "visible" });
  assert.ok(await page.locator("#next").evaluate((el) => document.activeElement === el));
});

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
  await page.route(
    (url) => url.pathname === "/assets/examples/screen-mark-dark.webp",
    (route) => route.abort(),
    { times: 1 },
  );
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
  for (const project of await page.locator(".project").all()) {
    const slug = await project.getAttribute("id");
    assert.match(slug, /^[a-z0-9-]+$/);
    const link = project.locator(".preview");
    const expected = "/assets/examples/" + slug + "-dark.webp" + (await previewRevision(slug));
    assert.ok(await link.isVisible());
    assert.equal(await link.getAttribute("href"), expected);
    assert.equal(await link.locator("img.only-dark").getAttribute("src"), expected);
  }
  for (const control of ["#finder", "#stepper", "#tabs"]) assert.ok(await page.locator(control).isHidden());
  await page.goto(origin + "/404.html");
  await page.locator(".hero a").first().click();
  assert.equal(page.url(), origin + "/");
});

test("Both pages refuse scripts and images from elsewhere", async (t) => {
  const page = await localPage(t, 390, 844);
  for (const path of ["/", "/404.html"]) {
    await page.goto(origin + path);
    page.removeAllListeners("console");
    const blocked = await page.evaluate(async () => {
      const refused = [];
      document.addEventListener("securitypolicyviolation", (event) => refused.push(event.effectiveDirective));
      const inline = document.createElement("script");
      inline.textContent = "window.injected = true";
      const image = new Image();
      image.src = "https://example.com/pixel.png";
      document.body.append(inline, image);
      await new Promise((resolve) => image.addEventListener("error", resolve));
      return { refused: refused.sort(), injected: "injected" in window };
    });
    assert.deepEqual(blocked, { refused: ["img-src", "script-src-elem"], injected: false }, path);
  }
});

test("Quick changes settle on the last choice, including in the recovery page", async (t) => {
  const page = await localPage(t, 820, 650);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin + "/");
  await page.evaluate(() => {
    const toggle = document.querySelector("#theme");
    for (let i = 0; i < 7; i++) toggle.click();
  });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await page.goto(origin + "/404.html");
  assert.equal(await page.locator('meta[name="theme-color"]').getAttribute("content"), "#F5F7F9");
  assert.equal(await page.locator('meta[name="color-scheme"]').getAttribute("content"), "light");
  await page.locator("#theme").click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
});

test("Phone crops keep the sun centered and the entire flock in view", async (t) => {
  const page = await localPage(t, 320, 568);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin + "/assets/hero/birds.svg");
  const drawing = await page.locator(".birds").evaluate((group) => {
    const box = group.getBBox();
    const frame = group.ownerSVGElement.viewBox.baseVal;
    const shapes = new Set(Array.from(group.querySelectorAll("path"), (p) => p.getAttribute("d")));
    return { poses: shapes.size, right: (box.x + box.width - frame.x) / frame.width };
  });
  await page.goto(origin + "/");
  const glides = await page.locator(".birds:visible").evaluate((img) => {
    const [glide] = img.getAnimations();
    glide.pause();
    return [0, 0.5, 1].map((time) => {
      glide.currentTime = glide.effect.getTiming().duration * time;
      return new DOMMatrix(getComputedStyle(img).transform).e / img.clientWidth;
    });
  });
  const flock = { poses: drawing.poses, right: glides.map((dx) => drawing.right + dx) };
  assert.equal(flock.poses, 5);
  // The geese face left, so the rightmost wing starts closest to the edge.
  assert.ok(flock.right[0] > flock.right[1] && flock.right[1] > flock.right[2]);
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 768 });
    // A scroll bar can take some of the width.
    const room = await page.locator("#page").evaluate((el) => el.clientWidth);
    const frame = await page.locator(".scene:visible").boundingBox();
    const center = frame.x + frame.width / 2;
    assert.ok(Math.abs(center - room / 2) < 1);
    assert.ok(frame.x + flock.right[0] * frame.width <= room - 10);
  }
});

test("The sun waits for its scene and rises once in each theme", async (t) => {
  const page = await localPage(t, 1280, 800);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route("**/ridges-dark.webp*", async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto(origin + "/", { waitUntil: "commit" });
  const sun = page.locator(".sun:visible");
  await page.waitForFunction(() => document.querySelector(".sun.sun")?.complete);
  const rise = () => sun.evaluate((img) => img.getAnimations().map((a) => [a.playState, a.currentTime]));
  assert.deepEqual(await rise(), [["paused", 0]]);
  release();
  await page.waitForSelector(".scene.only-dark.loaded");
  assert.equal((await rise())[0][0], "running");
  const finish = () => page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });
  await finish();
  await page.waitForSelector(".scene.only-dark.risen");
  assert.equal(await sun.evaluate((img) => getComputedStyle(img).transform), "none");
  await page.locator("#theme").click();
  await page.waitForSelector(".scene.only-light.loaded");
  assert.equal((await rise()).length, 1);
  await finish();
  await page.waitForSelector(".scene.only-light.risen", { state: "attached" });
  await page.locator("#theme").click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  assert.deepEqual(await rise(), []);
});

test("Both pages load one version of their files, with theme.js last in the head", async () => {
  const versions = new Set();
  for (const file of ["index.html", "404.html"]) {
    const html = await readFile(file, "utf8");
    // With a policy in the page, Chrome requests nothing past the first blocking script until it has run.
    const [, rest] = html.split("</head>")[0].split('<script src="/theme.js');
    assert.ok(rest, file);
    assert.doesNotMatch(rest, /<link|<script/, file);
    for (const [, version] of html.matchAll(/\?v=(\d+\.[\d.]+)"/g)) versions.add(version);
  }
  assert.equal(versions.size, 1, Array.from(versions).join(", "));
});

test("The light sun rises even when the styles arrive after the page", async (t) => {
  const page = await localPage(t, 390, 844);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => localStorage.setItem("rfs-theme", "light"));
  for (const path of ["/index.html", "/404.html"]) {
    // Run only theme.js, ahead of the styles, so no engine waits for them before it starts.
    const html = (await readFile("." + path, "utf8"))
      .replace(/^ *<script[^>]* src=.*\n/gm, "")
      .replace('<link rel="stylesheet"', '<script src="/theme.js"></script>$&');
    await page.route(origin + path, (route) => route.fulfill({ contentType: "text/html", body: html }));
    let release;
    const held = new Promise((resolve) => (release = resolve));
    await page.route("**/styles.css*", async (route) => {
      await held;
      await route.fallback();
    }, { times: 1 });
    await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    release();
    await page.waitForSelector(".scene.only-light.loaded");
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.finish();
    });
    await page.waitForSelector(".scene.only-light.risen");
    const sun = page.locator(".sun:visible");
    assert.equal(await sun.evaluate((img) => getComputedStyle(img).transform), "none", path);
  }
});

test("The sunrise needs no script and stays still in reduced motion", async (t) => {
  const page = await localPage(t, 1280, 800, false);
  const moving = () => page.evaluate(() => document.getAnimations().map((a) => a.playState));
  for (const path of ["/", "/404.html"]) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(origin + path);
    assert.deepEqual(await moving(), []);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.deepEqual(await moving(), ["running", "running", "running", "running"]);
  }
});

test("Project controls, images and copy feedback keep their geometry", async (t) => {
  const page = await localPage(t, 1366, 850);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText() {
          if (window.blocked) throw new Error("Unavailable");
        },
      },
    });
  });
  await page.goto(origin + "/#projects");
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const [width, em] of [[1366, 16], [390, 16], [320, 32]]) {
    await page.setViewportSize({ width, height: 850 });
    const shifts = await page.evaluate(async (size) => {
      document.documentElement.style.fontSize = size + "px";
      const section = document.querySelector("#projects");
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      await frame();
      const measure = () => {
        const panel = section.querySelector(".project:not([hidden])");
        const top = section.getBoundingClientRect().top;
        const rect = (el) => {
          const b = el.getBoundingClientRect();
          return [b.x, b.y - top, b.width, b.height, getComputedStyle(el).borderRadius];
        };
        return [
          ...section.querySelectorAll("#prev, #next, #tabs, .project-picker, .showcase"),
          ...panel.querySelectorAll(".details, .actions a, .copy, .preview"),
        ].filter((el) => el.getClientRects().length).map(rect);
      };
      const initial = JSON.stringify(measure());
      const changes = [];
      function check(step) {
        if (JSON.stringify(measure()) !== initial) changes.push(step);
      }
      const chooser = section.querySelector("#project-choice");
      for (const [index, tab] of section.querySelectorAll('[role="tab"]').entries()) {
        section.querySelector("#next").click();
        check("Next");
        if (chooser.clientWidth) {
          chooser.selectedIndex = index;
          chooser.dispatchEvent(new Event("change"));
        } else {
          tab.click();
        }
        await frame();
        check(tab.id);
      }
      for (const blocked of [false, true]) {
        window.blocked = blocked;
        section.querySelector(".project:not([hidden]) .copy").click();
        await frame();
        check(blocked ? "Manual copy" : "Copied");
      }
      section.querySelector("#prev").click();
      check("Previous");
      return changes;
    }, em);
    assert.deepEqual(shifts, [], `Shift at ${width}px with ${em}px text`);
  }
});

test("Phone project selection keeps the name and description in view", async (t) => {
  const page = await localPage(t, 667, 375);
  for (const [width, height, em] of [[667, 375, 16], [390, 844, 24], [320, 568, 32]]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/#tool=pwn-term");
    await page.evaluate(async (size) => {
      document.documentElement.style.fontSize = size + "px";
      await document.fonts.ready;
      document.querySelector("#projects").scrollIntoView();
    }, em);
    for (const name of ["pwn-term", "PrivacyNotes Backup Opener", "PowerShell Toolbox"]) {
      const selected = page.locator("#current-project");
      assert.equal(await selected.textContent(), name);
      const box = await selected.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= height);
      const panel = page.getByRole("tabpanel");
      const description = await panel.locator(".description").boundingBox();
      assert.ok(description.y < height - em);
      if (width === 390) assert.ok((await panel.locator(".preview").boundingBox()).y < height - 100);
      await page.locator("#prev").click();
    }
  }
});

test("A late fragment jump respects manual scrolling", async (t) => {
  const page = await localPage(t, 375, 667);
  await page.addInitScript(() => {
    window.addEventListener("pageshow", () => {
      const region = document.querySelector("#page");
      if (location.search === "?manual") region.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
      region.scrollTop = region.scrollHeight;
    });
  });
  for (const search of ["", "?manual"]) {
    await page.goto(origin + "/" + search + "#privacynotes-backup-opener");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    const offset = await page.evaluate(() => {
      const region = document.querySelector("#page");
      return document.querySelector("#projects").getBoundingClientRect().top - region.getBoundingClientRect().top;
    });
    if (search) assert.ok(offset < -20);
    else assert.ok(Math.abs(offset) < 2);
  }
});
