// FlowVerse Same-Origin localStorage Namespace Isolator (v9.0.0)
// Must load synchronously as the first script in <head> for /build/, /stock/, /restaurant/.
// Scopes ONLY module-owned keys (sb:*, sf:*, rf_*) so Firebase Auth & FlowVerse SSO keys stay shared.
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
          // Leave other module's namespaced key prefixed so startsWith("sb:") ignores it
          return raw;
        }
      }
      return raw;
    };

    window.__fvStorageScoped = ns;
  } catch (err) {
    console.warn("[FlowVerse Storage Scope]", err);
  }
})();
