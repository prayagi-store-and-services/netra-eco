/* Shared GitHub API & JSON request deduplicator + sessionStorage TTL cache.
   Prevents redundant unauthenticated requests against GitHub's 60 req/hr limit.
   Failed responses are never cached. Private-browsing storage errors are ignored safely. */
(function () {
  "use strict";
  var DEFAULT_TTL = 10 * 60 * 1000; // 10 minutes
  var CACHE_PREFIX = "netra_gh_cache_v1:";
  var inflight = new Map();
  var mem = new Map();

  function cleanUrl(u) {
    return String(u || "").replace(/[?&]t=\d+(?=&|$)/g, "").replace(/\?$/, "");
  }

  function readStorage(key, ttl) {
    var now = Date.now();
    var m = mem.get(key);
    if (m && now - m.t < ttl) return { hit: true, data: m.d };
    try {
      var raw = sessionStorage.getItem(CACHE_PREFIX + key);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.t === "number" && now - parsed.t < ttl && "d" in parsed) {
          mem.set(key, parsed);
          return { hit: true, data: parsed.d };
        }
      }
    } catch (e) {}
    return { hit: false, data: null };
  }

  function writeStorage(key, data) {
    var entry = { t: Date.now(), d: data };
    mem.set(key, entry);
    try {
      sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
    } catch (e) {}
  }

  function getJSON(url, opts) {
    var o = opts || {};
    var ttl = typeof o.ttlMs === "number" ? o.ttlMs : DEFAULT_TTL;
    var key = cleanUrl(url);
    if (!key) return Promise.resolve(null);

    if (!o.force) {
      var cached = readStorage(key, ttl);
      if (cached.hit) return Promise.resolve(cached.data);
    }

    if (inflight.has(key)) return inflight.get(key);

    var fetchOpts = {};
    if (o.headers) fetchOpts.headers = o.headers;
    var p = fetch(url, fetchOpts)
      .then(function (r) {
        if (!r.ok) return null;
        return r.json().then(function (data) {
          writeStorage(key, data);
          return data;
        });
      })
      .catch(function () { return null; })
      .then(function (res) {
        inflight.delete(key);
        return res;
      });

    inflight.set(key, p);
    return p;
  }

  function gh(path, opts) {
    return getJSON("https://api.github.com/" + String(path || "").replace(/^\/+/, ""), opts);
  }

  function clear() {
    mem.clear();
    try {
      for (var i = sessionStorage.length - 1; i >= 0; i--) {
        var k = sessionStorage.key(i);
        if (k && k.indexOf(CACHE_PREFIX) === 0) sessionStorage.removeItem(k);
      }
    } catch (e) {}
  }

  window.NetraGH = { getJSON: getJSON, gh: gh, clear: clear };
})();
