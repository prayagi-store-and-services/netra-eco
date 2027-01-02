/* Netra Ecosystem app page. Shows the newest release of one app and counts downloads started here.
   Counter: our own Firestore counter (counter.js), key dl-<code>. Anonymous: no cookies, no personal data.
   Uses shared window.NetraGH deduplication/cache when available. */
(function () {
  "use strict";
  var m = document.getElementById("app"); if (!m) return;
  var code = m.getAttribute("data-code"), repo = m.getAttribute("data-repo") || "";
  var dlOverride = m.getAttribute("data-download") || "", latestUrl = m.getAttribute("data-latest") || "";
  var appName = m.getAttribute("data-name") || code;
  if (!/^[a-z0-9]{2,12}$/.test(code)) return;
  if (repo && !/^prayagi-store-and-services\/[A-Za-z0-9._-]+$/.test(repo)) return;
  if (!repo && !dlOverride) return;

  function fetchJSON(url, opts) {
    if (window.NetraGH && typeof window.NetraGH.getJSON === "function") return window.NetraGH.getJSON(url, opts);
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  // Download integrity: the site only offers a file the repo can vouch for.
  // data/download-integrity.json is generated from the bytes this site serves, and a served
  // file whose SHA-256 does not match its release record is blocked, never offered.
  function loadIntegrity() {
    return fetchJSON("../../data/download-integrity.json", { ttlMs: 300000 }).then(function (d) {
      return d && d.schema === 1 ? d : null;
    });
  }
  function pauseDownload(button, box, message) {
    if (button) { button.removeAttribute("href"); button.setAttribute("aria-disabled", "true"); button.textContent = "Download paused"; }
    if (box) box.textContent = message;
    currentSha = "";
    if (copyBtn) copyBtn.hidden = true;
  }

  // Records this site hosts itself (charge, guardian) are checked before anything is shown:
  // a release tag, a real SHA-256, a sane size and, where the record names them, the exact
  // release and download URLs on that app's own release host. A record that fails is not used.
  function validRecord(x, code) {
    if (!x || typeof x !== "object") return null;
    var tag = String(x.tag || "");
    if (!/^v\d+\.\d+\.\d+$/.test(tag)) return null;
    if (!/^[0-9a-f]{64}$/i.test(String(x.sha256 || ""))) return null;
    if (x.size != null && (!Number.isFinite(x.size) || x.size < 1024 || x.size > 209715200)) return null;
    if (x.publishedAt != null && isNaN(Date.parse(x.publishedAt))) return null;
    if (code === "guardian") {
      var base = "https://github.com/prayagideepak-collab/Netra-Battery-Guardian/releases/";
      if (String(x.releaseUrl || "") !== base + "tag/" + tag) return null;
      if (String(x.download || "").indexOf(base + "download/" + tag + "/") !== 0) return null;
      if (!/\.apk$/i.test(String(x.download || ""))) return null;
    }
    return x;
  }

  // The icon URL comes from this page's own markup, so it is still checked before it is used:
  // a path on this site, or this site's own Pages host, is loaded; any other host or scheme
  // (another domain, http:, data:, javascript:, //host) is skipped instead of fetched.
  function safeIconUrl(value) {
    var raw = String(value || "").trim();
    if (!raw || /[\s\\]/.test(raw)) return "";
    if (raw.slice(0, 2) === "//") return "";
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
      return /^https:\/\/prayagi-store-and-services\.github\.io\//i.test(raw) ? raw : "";
    }
    return raw.charAt(0) === "/" || raw.charAt(0) === "." ? raw : "";
  }

  // The icon comes from the site's own catalog (projects.json) by app code, not from a markup
  // attribute, and it still passes safeIconUrl(). If the catalog or the icon is missing the
  // initials already in the markup stay visible, so the layout never collapses.
  function iconFromCatalog(catalog, code) {
    if (!catalog || !Array.isArray(catalog.projects)) return "";
    for (var i = 0; i < catalog.projects.length; i++) {
      var project = catalog.projects[i];
      if (project && project.code === code) return safeIconUrl(project.icon || "");
    }
    return "";
  }

  var iconWrap = m.querySelector(".app-icon");
  if (iconWrap) {
    fetchJSON("../../projects.json", { ttlMs: 600000 }).then(function (catalog) {
      var iconUrl = iconFromCatalog(catalog, code);
      if (!iconUrl) return;
      var img = document.createElement("img");
      img.src = iconUrl;
      img.alt = appName + " icon";
      img.referrerPolicy = "no-referrer";
      img.addEventListener("load", function () { iconWrap.classList.add("has-img"); });
      img.addEventListener("error", function () { img.remove(); });
      iconWrap.appendChild(img);
    });
  }

  // Security and permissions: built only from data/apk-analysis.json, which scripts/apk-analyze.py
  // writes by reading the AndroidManifest.xml out of each release APK. A file nobody analysed shows
  // NOT SCANNED; a permission with no plain-language entry says so instead of guessing.
  function renderSecurity() {
    var host = document.getElementById("app");
    if (!host) return;
    Promise.all([
      fetchJSON("../../data/apk-analysis.json", { ttlMs: 600000 }),
      fetchJSON("../../data/permission-meanings.json", { ttlMs: 600000 })
    ]).then(function (res) {
      var data = res[0], meanings = res[1];
      if (!data || data.schema !== 1 || !data.apps) return;
      var entry = data.apps[code];
      var section = document.createElement("section");
      section.setAttribute("aria-labelledby", "security-heading");
      var h = document.createElement("h2"); h.id = "security-heading"; h.textContent = "Security and permissions";
      section.appendChild(h);
      if (!entry || !entry.analysis) {
        var none = document.createElement("p"); none.className = "sub";
        none.textContent = "No analysis is available for this release yet. Nothing here is marked safe or verified.";
        section.appendChild(none);
        host.appendChild(section);
        return;
      }
      var a = entry.analysis;
      var rows = [
        ["Release analysed", entry.tag + (entry.releaseUrl ? "" : " (this site's copy)")],
        ["Package", a.package || "Unavailable"],
        ["Version", (a.versionName || "Unavailable") + " (versionCode " + (a.versionCode == null ? "Unavailable" : a.versionCode) + ")"],
        ["APK SHA-256", a.sha256],
        ["Checksum matches the published release", entry.digestMatchesRelease ? "Yes" : "No"],
        ["Minimum Android", a.minSdk == null ? "Unavailable" : "Android " + a.minSdk],
        ["Debug build", a.debuggable ? "Yes" : "No"],
        ["Backup allowed", a.allowBackup ? "Yes" : "No"],
        ["Components open to other apps", String(a.exportedComponents)],
        ["Malware or code scan", "NOT SCANNED"]
      ];
      var dl = document.createElement("dl");
      rows.forEach(function (r) {
        var dt = document.createElement("dt"); dt.textContent = r[0];
        var dd = document.createElement("dd"); dd.textContent = r[1];
        dl.appendChild(dt); dl.appendChild(dd);
      });
      section.appendChild(dl);
      if (entry.note) { var note = document.createElement("p"); note.className = "sub"; note.textContent = entry.note; section.appendChild(note); }

      var perms = a.permissions || [];
      var ph = document.createElement("h3"); ph.textContent = "Permissions this release declares (" + perms.length + ")";
      section.appendChild(ph);
      var list = document.createElement("ul");
      list.className = "perm-list";
      perms.forEach(function (name) {
        var info = (meanings && meanings.permissions && meanings.permissions[name]) || null;
        if (!info && meanings && meanings.permissionGroups) {
          Object.keys(meanings.permissionGroups).forEach(function (k) {
            if (!info && k.indexOf("*.") === 0 && name.slice(-k.length + 1) === k.slice(1)) info = meanings.permissionGroups[k];
          });
        }
        var li = document.createElement("li");
        var b = document.createElement("b"); b.textContent = info ? info.title : name;
        li.appendChild(b);
        var meta = document.createElement("span"); meta.className = "sub";
        meta.textContent = " - " + (info ? info.protection : "protection level unavailable") + " - " + (info ? info.category : "category unavailable");
        li.appendChild(meta);
        var p = document.createElement("div");
        p.textContent = info ? info.meaning : "No plain-language explanation has been written for this permission yet.";
        li.appendChild(p);
        var opt = document.createElement("div"); opt.className = "sub";
        opt.textContent = "Required or optional in this app: UNKNOWN on this page.";
        li.appendChild(opt);
        list.appendChild(li);
      });
      section.appendChild(list);
      var foot = document.createElement("p"); foot.className = "sub";
      foot.textContent = "Read from the APK's own manifest. Whether Android grants a permission, and what you allow after installing, is your choice in the system settings. No malware or code scan was run, so nothing here says a file is safe.";
      section.appendChild(foot);
      host.appendChild(section);
    }).catch(function () {});
  }
  renderSecurity();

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

  // Human Safety has no latest/history fallback. The approved tag, size and digest come from
  // data/download-integrity.json, so this page and the home card cannot pin different versions.
  if (repo === "prayagi-store-and-services/netra-hub") {
    var hubDl = document.getElementById("dl"), hubMeta = document.getElementById("meta");
    pauseDownload(hubDl, hubMeta, "Checking the approved release. The download stays paused if verification fails.");
    loadIntegrity().then(function (d) {
      var pin = d && d.pins && d.pins["netra-hub"];
      if (!pin) throw 0;
      return fetchJSON("https://api.github.com/repos/" + repo + "/releases/tags/" + encodeURIComponent(pin.tag), { force: true }).then(function (x) {
        if (!x || x.tag_name !== pin.tag || x.draft || x.prerelease || !x.published_at || isNaN(Date.parse(x.published_at))) throw 0;
        var a = (x.assets || []).filter(function (y) {
          return y.name === pin.asset && y.state === "uploaded" && y.size === pin.size && y.digest === pin.digest && y.browser_download_url === pin.url;
        })[0];
        if (!a) throw 0;
        var sha = a.digest.slice(7);
        hubDl.href = a.browser_download_url; hubDl.removeAttribute("aria-disabled");
        hubDl.textContent = "Download " + pin.tag + " APK";
        hubMeta.textContent = pin.tag + " · " + (a.size / 1048576).toFixed(1) + " MB · SHA-256: " + sha;
        setSha(sha);
      });
    }).catch(function () {
      pauseDownload(hubDl, hubMeta, "The approved release could not be verified right now, so the download stays paused. Nothing is offered in its place.");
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
    loadIntegrity().then(function (intg) {
      var served = intg && intg.served && intg.served[code];
      if (served && served.status === "blocked") {
        pauseDownload(dl, meta, served.reason || "Download paused: the file on this site could not be verified against its published SHA-256.");
        return null;
      }
      return fetchJSON(latestUrl, { ttlMs: 300000 }).then(function (x) {
      if (!validRecord(x, code)) throw 0;
      var parts = [];
      if (typeof x.tag === "string" && x.tag) parts.push(x.tag);
      if (Number.isFinite(x.size) && x.size > 0) parts.push((x.size / 1048576).toFixed(1) + " MB");
      var sha = typeof x.sha256 === "string" ? x.sha256 : "";
      if (!/^[0-9a-f]{64}$/i.test(sha)) {
        pauseDownload(dl, meta, "This release record publishes no SHA-256, so the download stays paused until a checksum can be verified.");
        return;
      }
      parts.push("SHA-256: " + sha);
      setSha(sha);
      meta.textContent = parts.join(" · ");
      });
    }).catch(function () {
      pauseDownload(dl, meta, "Release details could not be read, so the download stays paused until the published release can be verified.");
    });
  } else {
    fetchJSON("https://api.github.com/repos/" + repo + "/releases/latest").then(function (x) {
      if (!x) throw 0;
      var al = (x.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); });
      var a = al.filter(function (y) { return y.name !== "app-release.apk"; })[0] || al[0];
      if (!a) { pauseDownload(dl, meta, "This release has no APK asset to verify, so the download stays paused."); return; }
      if (!/^https:\/\/github\.com\/prayagi-store-and-services\//.test(a.browser_download_url)) { pauseDownload(dl, meta, "The APK link is not on the Netra release host, so the download stays paused."); return; }
      var sha = (a.digest || "").replace(/^sha256:/, "");
      if (!/^[0-9a-f]{64}$/i.test(sha)) { pauseDownload(dl, meta, "This release publishes no SHA-256, so the download stays paused until a checksum can be verified."); return; }
      url = a.browser_download_url; dl.href = url;
      setSha(sha);
      meta.textContent = x.tag_name + " · " + (a.size / 1048576).toFixed(1) + " MB · SHA-256: " + sha;
    }).catch(function () {
      if (repo !== "prayagi-store-and-services/netra-eco-app" || typeof NetraVerifiedRelease !== "function") {
        pauseDownload(dl, meta, "The published release could not be verified right now, so the download stays paused. Nothing is offered in its place.");
        return;
      }
      fetchJSON("../../data/eco-release-verified.json", { force: true }).then(function (raw) {
        var x = NetraVerifiedRelease(raw, Date.now()); if (!x) return;
        url = x.apk; dl.href = url; dl.textContent = "Download " + x.tag + " APK";
        setSha(x.sha256);
        meta.textContent = "Last verified release: " + x.tag + " · " + (x.size / 1048576).toFixed(1) + " MB · SHA-256: " + x.sha256 + ". Verified " + x.verifiedAt + ". Newest version check unavailable.";
        setTimeout(function () { pauseDownload(dl, meta, "The verified record for this release is more than a day old, so the download stays paused until the current release can be verified."); }, Math.max(1, Date.parse(x.verifiedAt) + 86400000 - Date.now()));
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
