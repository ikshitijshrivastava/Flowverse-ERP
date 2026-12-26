// FlowVerse Same-Origin localStorage Namespace Isolator (v11.0.0)
// Loads synchronously as the first script in <head> for /build/, /stock/, /restaurant/.
// Scopes module-owned keys (sb:*, sf:*, rf_*) AND isolates localStorage.clear()
// so clearing data in one module never wipes another module or FlowVerse SSO state.
(function initFlowVerseStorageScope() {
  if (typeof window === "undefined" || !window.localStorage || window.__fvStorageScoped) return;

  var scriptEl = document.currentScript || document.querySelector('script[src*="flowverse-storage-scope.js"]');
  var ns = "";
  try {
    if (scriptEl && scriptEl.src) {
      ns = new URL(scriptEl.src, window.location.origin).searchParams.get("ns") || "";
    }
  } catch (e) {
    ns = "";
  }
  if (!ns && scriptEl) {
    ns = scriptEl.getAttribute("data-ns") || "";
  }
  ns = String(ns || "").trim().toLowerCase();
  if (!ns) return;

  var NS_PREFIX = "fv_ns_" + ns + "::";
  var OTHER_NS_RE = /^fv_ns_[a-z0-9_-]+::/;

  function shouldScopeKey(key) {
    if (typeof key !== "string" || !key) return false;
    if (key.indexOf("fv_") === 0 || key.indexOf("firebase:") === 0 || key.indexOf("distflow_") === 0) {
      return false;
    }
    if (ns === "build" || ns === "stock") {
      return key.indexOf("sb:") === 0 || key.indexOf("sf:") === 0;
    }
    if (ns === "restaurant") {
      return key.indexOf("rf_") === 0;
    }
    return false;
  }

  try {
    var proto = window.Storage && window.Storage.prototype;
    if (!proto) return;

    var origGet = proto.getItem;
    var origSet = proto.setItem;
    var origRemove = proto.removeItem;
    var origKey = proto.key;
    var origClear = proto.clear;

    proto.getItem = function (k) {
      if (this === window.localStorage && shouldScopeKey(k)) {
        return origGet.call(this, NS_PREFIX + k);
      }
      return origGet.call(this, k);
    };

    proto.setItem = function (k, v) {
      if (this === window.localStorage && shouldScopeKey(k)) {
        return origSet.call(this, NS_PREFIX + k, v);
      }
      return origSet.call(this, k, v);
    };

    proto.removeItem = function (k) {
      if (this === window.localStorage && shouldScopeKey(k)) {
        return origRemove.call(this, NS_PREFIX + k);
      }
      return origRemove.call(this, k);
    };

    proto.key = function (index) {
      var raw = origKey.call(this, index);
      if (this === window.localStorage && typeof raw === "string") {
        if (raw.indexOf(NS_PREFIX) === 0) {
          return raw.slice(NS_PREFIX.length);
        }
        if (OTHER_NS_RE.test(raw)) {
          return raw;
        }
      }
      return raw;
    };

    proto.clear = function () {
      if (this === window.localStorage) {
        var toDelete = [];
        for (var i = 0; i < this.length; i++) {
          var raw = origKey.call(this, i);
          if (typeof raw === "string" && raw.indexOf(NS_PREFIX) === 0) {
            toDelete.push(raw);
          }
        }
        for (var j = 0; j < toDelete.length; j++) {
          origRemove.call(this, toDelete[j]);
        }
        return;
      }
      return origClear.call(this);
    };

    window.__fvStorageScoped = ns;
  } catch (err) {
    console.warn("[FlowVerse Storage Scope]", err);
  }
})();
