/* Netra Ecosystem homepage UI enhancements:
   - App catalog search bar & category filter pills (client-side over the 9 released apps)
   - App icon resilience (monogram SVG/CSS fallback when an icon is missing or fails to load)
   - Clean hero quick stats derived strictly from real projects.json data
   Zero inline event handlers; respects CSP script-src 'self'. */
(function () {
  "use strict";

  var CATEGORIES = [
    { key: "all", label: "All apps" },
    { key: "battery", label: "Battery & power" },
    { key: "safety", label: "Safety & privacy" },
    { key: "media", label: "Media & lifestyle" },
    { key: "games", label: "Games & hub" }
  ];

  var APP_CATEGORY = {
    "battery-sentinel": "battery",
    "netra-charge": "battery",
    "netra-battery-guardian": "battery",
    "netra-hub": "safety",
    "prayagi-privacy": "safety",
    "netra-player": "media",
    "netra-trikaal": "media",
    "kbc": "games",
    "netra-eco": "games"
  };

  var CATEGORY_LABEL = {
    battery: "Battery & power",
    safety: "Safety & privacy",
    media: "Media & lifestyle",
    games: "Games & hub"
  };

  function initials(name) {
    var clean = String(name || "N").replace(/^Netra\s+/i, "").trim();
    var parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return "NE";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function iconWrap(name, src) {
    var wrap = document.createElement("div");
    wrap.className = "app-icon";
    var fb = document.createElement("span");
    fb.className = "app-icon-fb";
    fb.setAttribute("aria-hidden", "true");
    fb.textContent = initials(name);
    wrap.appendChild(fb);
    if (src) {
      var img = document.createElement("img");
      img.src = src;
      img.alt = name + " icon";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("load", function () {
        wrap.classList.add("has-img");
      });
      img.addEventListener("error", function () {
        img.remove();
      });
      wrap.appendChild(img);
    }
    return wrap;
  }

  function initCatalogEnhancements() {
    var box = document.getElementById("apps");
    if (!box) return;
    var toolbar = document.getElementById("catalog-toolbar");
    var searchInput = document.getElementById("app-search");
    var filterRow = document.getElementById("app-filters");
    var statusEl = document.getElementById("catalog-count");
    var emptyEl = document.getElementById("catalog-empty");
    var resetBtn = document.getElementById("catalog-reset");
    var state = { query: "", cat: "all" };
    var metaById = {};

    function applyFilter() {
      var cards = box.querySelectorAll("section[data-app-id]");
      var total = cards.length;
      var shown = 0;
      var q = state.query.trim().toLowerCase();
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        var cat = c.getAttribute("data-category") || "other";
        var hay = c.getAttribute("data-search") || "";
        var okCat = state.cat === "all" || cat === state.cat;
        var okQ = !q || hay.indexOf(q) >= 0;
        var show = okCat && okQ;
        c.hidden = !show;
        if (show) shown++;
      }
      if (statusEl && total > 0) {
        statusEl.textContent = shown === total
          ? "Showing all " + total + " released apps"
          : "Showing " + shown + " of " + total + " released apps";
      }
      if (emptyEl) {
        emptyEl.hidden = !(total > 0 && shown === 0);
      }
    }

    function renderFilters() {
      if (!filterRow) return;
      filterRow.textContent = "";
      CATEGORIES.forEach(function (c) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "filter-btn" + (state.cat === c.key ? " is-active" : "");
        b.textContent = c.label;
        b.setAttribute("data-filter", c.key);
        b.setAttribute("aria-pressed", state.cat === c.key ? "true" : "false");
        b.addEventListener("click", function () {
          state.cat = c.key;
          var all = filterRow.querySelectorAll(".filter-btn");
          for (var i = 0; i < all.length; i++) {
            var active = all[i].getAttribute("data-filter") === state.cat;
            all[i].classList.toggle("is-active", active);
            all[i].setAttribute("aria-pressed", active ? "true" : "false");
          }
          applyFilter();
        });
        filterRow.appendChild(b);
      });
    }

    function enhanceCard(card, p) {
      if (!card || card.getAttribute("data-enhanced") === "1") return;
      card.setAttribute("data-enhanced", "1");
      var cat = APP_CATEGORY[p.id] || "other";
      card.setAttribute("data-app-id", p.id);
      card.setAttribute("data-category", cat);
      card.setAttribute("data-search", [p.name, p.type, p.summary, p.package, p.code, CATEGORY_LABEL[cat] || ""].join(" ").toLowerCase());

      var appDiv = card.querySelector(".app");
      if (appDiv) {
        var oldImg = appDiv.querySelector(":scope > img");
        var iconSrc = (oldImg && oldImg.getAttribute("src")) || p.icon || "";
        var iw = iconWrap(p.name, iconSrc);
        if (oldImg) appDiv.replaceChild(iw, oldImg);
        else appDiv.insertBefore(iw, appDiv.firstChild);

        var typeEl = appDiv.querySelector(".type");
        if (typeEl) {
          var pieces = [p.type || ""];
          if (p.minAndroid) pieces.push("Android " + p.minAndroid + "+");
          typeEl.textContent = pieces.filter(Boolean).join(" · ");
        }
      }

      var btns = card.querySelectorAll("a.btn");
      if (btns.length > 1) {
        for (var i = 1; i < btns.length; i++) {
          btns[i].classList.add("alt");
        }
      }
      var act = btns.length ? btns[0].parentNode : null;
      if (act && act.tagName === "DIV") act.classList.add("card-actions");

      // Add subtle details link if user wants to jump directly to the app page
      if (p.code && btns.length && !/app\//.test(btns[0].getAttribute("href") || "")) {
        card.setAttribute("data-app-code", p.code);
      }
    }

    function enhanceAll() {
      Object.keys(metaById).forEach(function (id) {
        var card = document.getElementById(id);
        if (card) enhanceCard(card, metaById[id]);
      });
      applyFilter();
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value || "";
        applyFilter();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.query = "";
        state.cat = "all";
        if (searchInput) searchInput.value = "";
        renderFilters();
        applyFilter();
        if (searchInput) searchInput.focus();
      });
    }

    renderFilters();
    if (toolbar) toolbar.hidden = false;

    var loadProjects = window.NetraGH
      ? window.NetraGH.getJSON("projects.json", { ttlMs: 300000 })
      : fetch("projects.json").then(function (r) { return r.json(); }).catch(function () { return null; });

    loadProjects.then(function (d) {
      if (!d || !Array.isArray(d.projects)) return;
      d.projects.forEach(function (p) {
        if (p && p.id) metaById[p.id] = p;
      });
      var countEl = document.getElementById("hero-app-count");
      if (countEl) countEl.textContent = String(d.projects.length);
      var planEl = document.getElementById("hero-plan-count");
      if (planEl && Array.isArray(d.upcoming)) planEl.textContent = String(d.upcoming.length);

      enhanceAll();
      var obs = new MutationObserver(enhanceAll);
      obs.observe(box, { childList: true });
    });
  }

  function initRefreshButton() {
    var btn = document.getElementById("refresh-cache-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (window.NetraGH && typeof window.NetraGH.clear === "function") {
        window.NetraGH.clear();
      }
      if (window.NETRA_RETRY) {
        ["whatsnew-list", "statsbox"].forEach(function (id) {
          var el = document.getElementById(id);
          if (el && typeof window.NETRA_RETRY[id] === "function") {
            el.textContent = "Loading...";
            window.NETRA_RETRY[id]();
          }
        });
      }
      btn.textContent = "Refreshed";
      setTimeout(function () { btn.textContent = "Refresh live data"; }, 1800);
    });
  }

  function initCopyFeedButton() {
    var btn = document.getElementById("copy-feed-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var url = "https://prayagi-store-and-services.github.io/netra-eco/feed.xml";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          btn.textContent = "Copied RSS URL";
          setTimeout(function () { btn.textContent = "Copy Feed URL"; }, 1800);
        }).catch(function () {});
      }
    });
  }

  function initFeedBackgroundChecker() {
    var feedSection = document.getElementById("changelog-feed");
    if (!feedSection) return;

    fetch("feed.xml", { cache: "no-store" }).then(function (r) {
      return r.text();
    }).then(function (xmlText) {
      var match = xmlText.match(/<lastBuildDate>([\s\S]*?)<\/lastBuildDate>/i);
      if (!match) return;
      var buildDate = match[1].trim();
      var seenDate = null;
      try { seenDate = localStorage.getItem("netra_seen_feed_date"); } catch (e) {}

      if (seenDate && seenDate !== buildDate) {
        var banner = document.createElement("div");
        banner.className = "feed-update-banner";
        banner.style.cssText = "margin-top:12px;padding:12px 14px;border-radius:8px;background:rgba(16,185,129,0.15);border:1px solid #10b981;color:var(--text);display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:0.9rem;";
        banner.innerHTML = "<span><strong>New app releases or security updates detected!</strong> The RSS feed and changelog have been updated.</span><button type=\"button\" class=\"copy-btn\" id=\"dismiss-feed-banner\">Dismiss</button>";
        feedSection.appendChild(banner);
        var dismissBtn = banner.querySelector("#dismiss-feed-banner");
        if (dismissBtn) {
          dismissBtn.addEventListener("click", function () {
            try { localStorage.setItem("netra_seen_feed_date", buildDate); } catch (e) {}
            banner.remove();
          });
        }
      } else if (!seenDate) {
        try { localStorage.setItem("netra_seen_feed_date", buildDate); } catch (e) {}
      }
    }).catch(function () {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      initCatalogEnhancements();
      initRefreshButton();
      initCopyFeedButton();
      initFeedBackgroundChecker();
    });
  } else {
    initCatalogEnhancements();
    initRefreshButton();
    initCopyFeedButton();
    initFeedBackgroundChecker();
  }
})();
