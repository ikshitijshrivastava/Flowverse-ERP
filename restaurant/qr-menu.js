// FlowVerse RestaurantFlow Public Table QR Guest Ordering Client (v25.0.0)
// ZERO Firebase Auth anonymous sign-in calls — never clobbers staff/owner SSO sessions!
// Security:
//   - Zero secret tokens in public_info/profile!
//   - Direct getDoc on non-listable `qr_tokens/{qrToken}` verifies per-table token authority.
//   - Deterministic idempotency order ID prevents accidental duplicate orders.
//   - Live menuVersion & authoritative price validation before submit.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { FLOWVERSE_FIREBASE_CONFIG, escapeHtml, formatInr } from "/firebase-config.js";
import { buildDeterministicQrOrderId, resolveAuthoritativeOrderItems } from "/restaurant/gst-engine.js";

const app = getApps().length ? getApp() : initializeApp(FLOWVERSE_FIREBASE_CONFIG);
const db = getFirestore(app);

const params = new URLSearchParams(window.location.search);
const restId = (params.get("rest") || "").trim();
const tableNo = (params.get("table") || "").trim().toUpperCase();
const qrToken = (params.get("token") || "").trim();

const $ = (id) => document.getElementById(id);
const show = (id) => $(id)?.classList.remove("hidden");
const hide = (id) => $(id)?.classList.add("hidden");

let restProfile = null;
let tokenValid = false;
let menu = [];
let cart = [];
let activeCat = "ALL";
let isSubmitting = false;

function flash(msg, type = "info") {
  const el = $("qm-alert");
  if (!el) return;
  el.className = `rf-alert rf-alert-${type}`;
  el.textContent = msg;
  show("qm-alert");
}

function renderMenu() {
  const cats = ["ALL", ...new Set(menu.map((m) => m.category || "General"))];
  $("qm-cats").innerHTML = cats
    .map((c) => `<button type="button" class="rf-tab ${activeCat === c ? "active" : ""}" data-qm-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
    .join("");
  $("qm-cats").querySelectorAll("[data-qm-cat]").forEach((b) => {
    b.addEventListener("click", () => {
      activeCat = b.getAttribute("data-qm-cat");
      renderMenu();
    });
  });

  const q = ($("qm-search")?.value || "").trim().toLowerCase();
  const vegOnly = Boolean($("qm-veg-only")?.checked);
  const filtered = menu.filter((m) => {
    if (m.available === false) return false;
    if (activeCat !== "ALL" && (m.category || "General") !== activeCat) return false;
    if (vegOnly && (m.diet || "VEG") !== "VEG") return false;
    if (!q) return true;
    return `${m.name || ""} ${m.category || ""} ${m.desc || ""}`.toLowerCase().includes(q);
  });

  const grid = $("qm-menu-grid");
  if (!filtered.length) {
    grid.innerHTML = '<div class="rf-panel" style="grid-column:1/-1;"><p class="small-muted">No dishes available for this filter.</p></div>';
    return;
  }

  grid.innerHTML = filtered
    .map((m) => {
      const inCart = cart.find((c) => c.dishId === m.id);
      const dietEmoji = m.diet === "NONVEG" ? "🔴" : m.diet === "EGG" ? "🟡" : "🟢";
      return `
        <div class="dish-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span>${dietEmoji}</span>
              <span class="small-muted" style="font-size:10px;">${escapeHtml(m.category || "")}</span>
            </div>
            <strong style="display:block;margin-top:5px;font-size:14px;">${escapeHtml(m.name)}</strong>
            ${m.desc ? `<div class="small-muted" style="font-size:11px;margin-top:2px;">${escapeHtml(m.desc)}</div>` : ""}
            <div style="font-weight:800;color:#be123c;margin-top:5px;">${formatInr(m.price)}</div>
          </div>
          ${
            inCart
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                   <button type="button" class="btn btn-outline btn-sm" data-qm-dec="${escapeHtml(m.id)}">−</button>
                   <strong>${inCart.qty}</strong>
                   <button type="button" class="btn btn-brand btn-sm" data-qm-inc="${escapeHtml(m.id)}">+</button>
                 </div>`
              : `<button type="button" class="btn btn-brand btn-sm btn-full" data-qm-add="${escapeHtml(m.id)}" ${!tokenValid || restProfile?.qrOrderingEnabled === false ? "disabled" : ""}>+ Add to Order</button>`
          }
        </div>`;
    })
    .join("");

  grid.querySelectorAll("[data-qm-add]").forEach((b) => {
    b.addEventListener("click", () => {
      const m = menu.find((x) => x.id === b.getAttribute("data-qm-add"));
      if (!m || m.available === false) return;
      if (cart.length >= 25) {
        flash("Maximum 25 distinct dishes per order submission.", "warn");
        return;
      }
      cart.push({ dishId: m.id, name: m.name, price: Number(m.price || 0), qty: 1, station: m.station || "Main Kitchen", diet: m.diet || "VEG" });
      renderMenu();
      renderCart();
    });
  });

  grid.querySelectorAll("[data-qm-inc]").forEach((b) => {
    b.addEventListener("click", () => {
      const c = cart.find((x) => x.dishId === b.getAttribute("data-qm-inc"));
      if (c && c.qty < 20) c.qty += 1;
      else if (c) flash("Maximum quantity per item is 20.", "warn");
      renderMenu();
      renderCart();
    });
  });

  grid.querySelectorAll("[data-qm-dec]").forEach((b) => {
    b.addEventListener("click", () => {
      const id = b.getAttribute("data-qm-dec");
      const idx = cart.findIndex((x) => x.dishId === id);
      if (idx >= 0) {
        cart[idx].qty -= 1;
        if (cart[idx].qty <= 0) cart.splice(idx, 1);
      }
      renderMenu();
      renderCart();
    });
  });
}

