// 3-state theme cycle: system (unset) <-> explicit dark/light, synced with blood-web's bw-theme key.
(() => {
  const root = document.documentElement;
  const mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)");
  const btn = document.querySelector("[data-theme-cycle]");
  if (!btn) return;

  const currentMode = () => root.getAttribute("data-theme") || "system";

  const sync = () => {
    const mode = currentMode();
    if (mode === "light") {
      btn.textContent = "☀ Light";
      btn.title = "Theme: Light (click to switch)";
    } else if (mode === "dark") {
      btn.textContent = "☾ Dark";
      btn.title = "Theme: Dark (click to switch)";
    } else {
      btn.textContent = "◐ Auto";
      btn.title = "Theme: System (click to switch)";
    }
  };

  btn.addEventListener("click", () => {
    const mode = currentMode();
    const sysLight = !!(mq && mq.matches);
    let next;
    if (mode === "system") {
      next = sysLight ? "dark" : "light";
    } else if ((sysLight && mode === "dark") || (!sysLight && mode === "light")) {
      next = sysLight ? "light" : "dark";
    } else {
      next = "system";
    }
    if (next === "system") {
      root.removeAttribute("data-theme");
      try { localStorage.removeItem("bw-theme"); } catch {}
    } else {
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("bw-theme", next); } catch {}
    }
    sync();
  });

  if (mq && mq.addEventListener) mq.addEventListener("change", sync);
  sync();
})();
