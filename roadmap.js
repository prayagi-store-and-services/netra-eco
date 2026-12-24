/* Netra Ecosystem interactive roadmap explorer + compact modal ticker for standalone app pages.
   Data source: roadmap.json + projects.json (same live source as the Eco app).
   Uses shared window.NetraGH deduplication/cache when available. Honest IST dates; missing values show "Unavailable". */
(function () {
  "use strict";
  var REMOTE_BASE = "https://prayagi-store-and-services.github.io/netra-eco/";
  function resolveBase() {
    var loc = window.location || { hostname: "", pathname: "/" };
    if (loc.hostname === "prayagi-store-and-services.github.io" && loc.pathname.indexOf("/netra-eco/") !== 0) return REMOTE_BASE;
    if (/\/app\/[a-z0-9]+\/?(?:index\.html)?$/i.test(loc.pathname)) return "../../";
    return "./";
  }
  var BASE = resolveBase();

  function mk(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function parts(s) {
    var p = String(s || "").trim().replace(/^v/, "").split(".").map(function (x) { return /^\d+$/.test(x) ? +x : NaN; });
    return p.length && p.every(function (x) { return !isNaN(x); }) ? p : null;
  }
  function atLeast(have, want) {
    var h = parts(have), w = parts(want);
    if (!h || !w) return null;
    for (var i = 0; i < Math.max(h.length, w.length); i++) {
      var a = h[i] || 0, b = w[i] || 0;
      if (a !== b) return a > b;
    }
    return true;
  }
  function rid(app) { return app === "bspn" ? "battery-sentinel" : (app === "eco" ? "netra-eco" : app); }
  function countdown(ms) {
    if (ms <= 0) return "Estimate passed";
    var m = Math.floor(ms / 60000), h = Math.floor(m / 60);
    if (h > 72) return Math.floor(h / 24) + "d " + pad(h % 24) + "h";
    return h + "h " + pad(m % 60) + "m";
  }
  function fmt(ms) {
    try {
      return new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) + " IST";
    } catch (e) {
      return "Unavailable";
    }
  }
  function getJSON(u) {
    if (window.NetraGH && typeof window.NetraGH.getJSON === "function") return window.NetraGH.getJSON(u, { ttlMs: 300000 });
    return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); });
  }
  function latestFor(repo) {
    if (window.NetraGH && typeof window.NetraGH.gh === "function") {
      return window.NetraGH.gh("repos/" + repo + "/releases/latest").then(function (j) {
        return j && j.tag_name ? String(j.tag_name).replace(/^v/, "") : null;
      });
    }
    var k = "nrm:" + repo, c;
    try { c = JSON.parse(sessionStorage.getItem(k) || "null"); } catch (e) {}
    if (c && Date.now() - c.t < 600000) return Promise.resolve(c.v);
    return fetch("https://api.github.com/repos/" + repo + "/releases/latest").then(function (r) {
      if (!r.ok) return null;
      return r.json().then(function (j) {
        var v = String(j.tag_name || "").replace(/^v/, "");
        try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
        return v;
      });
    }).catch(function () { return null; });
  }

  function bucketOf(status, isShipped) {
    var s = String(status || "").toLowerCase();
    if (isShipped || /^released|^shipped/.test(s)) return "released";
    if (/^in progress|^in development|^active/.test(s)) return "active";
    if (/^partial/.test(s)) return "partial";
    return "planned";
  }

  function shortBucketLabel(b) {
    if (b === "released") return "Released";
    if (b === "active") return "In progress";
    if (b === "partial") return "Partial";
    return "Planned";
  }

  function renderExplorer(host, rm, allItems) {
    host.textContent = "";
    var summary = mk("p", "sub", "Reviewed " + (rm.reviewed || "Unavailable") + ". All dates are estimates (IST) and may change. Planned items are not download links.");
    host.appendChild(summary);

    var state = { bucket: "active", app: "all", q: "", expanded: false };
    var tabs = [
      { key: "active", label: "In progress" },
      { key: "planned", label: "Planned" },
      { key: "partial", label: "Partial" },
      { key: "released", label: "Released" },
      { key: "all", label: "All" }
    ];

    var counts = { all: allItems.length, active: 0, planned: 0, partial: 0, released: 0 };
    allItems.forEach(function (it) { counts[it.bucket]++; });
    if (counts.active === 0) state.bucket = "planned";

    var toolbar = mk("div", "rm-toolbar");
    var tabWrap = mk("div", "rm-tabs");
    var controls = mk("div", "rm-controls");

    var sel = mk("select", "rm-select");
    sel.setAttribute("aria-label", "Filter roadmap by app");
    var allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All apps";
    sel.appendChild(allOpt);
    (rm.apps || []).slice().sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name));
    }).forEach(function (a) {
      var o = document.createElement("option");
      o.value = a.id;
      o.textContent = a.name;
      sel.appendChild(o);
    });

    var search = mk("input", "rm-search");
    search.type = "search";
    search.placeholder = "Search roadmap...";
    search.setAttribute("aria-label", "Search roadmap items");

    controls.appendChild(sel);
    controls.appendChild(search);
    toolbar.appendChild(tabWrap);
    toolbar.appendChild(controls);
    host.appendChild(toolbar);

    var listEl = mk("div", "rm-list");
    host.appendChild(listEl);

    var moreWrap = mk("div", "rm-more");
    var moreBtn = mk("button", "go ghost", "Show all matching items");
    moreBtn.type = "button";
    moreWrap.appendChild(moreBtn);
    host.appendChild(moreWrap);

    function renderTabs() {
      tabWrap.textContent = "";
      tabs.forEach(function (t) {
        var b = mk("button", "filter-btn" + (state.bucket === t.key ? " is-active" : ""), t.label + " (" + counts[t.key] + ")");
        b.type = "button";
        b.setAttribute("aria-pressed", state.bucket === t.key ? "true" : "false");
        b.addEventListener("click", function () {
          state.bucket = t.key;
          state.expanded = false;
          renderTabs();
          renderList();
        });
        tabWrap.appendChild(b);
      });
    }

    function renderList() {
      listEl.textContent = "";
      var q = state.q.trim().toLowerCase();
      var filtered = allItems.filter(function (it) {
        if (state.bucket !== "all" && it.bucket !== state.bucket) return false;
        if (state.app !== "all" && it.appIds.indexOf(state.app) < 0) return false;
        if (q && it.searchText.indexOf(q) < 0) return false;
        return true;
      });

      if (!filtered.length) {
        listEl.appendChild(mk("p", "sub", "No roadmap items match your current filter."));
        moreWrap.hidden = true;
        return;
      }

      var limit = state.expanded ? filtered.length : Math.min(8, filtered.length);
      for (var i = 0; i < limit; i++) {
        var it = filtered[i];
        var det = document.createElement("details");
        det.className = "rm-item";
        var sum = document.createElement("summary");
        sum.appendChild(mk("span", "rm-title", it.title));
        var metaText = shortBucketLabel(it.bucket);
        if (it.targetDate) metaText += " · " + it.targetDate;
        else if (it.eta != null) metaText += " · " + (it.eta > Date.now() ? countdown(it.eta - Date.now()) : fmt(it.eta).replace(/,\s*\d+:\d+.*$/, ""));
        sum.appendChild(mk("span", "rm-meta", metaText));
        det.appendChild(sum);

        var body = mk("div", "rm-body");
        var metaLine = "App: " + it.app;
        if (it.ver !== "Unavailable") metaLine += " · Version: " + it.ver;
        metaLine += " · Status: " + it.status;
        body.appendChild(mk("p", "", metaLine));
        if (it.text) body.appendChild(mk("p", "", it.text));
        if (it.eta != null) body.appendChild(mk("p", "", "Target ETA: " + fmt(it.eta) + " (" + countdown(it.eta - Date.now()) + ")"));
        else if (it.targetDate) body.appendChild(mk("p", "", "Target date: " + it.targetDate + " (time not set; not a readiness promise)"));
        if (it.missedEta) {
          var mt = Date.parse(it.missedEta);
          if (!isNaN(mt)) body.appendChild(mk("p", "", "Previous target: " + fmt(mt)));
        }
        det.appendChild(body);
        listEl.appendChild(det);
      }

      if (filtered.length > limit) {
        moreWrap.hidden = false;
        moreBtn.textContent = "Show all " + filtered.length + " matching items";
      } else {
        moreWrap.hidden = true;
      }
    }

    sel.addEventListener("change", function () {
      state.app = sel.value;
      state.expanded = false;
      renderList();
    });
    search.addEventListener("input", function () {
      state.q = search.value || "";
      state.expanded = false;
      renderList();
    });
    moreBtn.addEventListener("click", function () {
      state.expanded = true;
      renderList();
    });

    renderTabs();
    renderList();
  }

  function run(rm, pj) {
    var names = {};
    (rm.apps || []).forEach(function (a) { names[a.id] = a.name; });
    var repos = {};
    (pj.projects || []).forEach(function (p) { if (p.repo) repos[p.id] = p.repo; });
    if (!repos["netra-eco"]) repos["netra-eco"] = "prayagi-store-and-services/netra-eco-app";
    var ids = Object.keys(repos);

    return Promise.all(ids.map(function (id) { return latestFor(repos[id]); })).then(function (vs) {
      var latest = {};
      ids.forEach(function (id, i) { if (vs[i]) latest[id] = vs[i]; });

      var allItems = (rm.items || []).filter(function (it) { return it && it.title; }).map(function (it) {
        var sh = it.ships || [];
        var shipped = sh.length > 0 && sh.every(function (s) {
          var h = latest[rid(s.app)];
          return h && atLeast(h, s.version) === true;
        });
        var t = Date.parse(it.eta);
        var eta = isNaN(t) ? null : t;
        var v = sh.map(function (s) { return s.version; }).filter(Boolean);
        var appIds = Array.isArray(it.apps) ? it.apps : [];
        var appNames = appIds.map(function (a) { return names[a] || a; }).join(", ") || "Unavailable";
        var status = it.status || "Unavailable";
        var bucket = bucketOf(status, shipped);
        return {
          title: it.title,
          text: it.text || "",
          targetDate: it.targetDate || null,
          missedEta: it.missedEta || null,
          eta: eta,
          appIds: appIds,
          app: appNames,
          ver: v.length ? v.join(" / ") : "Unavailable",
          status: status,
          bucket: bucket,
          isUpcoming: bucket !== "released",
          searchText: [it.title, it.text || "", appNames, status].join(" ").toLowerCase()
        };
      });

      allItems.sort(function (a, b) {
        var aFut = a.eta != null && a.eta > Date.now() ? 0 : 1;
        var bFut = b.eta != null && b.eta > Date.now() ? 0 : 1;
        if (aFut !== bFut) return aFut - bFut;
        if (a.eta != null && b.eta != null) return aFut === 0 ? a.eta - b.eta : b.eta - a.eta;
        return (a.eta == null) - (b.eta == null);
      });

      var explorer = document.getElementById("roadmap-explorer");
      if (explorer) {
        renderExplorer(explorer, rm, allItems);
        return;
      }

      // Fallback compact ticker for standalone app pages without #roadmap-explorer
      var upcoming = allItems.filter(function (i) { return i.isUpcoming; });
      if (!upcoming.length) return;
      var nxt = upcoming.filter(function (i) { return i.eta != null && i.eta > Date.now(); })[0] || upcoming[0];
      var bar = document.createElement("button");
      bar.style.cssText = "display:block;width:100%;background:var(--card,#0b1220);color:var(--text,#e8eefc);border:0;border-bottom:1px solid var(--line,#23344c);padding:10px 14px;font:500 .88rem system-ui,sans-serif;text-align:center;cursor:pointer;min-height:42px";
      bar.id = "roadmap-ticker";
      bar.type = "button";
      function tick() {
        bar.textContent = "Next update: " + nxt.app + " — " + nxt.title + " (" + upcoming.length + " upcoming)";
      }
      tick();
      setInterval(tick, 30000);
      document.body.insertBefore(bar, document.body.firstChild);
    });
  }

  Promise.all([getJSON(BASE + "roadmap.json"), getJSON(BASE + "projects.json")]).then(function (a) {
    if (!a[0] || !a[1]) return;
    return run(a[0], a[1]);
  }).catch(function () {});
})();
