/* Netra theme manager: respects OS prefers-color-scheme by default and persists a manual light/dark toggle.
   Loaded early in <head> so there is no theme flash. Zero external dependencies or inline handlers. */
(function () {
  "use strict";
  var KEY = "netra_theme";
  var root = document.documentElement;

  function osTheme() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    } catch (e) {
      return "dark";
    }
  }

  function savedTheme() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "light" || v === "dark" ? v : null;
    } catch (e) {
      return null;
    }
  }

  function currentTheme() {
    return root.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function syncButtons(theme) {
    var btns = document.querySelectorAll("[data-theme-toggle]");
    var next = theme === "light" ? "dark" : "light";
    var label = next === "light" ? "Light" : "Dark";
    var aria = "Switch to " + next + " mode";
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var textEl = b.querySelector("[data-theme-label]");
      if (textEl) textEl.textContent = label;
      else b.textContent = label;
      b.setAttribute("aria-label", aria);
      b.setAttribute("title", aria);
      b.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
    }
  }

  function apply(theme, persist) {
    var t = theme === "light" ? "light" : "dark";
    root.setAttribute("data-theme", t);
    root.style.colorScheme = t;
    if (persist) {
      try { localStorage.setItem(KEY, t); } catch (e) {}
    }
    syncButtons(t);
  }

  var initial = savedTheme() || osTheme();
  apply(initial, false);

  try {
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: light)");
      var onChange = function (e) {
        if (!savedTheme()) apply(e.matches ? "light" : "dark", false);
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  } catch (e) {}

  function bind() {
    syncButtons(currentTheme());
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-theme-toggle]") : null;
      if (!t) return;
      apply(currentTheme() === "light" ? "dark" : "light", true);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }

  window.NetraTheme = {
    get: currentTheme,
    set: function (t) { apply(t, true); },
    toggle: function () { apply(currentTheme() === "light" ? "dark" : "light", true); }
  };
})();
