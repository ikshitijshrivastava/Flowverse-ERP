// FlowVerse RestaurantFlow Public Table QR Guest Ordering Client (v17.0.0)
// ZERO Firebase Auth anonymous sign-in calls — never clobbers staff/owner SSO sessions!
// Uses restaurant-scoped public_info/profile + public_menu and token-verified qr_orders create.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  addDoc,
  collection,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import { FLOWVERSE_FIREBASE_CONFIG, escapeHtml, formatInr } from "/firebase-config.js";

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
let menu = [];
let cart = []; // { dishId, name, price, qty, station, diet }
let activeCat = "ALL";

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
              : `<button type="button" class="btn btn-brand btn-sm btn-full" data-qm-add="${escapeHtml(m.id)}">+ Add to Order</button>`
          }
        </div>`;
    })
    .join("");

  grid.querySelectorAll("[data-qm-add]").forEach((b) => {
    b.addEventListener("click", () => {
      const m = menu.find((x) => x.id === b.getAttribute("data-qm-add"));
      if (!m) return;
      cart.push({ dishId: m.id, name: m.name, price: Number(m.price || 0), qty: 1, station: m.station || "Main Kitchen", diet: m.diet || "VEG" });
      renderMenu();
      renderCart();
    });
  });

  grid.querySelectorAll("[data-qm-inc]").forEach((b) => {
    b.addEventListener("click", () => {
      const c = cart.find((x) => x.dishId === b.getAttribute("data-qm-inc"));
      if (c) c.qty += 1;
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
  $("qm-btn-submit").disabled = count === 0 || restProfile?.qrOrderingEnabled === false;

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

$("qm-form-order")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!cart.length || !restId || !tableNo || !qrToken) return;
  const btn = $("qm-btn-submit");
  btn.disabled = true;
  btn.textContent = "Sending to kitchen...";

  const note = ($("qm-guest-note")?.value || "").trim();
  const payload = {
    tableNo,
    qrToken,
    status: "NEW",
    guestName: ($("qm-guest-name")?.value || "").trim(),
    guestPhone: ($("qm-guest-phone")?.value || "").trim(),
    items: cart.map((c) => ({
      dishId: c.dishId,
      name: c.name,
      price: c.price,
      qty: c.qty,
      station: c.station,
      note
    })),
    createdAtMs: Date.now(),
    createdAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "rf_restaurants", restId, "qr_orders"), payload);
    const totalQty = cart.reduce((s, i) => s + i.qty, 0);
    cart = [];
    $("qm-form-order").reset();
    hide("qm-cart-panel");
    $("qm-success-msg").textContent = `${totalQty} item(s) sent for Table ${tableNo}. Our kitchen staff will accept & begin preparing right away!`;
    show("qm-success-panel");
    renderMenu();
    renderCart();
  } catch (err) {
    flash("Could not send order (" + (err.code || err.message) + "). Please ask your server — this table QR may have been rotated.", "error");
    btn.disabled = false;
    btn.textContent = "🚀 Send Order to Kitchen";
  }
});

$("qm-btn-order-more")?.addEventListener("click", () => {
  hide("qm-success-panel");
  show("qm-cart-panel");
  $("qm-btn-submit").textContent = "🚀 Send Order to Kitchen";
  renderCart();
});

async function bootQrMenu() {
  if (!restId || !tableNo || !qrToken) {
    hide("qm-loading");
    flash("Invalid Table QR link. Please scan the official QR tent card placed on your restaurant table.", "error");
    return;
  }

  $("qm-table-pill").textContent = `TABLE ${tableNo}`;

  try {
    const [profSnap, menuSnap] = await Promise.all([
      getDoc(doc(db, "rf_restaurants", restId, "public_info", "profile")),
      getDocs(collection(db, "rf_restaurants", restId, "public_menu"))
    ]);

    if (!profSnap.exists()) {
      hide("qm-loading");
      flash("Restaurant menu is not published yet. Please inform restaurant staff.", "warn");
      return;
    }

    restProfile = profSnap.data();
    $("qm-rest-name").textContent = restProfile.name || "Restaurant Menu";
    $("qm-rest-sub").textContent = [
      restProfile.address || "",
      restProfile.fssai ? `FSSAI: ${restProfile.fssai}` : "",
      Number(restProfile.gstRate || 0) > 0 ? `Prices excl. ${restProfile.gstRate}% GST` : ""
    ]
      .filter(Boolean)
      .join(" · ");

    if (restProfile.qrToken && restProfile.qrToken !== qrToken) {
      restProfile.qrOrderingEnabled = false;
      flash("This Table QR code has been rotated by the restaurant. Please scan the latest QR card or call your server to order.", "warn");
    } else if (restProfile.qrOrderingEnabled === false) {
      flash("Digital self-ordering is currently paused by the restaurant. Browse the menu below and call your server to order.", "warn");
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

bootQrMenu();
