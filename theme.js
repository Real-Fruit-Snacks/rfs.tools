// Apply the last explicit choice before any style sheet or image loads.
(() => {
  "use strict";
  const root = document.documentElement;
  const color = document.querySelector('meta[name="theme-color"]');
  const scheme = document.querySelector('meta[name="color-scheme"]');
  const preference = "rfs-theme";

  function saved() {
    try {
      return (localStorage.getItem(preference) || localStorage.getItem("color-scheme")) === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  }

  function apply(value) {
    root.dataset.theme = value;
    scheme.content = value;
    color.content = value === "light" ? "#F5F7F9" : "#050507";
  }

  apply(saved());
  // Without this script the sunrise starts at once. With it, wait for the layers.
  root.dataset.dawn = "held";

  document.addEventListener(
    "DOMContentLoaded",
    () => {
      // The document is fixed. Let the keys scroll the region below the header
      // until a control inside that region takes over normal keyboard handling.
      const page = document.querySelector("#page");
      document.addEventListener("keydown", (event) => {
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.isComposing
        )
          return;
        const target = event.target;
        if (target !== document.body && target !== root && !target.closest(".mast")) return;
        const step = Math.max(80, page.clientHeight - 48);
        const moves = {
          PageDown: step,
          PageUp: -step,
          End: page.scrollHeight,
          Home: -page.scrollHeight,
          ArrowDown: 48,
          ArrowUp: -48,
        };
        if (!target.closest("button")) moves[" "] = event.shiftKey ? -step : step;
        if (!Object.hasOwn(moves, event.key)) return;
        event.preventDefault();
        page.scrollBy({ top: moves[event.key] });
      });

      const scenes = document.querySelectorAll(".scene");
      async function raiseSun() {
        // Go by the theme. Both scenes are displayed until the styles arrive.
        const scene = document.querySelector(".scene.only-" + root.dataset.theme);
        await Promise.allSettled(Array.from(scene.children, (img) => img.decode()));
        scene.classList.add("loaded");
      }
      for (const scene of scenes) {
        // The birds land last. Keep the finished scene when a visitor returns to a theme.
        scene.addEventListener("animationend", (event) => {
          if (event.target.matches(".birds")) scene.classList.add("risen");
        });
      }
      raiseSun();
      document.addEventListener("rfs-theme-change", raiseSun);

      const button = document.querySelector("#theme");
      const reduce = matchMedia("(prefers-reduced-motion: reduce)");
      let requested = root.dataset.theme;
      let changing = false;

      function describe() {
        button.title = requested === "dark" ? "Switch to light theme" : "Switch to dark theme";
        button.setAttribute("aria-label", button.title);
      }

      function commit() {
        apply(requested);
        describe();
        document.dispatchEvent(new Event("rfs-theme-change"));
      }

      async function renderTheme() {
        // A burst of toggles changes the destination, never the active reveal.
        if (changing) return;
        changing = true;
        try {
          while (requested !== root.dataset.theme) {
            if (!document.startViewTransition || reduce.matches || document.hidden) {
              commit();
              break;
            }
            const rect = button.getBoundingClientRect();
            const x = rect.left + rect.width / 2;
            const y = rect.top + rect.height / 2;
            const radius =
              Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 2;
            const transition = document.startViewTransition(commit);
            try {
              await transition.ready;
              if (!reduce.matches) {
                root.animate(
                  { clipPath: [0, radius].map((r) => "circle(" + r + "px at " + x + "px " + y + "px)") },
                  {
                    duration: 440,
                    easing: "cubic-bezier(.16,1,.3,1)",
                    pseudoElement: "::view-transition-new(root)",
                  },
                );
              }
            } catch {
              // A background tab may skip the animation but still apply the theme.
            }
            await transition.finished;
          }
        } catch {
          commit();
        } finally {
          changing = false;
        }
      }

      function toggle() {
        requested = requested === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(preference, requested);
        } catch {
          // The current tab can still change theme when storage is unavailable.
        }
        renderTheme();
      }

      window.addEventListener("storage", (event) => {
        if (event.key !== null && ![preference, "color-scheme"].includes(event.key)) return;
        requested = saved();
        renderTheme();
      });
      describe();
      button.addEventListener("click", toggle);
      button.hidden = false;
    },
    { once: true },
  );
})();