function renderCart() {
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  $("qm-cart-title").textContent = `🛒 Your Table ${tableNo} Order (${count} item${count === 1 ? "" : "s"})`;
  $("qm-cart-total").textContent = formatInr(total);
  $("qm-btn-submit").disabled = isSubmitting || count === 0 || !tokenValid || restProfile?.qrOrderingEnabled === false;

  const listEl = $("qm-cart-list");
  if (!cart.length) {
    listEl.innerHTML = '<p class="small-muted">Tap "+ Add to Order" on dishes above.</p>';
  } else {
    listEl.innerHTML = cart
      .map(
        (i) => `
        <div class="row-card" style="padding:8px 10px;">
          <span><strong>${escapeHtml(i.name)}</strong> × ${i.qty}</span>
          <strong>${formatInr(i.price * i.qty)}</strong>
        </div>`
      )
      .join("");
  }
}

$("qm-search")?.addEventListener("input", renderMenu);
$("qm-veg-only")?.addEventListener("change", renderMenu);
$("qm-btn-refresh")?.addEventListener("click", () => bootQrMenu(true));

$("qm-form-order")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isSubmitting || !cart.length || !restId || !tableNo || !qrToken || !tokenValid) return;

  isSubmitting = true;
  const btn = $("qm-btn-submit");
  btn.disabled = true;
  btn.textContent = "Verifying live menu & sending...";

  try {
    // 1. Refresh authoritative menu & check for menuVersion or availability drift before submitting!
    const [liveProfSnap, liveMenuSnap] = await Promise.all([
      getDoc(doc(db, "rf_restaurants", restId, "public_info", "profile")),
      getDocs(collection(db, "rf_restaurants", restId, "public_menu"))
    ]);
    if (!liveProfSnap.exists() || liveProfSnap.data()?.qrOrderingEnabled === false) {
      throw new Error("Digital table ordering is currently paused by the restaurant.");
    }
    const liveMenu = liveMenuSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const note = ($("qm-guest-note")?.value || "").trim().slice(0, 120);
    const verified = resolveAuthoritativeOrderItems(
      cart.map((c) => ({ ...c, note })),
      liveMenu
    );
    if (!verified.valid) {
      menu = liveMenu.sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || ""));
      cart = cart.filter((c) => liveMenu.some((m) => m.id === c.dishId && m.available !== false));
      renderMenu();
      renderCart();
      throw new Error(verified.error + " Menu refreshed — please review your cart.");
    }
    if (verified.priceMismatchDetected) {
      menu = liveMenu;
      cart = verified.items.map((x) => ({ ...x }));
      renderMenu();
      renderCart();
      throw new Error("Menu prices were just updated by the restaurant. Cart refreshed with latest prices — tap Send Order again to confirm.");
    }

    // 2. Deterministic idempotency order ID (stops duplicate orders on double-tap or flaky retries!)
    const idempOrderId = buildDeterministicQrOrderId(tableNo, verified.items);
    const payload = {
      idempotencyKey: idempOrderId,
      tableNo,
      qrToken,
      status: "NEW",
      guestName: ($("qm-guest-name")?.value || "").trim().slice(0, 60),
      guestPhone: ($("qm-guest-phone")?.value || "").trim().slice(0, 15),
      items: verified.items,
      itemCount: verified.items.length,
      createdAtMs: Date.now(),
      createdAt: serverTimestamp()
    };

    // Use setDoc with deterministic ID — Firestore `allow create` rejects any duplicate submission cleanly!
    await setDoc(doc(db, "rf_restaurants", restId, "qr_orders", idempOrderId), payload);

    const totalQty = verified.items.reduce((s, i) => s + i.qty, 0);
    cart = [];
    $("qm-form-order").reset();
    hide("qm-cart-panel");
    $("qm-success-msg").textContent = `${totalQty} item(s) verified & sent for Table ${tableNo} (Ref: ${idempOrderId.slice(-8).toUpperCase()}). Our kitchen team will accept & start preparing shortly!`;
    show("qm-success-panel");
    renderMenu();
    renderCart();
  } catch (err) {
    const code = String(err?.code || "").toLowerCase();
    if (code === "permission-denied") {
      flash("Order rejected: either this exact order was already sent within the last 2 minutes, an item just went out of stock, or the Table QR token was rotated. Tap Refresh Menu or ask your server.", "error");
    } else {
      flash(err.message || "Could not send order. Please ask your server.", "error");
    }
  } finally {
    isSubmitting = false;
    btn.textContent = "🚀 Send Order to Kitchen";
    renderCart();
  }
});

