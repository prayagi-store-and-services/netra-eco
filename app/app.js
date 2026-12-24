/* Netra Ecosystem app page. Shows the newest release of one app and counts downloads started here.
   Counter: our own Firestore counter (counter.js), key dl-<code>. Anonymous: no cookies, no personal data.
   Uses shared window.NetraGH deduplication/cache when available. */
(function () {
  "use strict";
  var m = document.getElementById("app"); if (!m) return;
  var code = m.getAttribute("data-code"), repo = m.getAttribute("data-repo") || "";
  var dlOverride = m.getAttribute("data-download") || "", latestUrl = m.getAttribute("data-latest") || "";
  var appName = m.getAttribute("data-name") || code;
  var iconSrc = m.getAttribute("data-icon") || "";
  if (!/^[a-z0-9]{2,12}$/.test(code)) return;
  if (repo && !/^prayagi-store-and-services\/[A-Za-z0-9._-]+$/.test(repo)) return;
  if (!repo && !dlOverride) return;

  function fetchJSON(url, opts) {
    if (window.NetraGH && typeof window.NetraGH.getJSON === "function") return window.NetraGH.getJSON(url, opts);
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  // Hydrate resilient icon image if data-icon is present
  var iconWrap = m.querySelector(".app-icon");
  if (iconWrap && iconSrc) {
    var img = document.createElement("img");
    img.src = iconSrc;
    img.alt = appName + " icon";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("load", function () { iconWrap.classList.add("has-img"); });
    img.addEventListener("error", function () { img.remove(); });
    iconWrap.appendChild(img);
  }

  // Copy SHA-256 helper
  var currentSha = "";
  var copyBtn = document.getElementById("copy-sha");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      if (!currentSha) return;
      var done = function () {
        copyBtn.textContent = "Copied";
        setTimeout(function () { copyBtn.textContent = "Copy SHA-256"; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentSha).then(done).catch(function () {});
      }
    });
  }
  function setSha(sha) {
    if (/^[0-9a-f]{64}$/i.test(sha || "")) {
      currentSha = sha;
      if (copyBtn) copyBtn.hidden = false;
    }
  }

  // Device compatibility gate (owner command 9 Nov 19:31): like Play, an incompatible device gets no install option.
  var gateDl = document.getElementById("dl"), gateMeta = document.getElementById("meta");
  var gateMsg = (function () {
    var ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua)) return "This app is not available for your device. Netra apps are Android APKs; iPhone and iPad are not supported.";
    var um = ua.match(/Android (\d+)(?:\.(\d+))?/i);
    if (um && parseInt(um[1], 10) < 7) return "This app is not available for your device. It needs Android 7.0 or later; this device reports Android " + um[1] + (um[2] ? "." + um[2] : "") + ".";
    return null;
  })();
  if (gateMsg) {
    if (gateDl) { gateDl.removeAttribute("href"); gateDl.setAttribute("aria-disabled", "true"); gateDl.textContent = "Not available for your device"; gateDl.style.pointerEvents = "none"; gateDl.style.opacity = "0.6"; }
    if (gateMeta) gateMeta.textContent = gateMsg;
    renderSwitcher();
    return;
  }

  // Human Safety has no latest/history fallback. Fail closed until this exact asset verifies.
  if (repo === "prayagi-store-and-services/netra-hub") {
    var hubDl = document.getElementById("dl"), hubMeta = document.getElementById("meta");
    hubDl.removeAttribute("href"); hubDl.setAttribute("aria-disabled", "true"); hubDl.textContent = "Download temporarily paused";
    hubMeta.textContent = "Checking v1.5.12 release. Download stays paused if verification fails.";
    function validHubRelease(x) {
      if (!x || x.tag_name !== "v1.5.12" || x.draft || x.prerelease || !x.published_at || isNaN(Date.parse(x.published_at))) return null;
      return (x.assets || []).filter(function (a) { return a.name === "app-release.apk" && a.state === "uploaded" && a.size === 4472058 && a.digest === "sha256:7a4d1a52fc215727a593afa7597849996779f82d22319b45491a106bbadae21b" && a.browser_download_url === "https://github.com/prayagi-store-and-services/netra-hub/releases/download/v1.5.12/app-release.apk"; })[0] || null;
    }
    fetchJSON("https://api.github.com/repos/" + repo + "/releases/tags/v1.5.12", { force: true }).then(function (x) {
      var a = validHubRelease(x); if (!a) throw 0;
      var sha = a.digest.slice(7);
      hubDl.href = a.browser_download_url; hubDl.removeAttribute("aria-disabled"); hubDl.textContent = "Download v1.5.12 APK";
      hubMeta.textContent = "v1.5.12 · 4.3 MB · SHA-256: " + sha;
      setSha(sha);
    }).catch(function () {
      hubDl.style.display = "none";
      hubMeta.style.display = "none";
    });
    renderSwitcher();
    return;
  }

  var weekly = document.createElement("section");
  weekly.setAttribute("aria-label", "Weekly security commitment");
  var weeklyTitle = document.createElement("h2");
  weeklyTitle.textContent = "Weekly security commitment";
  var weeklyPromise = document.createElement("p");
  weeklyPromise.textContent = "Netra Ecosystem will provide a weekly security patch on Saturday or Sunday.";
  var weeklyStatus = document.createElement("p");
  weeklyStatus.className = "sub";
  weeklyStatus.textContent = "This is a release commitment, not a claim that every app has already received this week's patch.";
  weekly.append(weeklyTitle, weeklyPromise, weeklyStatus);
  m.appendChild(weekly);

  var KEY = "dl-" + code;
  var dl = document.getElementById("dl"), meta = document.getElementById("meta"), cnt = document.getElementById("count");
  var url = dl.href;
  var op = document.getElementById("open");
  if (op && /Android/i.test(navigator.userAgent)) op.hidden = false;

  function showCount() {
    NetraCounter.get(KEY).then(function (v) {
      cnt.textContent = typeof v === "number" ? "Downloads counted on this page: " + v.toLocaleString() : "";
    });
  }

  if (!repo && latestUrl) {
    fetchJSON(latestUrl, { ttlMs: 300000 }).then(function (x) {
      if (!x) throw 0;
      var parts = [];
      if (typeof x.tag === "string" && x.tag) parts.push(x.tag);
      if (Number.isFinite(x.size) && x.size > 0) parts.push((x.size / 1048576).toFixed(1) + " MB");
      var sha = typeof x.sha256 === "string" ? x.sha256 : "";
      parts.push("SHA-256: " + (/^[0-9a-f]{64}$/.test(sha) ? sha : "Unavailable"));
      setSha(sha);
      meta.textContent = parts.length ? parts.join(" · ") : "Version details Unavailable right now. The button still downloads the latest APK.";
    }).catch(function () {
      meta.textContent = "Version details Unavailable right now. The button still downloads the latest APK.";
    });
  } else {
    fetchJSON("https://api.github.com/repos/" + repo + "/releases/latest").then(function (x) {
      if (!x) throw 0;
      var al = (x.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); });
      var a = al.filter(function (y) { return y.name !== "app-release.apk"; })[0] || al[0];
      if (!a) { meta.textContent = "Version details Unavailable right now. The button still downloads the latest APK."; return; }
      if (/^https:\/\/github\.com\/prayagi-store-and-services\//.test(a.browser_download_url)) { url = a.browser_download_url; dl.href = url; }
      var sha = (a.digest || "").replace(/^sha256:/, "");
      setSha(sha);
      meta.textContent = x.tag_name + " · " + (a.size / 1048576).toFixed(1) + " MB · SHA-256: " + (/^[0-9a-f]{64}$/.test(sha) ? sha : "Unavailable");
    }).catch(function () {
      meta.textContent = "Version details Unavailable right now. The button still downloads the latest APK.";
      if (repo !== "prayagi-store-and-services/netra-eco-app" || typeof NetraVerifiedRelease !== "function") return;
      fetchJSON("../../data/eco-release-verified.json", { force: true }).then(function (raw) {
        var x = NetraVerifiedRelease(raw, Date.now()); if (!x) return;
        url = x.apk; dl.href = url; dl.textContent = "Download " + x.tag + " APK";
        setSha(x.sha256);
        meta.textContent = "Last verified release: " + x.tag + " · " + (x.size / 1048576).toFixed(1) + " MB · SHA-256: " + x.sha256 + ". Verified " + x.verifiedAt + ". Newest version check unavailable.";
        setTimeout(function () { url = "https://github.com/prayagi-store-and-services/netra-eco-app/releases/latest/download/app-release.apk"; dl.href = url; dl.textContent = "Download APK"; meta.textContent = "Version details Unavailable right now. The button still downloads the latest APK."; }, Math.max(1, Date.parse(x.verifiedAt) + 86400000 - Date.now()));
      }).catch(function () {});
    });
  }

  dl.addEventListener("click", function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    var go = function () { var d = go; go = function () {}; window.location.href = url; };
    try { NetraCounter.hit(KEY).then(function () { setTimeout(showCount, 300); }); } catch (x) {}
    setTimeout(go, 700);
  });
  showCount();

  function renderSwitcher() {
    var mount = document.getElementById("app-switcher");
    if (!mount) return;
    fetchJSON("../../projects.json", { ttlMs: 300000 }).then(function (d) {
      if (!d || !Array.isArray(d.projects)) return;
      var grid = document.createElement("div");
      grid.className = "app-switcher-grid";
      d.projects.forEach(function (p) {
        if (!p || !p.code) return;
        var a = document.createElement("a");
        a.className = "switcher-card" + (p.code === code ? " is-current" : "");
        a.href = "../" + p.code + "/";
        var title = document.createElement("strong");
        title.textContent = p.name;
        var sub = document.createElement("span");
        sub.textContent = p.code === code ? "Viewing now" : (p.type || "Netra app");
        a.append(title, sub);
        grid.appendChild(a);
      });
      mount.textContent = "";
      mount.appendChild(grid);
    });
  }
  renderSwitcher();
})();

/* Community and support loads only our own static script, no social SDK. */
(function () { var s = document.createElement('script'); s.src = '../../community.js'; s.defer = true; document.head.appendChild(s); })();
