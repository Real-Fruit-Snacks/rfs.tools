// All the links and projects are usable without JavaScript.
(() => {
  "use strict";

  const section = document.querySelector("#projects");
  const entries = Array.from(section.querySelectorAll(".project"));
  const slugs = entries.map((entry) => entry.id);
  const tabs = section.querySelector("#tabs");
  const stepper = section.querySelector("#stepper");
  const chooser = section.querySelector("#project-choice");
  const prev = section.querySelector("#prev");
  const next = section.querySelector("#next");
  const currentIcon = section.querySelector("#current-icon");
  const announce = section.querySelector("#announce");
  const search = section.querySelector("#search");
  const showcase = section.querySelector(".showcase");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const title = (entry) => entry.querySelector("h3").textContent;
  const number = (n) => String(n).padStart(2, "0");
  const { reserveLabel } = window.RFS;
  const count = reserveLabel(section.querySelector("#count"), "00 / 00", "No match");
  const words = (text) => text.toLowerCase().replace(/[’'_-]/g, " ").trim();
  const terms = entries.map((entry) => {
    const seen = Array.from(entry.querySelectorAll("h3, .platform, .description"), (el) => el.textContent);
    return words([...seen, entry.id, entry.dataset.terms].join(" "));
  });
  const names = entries.map(title);
  const currentProject = reserveLabel(section.querySelector("#current-project"), ...names);
  const copied = "[ok] Command copied";
  const manual = "[i] Copy the selected command.";
  const feedback = new Map();

  let current = -1;
  // The positions of the projects that fit the search.
  let matches = Array.from(entries.keys());
  let previousRequest = 0;
  let copyTimer;

  function resetCopy() {
    clearTimeout(copyTimer);
    previousRequest += 1;
    if (current < 0) return;
    const clone = entries[current].querySelector(".clone");
    clone.querySelector("input").hidden = true;
    feedback.get(entries[current]).textContent = "";
  }

  async function copyCommand(entry) {
    resetCopy();
    const request = previousRequest;
    const input = entry.querySelector(".clone input");
    const message = feedback.get(entry);
    message.classList.remove("error");
    try {
      await navigator.clipboard.writeText(input.value);
      if (request !== previousRequest) return;
      message.textContent = copied;
      copyTimer = setTimeout(resetCopy, 3200);
    } catch {
      if (request !== previousRequest) return;
      input.hidden = false;
      message.classList.add("error");
      message.textContent = manual;
      input.focus({ preventScroll: true });
      input.select();
    }
  }

  function addCopy(entry) {
    const fragment = document.querySelector("#copy-template").content.cloneNode(true);
    const repo = entry.querySelector(".source").href;
    const field = fragment.querySelector("input");
    feedback.set(entry, reserveLabel(fragment.querySelector('[role="status"]'), copied, manual));
    field.value = "git clone " + repo + ".git";
    field.addEventListener("click", () => field.select());
    const button = fragment.querySelector("button");
    button.setAttribute("aria-label", "Copy git clone command for " + title(entry));
    button.addEventListener("click", () => copyCommand(entry));
    entry.querySelector(".details").append(fragment);
  }

  const dialog = document.querySelector("#zoom");
  const canvas = dialog.querySelector(".zoom-canvas");
  const scale = dialog.querySelector("#scale");
  const zoomTitle = reserveLabel(dialog.querySelector("h2"), ...names);
  const caption = reserveLabel(dialog.querySelector("#caption"),
    ...entries.map((entry) => entry.querySelector(".preview img").alt));
  const scaleLabel = reserveLabel(scale, "Fit image");
  let drag;

  function setScale(full) {
    canvas.classList.toggle("full", full);
    scaleLabel.textContent = full ? "Fit image" : "Full size";
    if (full) {
      canvas.tabIndex = 0;
      canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
      canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
    } else {
      canvas.removeAttribute("tabindex");
      canvas.scrollTop = 0;
      canvas.scrollLeft = 0;
    }
  }

  function sizePreview() {
    if (!dialog.open) return;
    const image = canvas.querySelector("img");
    const w = Number(image.getAttribute("width"));
    const h = Number(image.getAttribute("height"));
    scale.hidden = w <= canvas.clientWidth && h <= canvas.clientHeight;
    if (scale.hidden) setScale(false);
  }

  function showPreview(entry) {
    const photo = entry.querySelector(".preview .only-" + document.documentElement.dataset.theme);
    const large = photo.cloneNode(false);
    large.className = "";
    large.loading = "eager";
    zoomTitle.textContent = title(entry);
    caption.textContent = photo.alt;
    large.alt = "";
    canvas.replaceChildren(large);
    setScale(false);
    scale.hidden = false;
    if (!dialog.open) dialog.showModal();
    sizePreview();
    dialog.scrollTop = 0;
  }

  function bindPreview(entry) {
    const link = entry.querySelector(".preview");
    const failure = document.querySelector("#unavailable").content.firstElementChild.cloneNode(true);
    const retry = failure.querySelector("button");
    const status = failure.querySelector("p");
    const previewStatus = reserveLabel(status, "[i] Loading preview");
    const active = () => link.querySelector(".only-" + document.documentElement.dataset.theme);
    let loading;
    let attempt = 0;
    failure.hidden = true;
    // Keep the mobile reading and focus order in sync with the stacked layout.
    entry.querySelector(".actions").before(link, failure);

    function refresh() {
      const photo = active();
      const missing = photo.complete && !photo.naturalWidth;
      link.href = photo.src;
      if (loading === photo && !photo.complete) return;
      loading = null;
      const recover = document.activeElement === retry;
      link.hidden = missing;
      failure.hidden = !missing;
      retry.removeAttribute("aria-disabled");
      retry.removeAttribute("aria-busy");
      if (missing) previewStatus.textContent = "[!] Preview unavailable";
      if (!missing && recover) link.focus({ preventScroll: true });
    }

    for (const image of link.querySelectorAll("img")) {
      image.addEventListener("load", refresh);
      image.addEventListener("error", refresh);
    }
    document.addEventListener("rfs-theme-change", refresh);
    retry.addEventListener("click", () => {
      const photo = active();
      if (loading === photo) return;
      loading = photo;
      retry.setAttribute("aria-disabled", "true");
      retry.setAttribute("aria-busy", "true");
      previewStatus.textContent = "[i] Loading preview";
      photo.loading = "eager";
      // Request a fresh resource even when the browser cached a failed load.
      const source = new URL(photo.src);
      source.searchParams.set("retry", ++attempt);
      photo.src = source.href;
    });
    link.addEventListener("click", (event) => {
      if (!dialog.showModal || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      // Touch browsers may open a dialog without focusing the link first.
      link.focus({ preventScroll: true });
      showPreview(entry);
    });
    refresh();
  }

  scale.addEventListener("click", () => {
    const full = !canvas.classList.contains("full");
    setScale(full);
    if (full) canvas.focus({ preventScroll: true });
  });
  // Use native touch scrolling, with equivalent mouse dragging and arrow keys.
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !canvas.classList.contains("full"))
      return;
    if (event.target !== canvas.firstElementChild) return;
    event.preventDefault();
    drag = { x: event.clientX + canvas.scrollLeft, y: event.clientY + canvas.scrollTop };
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.dragging = "";
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    canvas.scrollTo(drag.x - event.clientX, drag.y - event.clientY);
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = null;
    delete canvas.dataset.dragging;
  });
  dialog.querySelector("#close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  window.addEventListener("resize", sizePreview);
  document.addEventListener("rfs-theme-change", () => {
    if (dialog.open) showPreview(entries[current]);
  });

  function addTab(entry, index) {
    const tab = document.createElement("button");
    tab.type = "button";
    // Native fragment scrolling would otherwise place the selector above the viewport.
    const slug = slugs[index];
    entry.id = "panel-" + slug;
    tab.id = "select-" + slug;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-label", title(entry));
    tab.setAttribute("aria-controls", entry.id);
    tab.title = title(entry);
    const mark = document.createElement("img");
    mark.alt = "";
    mark.width = 52;
    mark.height = 52;
    mark.src = "/assets/tools/" + slug + ".svg";
    const label = document.createElement("span");
    label.textContent = title(entry);
    tab.append(mark, label);
    chooser.add(new Option(title(entry), slug));
    tab.addEventListener("click", () => select(index, "picker"));
    tabs.append(tab);
    entry.setAttribute("role", "tabpanel");
    entry.setAttribute("aria-labelledby", tab.id);
    bindPreview(entry);
    addCopy(entry);
    return tab;
  }

  function showCount() {
    count.textContent = matches.length
      ? number(matches.indexOf(current) + 1) + " / " + number(matches.length)
      : "No match";
  }

  // Count through the matches in either direction, from the last one back to the first.
  const match = (place) => matches.at(place % matches.length);

  // Every project keeps its place in the grid. The ones that don't fit the search fade.
  function filter() {
    const wanted = words(search.value).split(/\s+/);
    matches = Array.from(entries.keys()).filter((i) => wanted.every((word) => terms[i].includes(word)));
    for (const i of entries.keys()) buttons[i].disabled = chooser.options[i].disabled = !matches.includes(i);
    for (const control of [chooser, prev, next]) control.disabled = !matches.length;
    // The last project keeps its place on the page, but it isn’t an answer to this search.
    showcase.inert = !matches.length;
    if (matches.length && !matches.includes(current)) select(matches[0], "search");
    showCount();
    announce.textContent = (matches.length || "No") + (matches.length === 1 ? " project" : " projects") + " found";
  }

  function select(index, origin = "link") {
    if (index !== current) {
      resetCopy();
      current = index;
      const panel = entries[current];
      entries.forEach((entry, i) => {
        entry.hidden = i !== current;
        buttons[i].setAttribute("aria-selected", String(i === current));
        buttons[i].tabIndex = i === current ? 0 : -1;
      });
      currentProject.textContent = title(panel);
      chooser.value = slugs[current];
      currentIcon.src = buttons[current].querySelector("img").src;
      announce.textContent =
        origin === "step" ? title(panel) + ", " + (matches.indexOf(current) + 1) + " of " + matches.length : "";
      if (origin !== "link") {
        if (!reduce.matches && panel.animate) {
          panel.animate(
            [
              { opacity: 0.6 },
              { opacity: 1 },
            ],
            { duration: 235, easing: "cubic-bezier(.16,1,.3,1)" },
          );
        }
      }
    }
    showCount();
    if (origin !== "link" && location.hash !== "#" + slugs[current]) {
      try {
        history.replaceState(null, "", "#" + slugs[current]);
      } catch {
        // An embedded or local preview may block changes to the address bar.
      }
    }
    if (origin === "keys") buttons[current].focus();
  }

  const buttons = entries.map(addTab);
  chooser.addEventListener("change", () => select(chooser.selectedIndex, "picker"));
  search.addEventListener("input", filter);
  search.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape" && search.value) {
      // Not every browser clears the field by itself.
      event.preventDefault();
      search.value = "";
      filter();
    } else if (event.key === "Enter" && matches.length) {
      (chooser.getClientRects().length ? chooser : buttons[current]).focus();
    }
  });
  // A layout change can hide the focused picker before the resize callback runs.
  let pickerFocus;
  section.addEventListener("focusin", ({ target }) => {
    pickerFocus = target === chooser || tabs.contains(target) ? target : null;
  });
  section.addEventListener("focusout", ({ target, relatedTarget }) => {
    if (target === pickerFocus && (relatedTarget || target.getClientRects().length)) pickerFocus = null;
  });
  new ResizeObserver(() => {
    if (!pickerFocus || pickerFocus.getClientRects().length) return;
    const target = pickerFocus === chooser ? buttons[current] : chooser;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "nearest", behavior: "instant" });
  }).observe(tabs);
  // Size the shared rows from every project without affecting the script-free list.
  showcase.classList.add("rfs-panel-stack");
  tabs.addEventListener("keydown", (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const place = matches.indexOf(current);
    const places = { ArrowRight: place + 1, ArrowLeft: place - 1, Home: 0, End: -1 };
    const columns = getComputedStyle(tabs).gridTemplateColumns.split(" ").length;
    if (columns < entries.length) {
      // The matches of a search don't fill whole rows, so go to the next one.
      const row = matches.length === entries.length ? columns : 1;
      places.ArrowDown = place + row;
      places.ArrowUp = place - row;
    }
    if (!Object.hasOwn(places, event.key)) return;
    event.preventDefault();
    select(match(places[event.key]), "keys");
  });
  prev.addEventListener("click", () => select(match(matches.indexOf(current) - 1), "step"));
  next.addEventListener("click", () => select(match(matches.indexOf(current) + 1), "step"));

  // Links to the former catalog look like #tool=open-file or #cue=lx-389&tool=carify.
  function target() {
    const hash = location.hash.slice(1);
    return new URLSearchParams(hash).get("tool") || hash;
  }

  function route() {
    if (dialog.open) dialog.close();
    const id = target();
    const index = slugs.indexOf(id);
    if (index !== -1 && !matches.includes(index)) {
      search.value = "";
      filter();
    }
    if (index !== -1) select(index);
    else if (current === -1) select(0);
    // A native #projects jump can finish after the visitor has tabbed into the picker.
    if (id === "projects" && section.contains(document.activeElement)) return;
    if (index !== -1 || ["rfs-deck", "deck-name", "projects", "catalog"].includes(id)) {
      section.scrollIntoView({ block: "start" });
      section.focus({ preventScroll: true });
    }
  }

  window.addEventListener("hashchange", route);
  tabs.hidden = false;
  stepper.hidden = false;
  section.querySelector("#finder").hidden = false;
  route();

  // The browser can restore its own fragment position after our first hash jump.
  // Recheck the first layout only. Never pull someone back after they interact.
  const firstHash = location.hash;
  if (slugs.includes(target())) {
    const input = new AbortController();
    const cancel = () => input.abort();
    const options = { passive: true, signal: input.signal };
    for (const type of ["pointerdown", "wheel", "keydown", "touchstart", "hashchange"]) {
      window.addEventListener(type, cancel, options);
    }
    window.addEventListener(
      "pageshow",
      async () => {
        await document.fonts.ready;
        requestAnimationFrame(() => {
          if (!input.signal.aborted && location.hash === firstHash && document.activeElement === section) {
            const top = document.querySelector("#page").getBoundingClientRect().top;
            if (Math.abs(section.getBoundingClientRect().top - top) > 2) {
              section.scrollIntoView({ block: "start", behavior: "instant" });
            }
          }
          cancel();
        });
      },
      { once: true, signal: input.signal },
    );
  }
})();