$("qm-btn-order-more")?.addEventListener("click", () => {
  hide("qm-success-panel");
  show("qm-cart-panel");
  renderCart();
});

async function bootQrMenu(isRefresh = false) {
  if (!restId || !tableNo || !qrToken) {
    hide("qm-loading");
    flash("Invalid Table QR link. Please scan the official QR tent card placed on your restaurant table.", "error");
    return;
  }

  $("qm-table-pill").textContent = `TABLE ${tableNo}`;

  try {
    const [profSnap, tokSnap, menuSnap] = await Promise.all([
      getDoc(doc(db, "rf_restaurants", restId, "public_info", "profile")),
      getDoc(doc(db, "rf_restaurants", restId, "qr_tokens", qrToken)).catch(() => null),
      getDocs(collection(db, "rf_restaurants", restId, "public_menu"))
    ]);

    if (!profSnap.exists()) {
      hide("qm-loading");
      flash("Restaurant menu is not published yet. Please inform restaurant staff.", "warn");
      return;
    }

    restProfile = profSnap.data();
    const tokData = tokSnap && tokSnap.exists() ? tokSnap.data() : null;
    tokenValid = Boolean(tokData && tokData.active === true && String(tokData.tableNo || "").toUpperCase() === tableNo);

    $("qm-rest-name").textContent = restProfile.name || "Restaurant Menu";
    $("qm-rest-sub").textContent = [
      restProfile.address || "",
      restProfile.fssai ? `FSSAI: ${restProfile.fssai}` : "",
      Number(restProfile.gstRate || 0) > 0 ? `Prices excl. ${restProfile.gstRate}% GST` : ""
    ].filter(Boolean).join(" · ");

    if (!tokenValid) {
      flash("This Table QR code is invalid or has been rotated by the restaurant. Please scan the updated QR card on your table or call your server.", "error");
    } else if (restProfile.qrOrderingEnabled === false) {
      flash("Digital self-ordering is currently paused by the restaurant. Browse the live menu below and call your server.", "warn");
    } else if (isRefresh) {
      flash("Live menu refreshed with latest prices & stock availability.", "ok");
    }

    menu = menuSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.name || "").localeCompare(b.name || ""));

    hide("qm-loading");
    show("qm-app");
    renderMenu();
    renderCart();
  } catch (err) {
    hide("qm-loading");
    flash("Could not load menu: " + (err.message || err.code), "error");
  }
}

bootQrMenu(false);
