// FlowVerse Same-Origin localStorage Isolator + Anonymous-Auth SSO Shield (v19.0.0)
// Loads synchronously as the FIRST script in <head> for /build/, /stock/, /restaurant/.
// 1. Scopes module-owned localStorage keys (sb:*, sf:*, rf_*) and isolates localStorage.clear().
// 2. Exposes window.__fvSafeSignInAnonymously(authObj, origFn) so child apps like RestaurantFlow
//    NEVER overwrite an active FlowVerse Email/Password SSO session with an anonymous session!
(function initFlowVerseStorageScope() {
  if (typeof window === "undefined") return;

  var SSO_ACTIVE_KEY = "fv_sso_active_uid_v12";
  var LOGOUT_BROADCAST_KEY = "fv_auth_logout_ts_v5";

  // Synchronize child-app signOut() calls with FlowVerse cross-tab SSO logout
  if (typeof window.__fvSafeChildSignOut !== "function") {
    window.__fvSafeChildSignOut = function (authObj, origSignOut) {
      try {
        if (window.localStorage) {
          window.localStorage.removeItem(SSO_ACTIVE_KEY);
          window.localStorage.setItem(LOGOUT_BROADCAST_KEY, String(Date.now()));
        }
      } catch (e) {}
      var p = typeof origSignOut === "function" ? Promise.resolve(origSignOut(authObj)) : Promise.resolve();
      return p.finally(function () {
        try { window.location.href = "/"; } catch (e) {}
      });
    };
  }

  // Safe wrapper for Firebase signInAnonymously() calls inside mounted child apps
  if (typeof window.__fvSafeSignInAnonymously !== "function") {
    window.__fvSafeSignInAnonymously = function (authObj, origSignInAnon) {
      var waitReady =
        authObj && typeof authObj.authStateReady === "function"
          ? authObj.authStateReady().catch(function () {})
          : Promise.resolve();

      return waitReady.then(function () {
        if (authObj && authObj.currentUser && !authObj.currentUser.isAnonymous) {
          return { user: authObj.currentUser };
        }
        var hasFlowverseSso = false;
        try {
          hasFlowverseSso = Boolean(window.localStorage && window.localStorage.getItem(SSO_ACTIVE_KEY));
        } catch (e) {
          hasFlowverseSso = false;
        }
        if (hasFlowverseSso) {
          // Wait briefly for Firebase Auth persistence hydration before ever considering anonymous sign-in
          return new Promise(function (resolve) {
            if (authObj && typeof authObj.onAuthStateChanged === "function") {
              var settled = false;
              var unsub = function () {};
              var timer = setTimeout(function () {
                if (!settled) {
                  settled = true;
                  try { unsub(); } catch (e) {}
                  resolve({ user: (authObj && authObj.currentUser) || null });
                }
              }, 1500);
              try {
                unsub = authObj.onAuthStateChanged(function (u) {
                  if (u && !u.isAnonymous && !settled) {
                    settled = true;
                    clearTimeout(timer);
                    try { unsub(); } catch (e) {}
                    resolve({ user: u });
                  }
                });
              } catch (e) {
                clearTimeout(timer);
                resolve({ user: (authObj && authObj.currentUser) || null });
              }
            } else {
              resolve({ user: (authObj && authObj.currentUser) || null });
            }
          });
        }
        if (typeof origSignInAnon === "function") {
          return origSignInAnon(authObj);
        }
        return { user: null };
      });
    };
  }

  if (!window.localStorage || window.__fvStorageScoped) return;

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
