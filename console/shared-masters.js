// FlowVerse Unified Shared Business Masters & Spark Telemetry Engine (v15.0.0)
// Manages Branches/Godowns, Chart of Parties (Customers & Suppliers), and Shared Items/HSN
// once at the FlowVerse Hub level, syncing automatically to all 5 modules via FlowVerseBridge.
import {
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";
import {
  FLOWVERSE_VERSION,
  GST_RATE_SLABS,
  BRANCH_TYPES,
  MASTER_UNITS,
  LAST_BACKUP_TS_KEY,
  escapeHtml,
  formatInr,
  parseGstinMetadata,
  saveCachedHubMasters,
  loadCachedHubMasters,
  estimateJsonKb
} from "/firebase-config.js";

const TELEMETRY_DEBOUNCE_KEY = "fv_telemetry_ping_v15";

export async function syncHubMastersToCache(db, workspaceUid) {
  if (!db || !workspaceUid) return loadCachedHubMasters(workspaceUid);
  try {
    const [brSnap, ptSnap, itSnap] = await Promise.all([
      getDocs(collection(db, "flowverse_workspaces", workspaceUid, "branches")),
      getDocs(collection(db, "flowverse_workspaces", workspaceUid, "parties")),
      getDocs(collection(db, "flowverse_workspaces", workspaceUid, "items"))
    ]);
    const data = {
      branches: brSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || "")),
      parties: ptSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || "")),
      items: itSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.name || "").localeCompare(b.name || ""))
    };
    saveCachedHubMasters(workspaceUid, data);
  try {
    if (typeof window !== "undefined" && window.FlowVerseRealtime && typeof window.FlowVerseRealtime.emitSyncEvent === "function") {
      window.FlowVerseRealtime.emitSyncEvent("MASTERS_UPDATED", {
        summary: `Shared Masters synced (${data.branches.length}B / ${data.parties.length}P / ${data.items.length}I)`
      });
    }
  } catch {}
    return data;
  } catch (err) {
    console.warn("[FlowVerse Shared Masters] Sync fallback to cache:", err);
    return loadCachedHubMasters(workspaceUid);
  }
}

export async function publishWorkspaceTelemetry(db, opts, force = false) {
  if (!db || !opts?.workspaceUid) return;
  const nowMs = Date.now();
  if (!force) {
    try {
      const last = Number(sessionStorage.getItem(TELEMETRY_DEBOUNCE_KEY) || 0);
      if (last && nowMs - last < 15 * 60 * 1000) return;
    } catch {
      // ignore sessionStorage errors
    }
  }

  const masters = opts.masters || loadCachedHubMasters(opts.workspaceUid);
  const branches = Array.isArray(masters.branches) ? masters.branches : [];
  const parties = Array.isArray(masters.parties) ? masters.parties : [];
  const items = Array.isArray(masters.items) ? masters.items : [];

  const uniqueGstins = new Set();
  if (opts.primaryGstin) uniqueGstins.add(String(opts.primaryGstin).trim().toUpperCase());
  branches.forEach((b) => {
    if (b.active !== false && b.gstin) uniqueGstins.add(String(b.gstin).trim().toUpperCase());
  });

  const activeBranches = branches.filter((b) => b.active !== false).length;
  const totalMasters = branches.length + parties.length + items.length;
  const estStorageKb = Math.max(8, estimateJsonKb(masters) + Number(opts.extraStorageKb || 24));

  // Conservative daily Spark read/write estimator based on active modules & staff count
  const activeModCount = Math.max(1, Number(opts.enabledAppsCount || 1));
  const seatCount = Math.max(1, Number(opts.staffSeatsUsed || 1));
  const estDailyReads = Math.round(seatCount * activeModCount * 140 + totalMasters * 2);
  const estDailyWrites = Math.round(seatCount * activeModCount * 45 + Math.min(200, totalMasters));

  let lastBackupIso = "";
  try {
    const rawTs = localStorage.getItem(LAST_BACKUP_TS_KEY);
    if (rawTs) lastBackupIso = new Date(Number(rawTs)).toISOString();
  } catch {
    // ignore
  }

  const payload = {
    workspaceUid: opts.workspaceUid,
    companyName: opts.companyName || "",
    workspaceMode: opts.workspaceMode || "SIMPLE",
    lastModule: opts.moduleId || "console",
    appVersion: FLOWVERSE_VERSION,
    branchesUsed: activeBranches,
    gstinsUsed: uniqueGstins.size,
    partiesCount: parties.length,
    itemsCount: items.length,
    staffSeatsUsed: seatCount,
    estimatedStorageKb: estStorageKb,
    estimatedDailyReads: estDailyReads,
    estimatedDailyWrites: estDailyWrites,
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  if (lastBackupIso) payload.lastBackupAt = lastBackupIso;

  try {
    await setDoc(doc(db, "flowverse_telemetry", opts.workspaceUid), payload, { merge: true });
    try {
      sessionStorage.setItem(TELEMETRY_DEBOUNCE_KEY, String(nowMs));
    } catch {
      // ignore
    }
  } catch (err) {
    console.warn("[FlowVerse Telemetry]", err);
  }
}

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.join(","), ...rows.map((r) => r.map(esc).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function mountSharedMastersPanel(containerEl, ctx) {
  if (!containerEl || !ctx?.db || !ctx?.workspaceUid) return;
  const { db, workspaceUid, isReadOnly, quotas, companyName, primaryGstin, onFlash, onAuditLog, onMastersSynced } = ctx;

  let activeSub = "branches"; // branches | parties | items
  let searchQuery = "";
  let editingBranchId = "";
  let editingPartyId = "";
  let editingItemId = "";

  containerEl.innerHTML = '<div class="panel"><p class="small-muted">Syncing Shared Business Masters...</p></div>';
  let data = await syncHubMastersToCache(db, workspaceUid);
  onMastersSynced?.(data);

  const maxBranches = Math.max(1, Number(quotas?.maxBranches || 1));
  const maxGstins = Math.max(1, Number(quotas?.maxGstins || 1));

  function countDistinctGstins(excludeBranchId = "") {
    const s = new Set();
    if (primaryGstin) s.add(String(primaryGstin).trim().toUpperCase());
    data.branches.forEach((b) => {
      if (b.id !== excludeBranchId && b.active !== false && b.gstin) {
        s.add(String(b.gstin).trim().toUpperCase());
      }
    });
    return s;
  }

  async function refreshAndRender() {
    data = await syncHubMastersToCache(db, workspaceUid);
    onMastersSynced?.(data);
    render();
  }

  function render() {
    const activeBranches = data.branches.filter((b) => b.active !== false).length;
    const usedGstins = countDistinctGstins().size;
    const roBanner = isReadOnly
      ? `<div class="alert alert-warn" style="margin-bottom:14px;">👁️ <strong>CA / Auditor Read-Only View:</strong> You can search and export Shared Business Masters (CSV), while edits are locked by Firestore Security Rules.</div>`
      : "";

    containerEl.innerHTML = `
      ${roBanner}
      <div class="panel" style="margin-bottom:14px;">
        <div class="panel-header">
          <div>
            <h3>📚 Unified Shared Business Masters (Synced to All 5 Apps)</h3>
            <p class="small-muted" style="margin:4px 0 0;">Enter Branches, Parties, and Items/HSN once here — automatically available across DistributionFlow, RetailFlow, BuildFlow, StockFlow &amp; RestaurantFlow via <code>FlowVerseBridge</code>.</p>
          </div>
          <button type="button" id="sm-btn-sync" class="btn btn-outline btn-sm">↻ Sync Now</button>
        </div>

        <div class="sandbox-kpi-row" style="margin-bottom:12px;">
          <div class="sandbox-kpi" style="background:#eef2ff;border-color:#c7d2fe;">
            <strong style="color:#312e81;">${activeBranches} / ${maxBranches}</strong>
            <span style="color:#4338ca;">Branches / Godowns</span>
          </div>
          <div class="sandbox-kpi" style="background:#ecfdf5;border-color:#a7f3d0;">
            <strong style="color:#065f46;">${usedGstins} / ${maxGstins}</strong>
            <span style="color:#047857;">Active GSTINs</span>
          </div>
          <div class="sandbox-kpi" style="background:#f8fafc;border-color:#cbd5e1;">
            <strong style="color:#0f172a;">${data.parties.length}</strong>
            <span style="color:#475569;">Shared Parties</span>
          </div>
          <div class="sandbox-kpi" style="background:#f8fafc;border-color:#cbd5e1;">
            <strong style="color:#0f172a;">${data.items.length}</strong>
            <span style="color:#475569;">Shared Items / HSN</span>
          </div>
        </div>

        <div class="nav-tabs" style="margin-bottom:0;">
          <button type="button" class="nav-tab ${activeSub === "branches" ? "active" : ""}" data-sm-tab="branches">🏬 Branches &amp; Godowns (${data.branches.length})</button>
          <button type="button" class="nav-tab ${activeSub === "parties" ? "active" : ""}" data-sm-tab="parties">🤝 Parties &amp; Khata (${data.parties.length})</button>
          <button type="button" class="nav-tab ${activeSub === "items" ? "active" : ""}" data-sm-tab="items">📦 Items &amp; HSN (${data.items.length})</button>
        </div>
      </div>

      <div id="sm-stage"></div>
    `;

    containerEl.querySelector("#sm-btn-sync")?.addEventListener("click", async () => {
      await refreshAndRender();
      onFlash?.("Shared Business Masters synced & cached for all 5 modules.", "ok");
    });

    containerEl.querySelectorAll("[data-sm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSub = btn.getAttribute("data-sm-tab");
        searchQuery = "";
        render();
      });
    });

    const stage = containerEl.querySelector("#sm-stage");
    if (activeSub === "branches") renderBranches(stage);
    else if (activeSub === "parties") renderParties(stage);
    else renderItems(stage);
  }

  function renderBranches(stage) {
    const editing = data.branches.find((b) => b.id === editingBranchId) || null;
    const typeOpts = BRANCH_TYPES.map(
      (t) => `<option value="${escapeHtml(t)}" ${editing?.type === t ? "selected" : ""}>${escapeHtml(t)}</option>`
    ).join("");

    const formHtml = isReadOnly
      ? ""
      : `
      <div class="panel">
        <div class="panel-header">
          <h3>${editing ? "Edit Branch / Godown" : "Add Branch, Godown, Site or Outlet"}</h3>
          ${editing ? '<button type="button" id="sm-br-cancel" class="btn btn-outline btn-sm">Cancel Edit</button>' : ""}
        </div>
        <form id="sm-form-branch">
          <div class="field-grid">
            <div class="field"><label>Branch / Location Name *</label><input id="sm-br-name" type="text" required value="${escapeHtml(editing?.name || "")}" placeholder="e.g., Bengaluru Main Godown" /></div>
            <div class="field"><label>Short Code *</label><input id="sm-br-code" type="text" required maxlength="12" value="${escapeHtml(editing?.code || "")}" placeholder="e.g., BLR-01" style="text-transform:uppercase;" /></div>
            <div class="field"><label>Location Type</label><select id="sm-br-type">${typeOpts}</select></div>
            <div class="field"><label>Branch GSTIN (Optional)</label><input id="sm-br-gstin" type="text" maxlength="15" value="${escapeHtml(editing?.gstin || "")}" placeholder="29ABCDE1234F1Z5" style="text-transform:uppercase;" /></div>
            <div class="field"><label>City</label><input id="sm-br-city" type="text" value="${escapeHtml(editing?.city || "")}" placeholder="e.g., Bengaluru" /></div>
            <div class="field"><label>State</label><input id="sm-br-state" type="text" value="${escapeHtml(editing?.state || "")}" placeholder="Auto-filled from GSTIN" /></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">${editing ? "💾 Update Branch" : "➕ Save Branch / Godown"}</button>
        </form>
      </div>`;

    const listRows = data.branches.length
      ? data.branches
          .map(
            (b) => `
          <div class="item-card">
            <div>
              <strong>${escapeHtml(b.name)}</strong> <span class="small-muted">(<code>${escapeHtml(b.code || "")}</code> · ${escapeHtml(b.type || "Branch")})</span>
              <div class="small-muted">${escapeHtml(b.city || "")}${b.state ? ", " + escapeHtml(b.state) : ""} ${b.gstin ? "· GSTIN: " + escapeHtml(b.gstin) : ""}</div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span class="status-badge ${b.active !== false ? "badge-active" : "badge-suspended"}">${b.active !== false ? "ACTIVE" : "INACTIVE"}</span>
              ${
                isReadOnly
                  ? ""
                  : `<button type="button" class="btn btn-outline btn-sm" data-br-edit="${escapeHtml(b.id)}">Edit</button>
                     <button type="button" class="btn btn-outline btn-sm" data-br-toggle="${escapeHtml(b.id)}">${b.active !== false ? "Disable" : "Enable"}</button>`
              }
            </div>
          </div>`
          )
          .join("")
      : '<p class="small-muted">No branches or godowns added yet. Add your Head Office or Warehouse above.</p>';

    stage.innerHTML = `
      ${formHtml}
      <div class="panel">
        <div class="panel-header">
          <h3>Saved Branches &amp; Godowns (${data.branches.length})</h3>
          <button type="button" id="sm-br-csv" class="btn btn-outline btn-sm">⬇ Export CSV</button>
        </div>
        <div class="list-stack">${listRows}</div>
      </div>
    `;

    stage.querySelector("#sm-br-cancel")?.addEventListener("click", () => {
      editingBranchId = "";
      render();
    });

    stage.querySelector("#sm-br-gstin")?.addEventListener("input", (ev) => {
      const meta = parseGstinMetadata(ev.target.value);
      if (!meta.empty && meta.valid && stage.querySelector("#sm-br-state")) {
        stage.querySelector("#sm-br-state").value = meta.stateName;
      }
    });

    stage.querySelector("#sm-br-csv")?.addEventListener("click", () => {
      downloadCsv(
        `flowverse-branches-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Code", "Name", "Type", "GSTIN", "City", "State", "Active"],
        data.branches.map((b) => [b.code, b.name, b.type, b.gstin || "", b.city || "", b.state || "", b.active !== false ? "YES" : "NO"])
      );
      onFlash?.("Exported Shared Branches CSV.", "ok");
    });

    stage.querySelector("#sm-form-branch")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = stage.querySelector("#sm-br-name").value.trim();
      const code = stage.querySelector("#sm-br-code").value.trim().toUpperCase();
      const type = stage.querySelector("#sm-br-type").value;
      const gstin = stage.querySelector("#sm-br-gstin").value.trim().toUpperCase();
      const city = stage.querySelector("#sm-br-city").value.trim();
      const stateInput = stage.querySelector("#sm-br-state").value.trim();

      const gMeta = parseGstinMetadata(gstin);
      if (!gMeta.empty && !gMeta.valid) {
        onFlash?.("Invalid 15-character Indian GSTIN for branch.", "error");
        return;
      }

      const dupBranch = data.branches.find(
        (b) => b.id !== editingBranchId && String(b.code || "").trim().toUpperCase() === code
      );
      if (dupBranch) {
        onFlash?.(`Duplicate branch code "${code}" already exists (${dupBranch.name}). Edit the existing branch instead.`, "warn");
        return;
      }

      const activeCount = data.branches.filter((b) => b.active !== false && b.id !== editingBranchId).length;
      if (!editingBranchId && activeCount >= maxBranches) {
        onFlash?.(`Branch quota reached (${maxBranches} max branches on your plan). Upgrade under Plans & Upgrades.`, "warn");
        return;
      }

      if (gstin) {
        const gstSet = countDistinctGstins(editingBranchId);
        if (!gstSet.has(gstin) && gstSet.size >= maxGstins) {
          onFlash?.(`GSTIN quota reached (${maxGstins} max GSTINs on your plan). Upgrade to add another GSTIN.`, "warn");
          return;
        }
      }

      const payload = {
        name,
        code,
        type,
        gstin,
        stateCode: gMeta.stateCode || "",
        city,
        state: stateInput || gMeta.stateName || "",
        active: true,
        updatedAt: serverTimestamp()
      };

      try {
        if (editingBranchId) {
          const prev = data.branches.find((b) => b.id === editingBranchId);
          await updateDoc(doc(db, "flowverse_workspaces", workspaceUid, "branches", editingBranchId), payload);
          await onAuditLog?.("HUB_BRANCH_UPDATED", editingBranchId, `Updated branch ${name} (${code})`, { name: prev?.name, gstin: prev?.gstin }, { name, gstin });
          editingBranchId = "";
          onFlash?.(`Updated branch "${name}".`, "ok");
        } else {
          const ref = await addDoc(collection(db, "flowverse_workspaces", workspaceUid, "branches"), { ...payload, createdAt: serverTimestamp() });
          await onAuditLog?.("HUB_BRANCH_CREATED", ref.id, `Added branch ${name} (${code}, ${type})`);
          onFlash?.(`Added branch "${name}" — synced across all 5 modules!`, "ok");
        }
        await refreshAndRender();
      } catch (err) {
        onFlash?.("Could not save branch: " + (err.message || err.code), "error");
      }
    });

    stage.querySelectorAll("[data-br-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingBranchId = btn.getAttribute("data-br-edit");
        render();
      });
    });

    stage.querySelectorAll("[data-br-toggle]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-br-toggle");
        const b = data.branches.find((x) => x.id === id);
        if (!b) return;
        const nextActive = b.active === false;
        const activeCount = data.branches.filter((x) => x.active !== false).length;
        if (nextActive && activeCount >= maxBranches) {
          onFlash?.(`Branch quota (${maxBranches}) is full. Disable another branch or upgrade plan.`, "warn");
          return;
        }
        if (nextActive && b.gstin) {
          const gstSet = countDistinctGstins(id);
          const cleanG = String(b.gstin).trim().toUpperCase();
          if (!gstSet.has(cleanG) && gstSet.size >= maxGstins) {
            onFlash?.(`GSTIN quota (${maxGstins}) is full. Disable another GSTIN branch or upgrade plan.`, "warn");
            return;
          }
        }
        try {
          await updateDoc(doc(db, "flowverse_workspaces", workspaceUid, "branches", id), { active: nextActive, updatedAt: serverTimestamp() });
          await onAuditLog?.("HUB_BRANCH_TOGGLED", id, `Branch ${b.name} active=${nextActive}`);
          await refreshAndRender();
        } catch (err) {
          onFlash?.("Update failed: " + err.message, "error");
        }
      });
    });
  }

  function renderParties(stage) {
    const editing = data.parties.find((p) => p.id === editingPartyId) || null;
    const q = searchQuery.trim().toLowerCase();
    const filtered = data.parties.filter((p) => {
      if (!q) return true;
      return `${p.name || ""} ${p.phone || ""} ${p.gstin || ""} ${p.city || ""} ${p.partyType || ""}`.toLowerCase().includes(q);
    });

    const formHtml = isReadOnly
      ? ""
      : `
      <div class="panel">
        <div class="panel-header">
          <h3>${editing ? "Edit Party" : "Add Shared Customer / Supplier (Chart of Parties)"}</h3>
          ${editing ? '<button type="button" id="sm-pt-cancel" class="btn btn-outline btn-sm">Cancel Edit</button>' : ""}
        </div>
        <form id="sm-form-party">
          <div class="field-grid">
            <div class="field"><label>Party / Firm Name *</label><input id="sm-pt-name" type="text" required value="${escapeHtml(editing?.name || "")}" placeholder="e.g., Sri Lakshmi Traders" /></div>
            <div class="field"><label>Party Type</label>
              <select id="sm-pt-type">
                <option value="CUSTOMER" ${editing?.partyType === "CUSTOMER" ? "selected" : ""}>Customer / Buyer</option>
                <option value="SUPPLIER" ${editing?.partyType === "SUPPLIER" ? "selected" : ""}>Supplier / Vendor</option>
                <option value="BOTH" ${editing?.partyType === "BOTH" ? "selected" : ""}>Both (Customer &amp; Supplier)</option>
              </select>
            </div>
            <div class="field"><label>Mobile / WhatsApp</label><input id="sm-pt-phone" type="tel" value="${escapeHtml(editing?.phone || "")}" placeholder="10-digit mobile" /></div>
            <div class="field"><label>GSTIN (Optional)</label><input id="sm-pt-gstin" type="text" maxlength="15" value="${escapeHtml(editing?.gstin || "")}" placeholder="29ABCDE1234F1Z5" style="text-transform:uppercase;" /></div>
            <div class="field"><label>Credit Limit (₹)</label><input id="sm-pt-credit" type="number" min="0" value="${Number(editing?.creditLimitInr || 0)}" /></div>
            <div class="field"><label>Payment Terms (Days)</label><input id="sm-pt-terms" type="number" min="0" value="${Number(editing?.paymentTermsDays || 15)}" /></div>
            <div class="field"><label>Opening Balance (₹)</label><input id="sm-pt-bal" type="number" value="${Number(editing?.openingBalanceInr || 0)}" /></div>
            <div class="field"><label>City / State</label><input id="sm-pt-city" type="text" value="${escapeHtml(editing?.city || "")}" placeholder="e.g., Bengaluru, Karnataka" /></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">${editing ? "💾 Update Party" : "➕ Save Shared Party"}</button>
        </form>
      </div>`;

    const listHtml = filtered.length
      ? filtered
          .slice(0, 80)
          .map(
            (p) => `
          <div class="item-card">
            <div>
              <strong>${escapeHtml(p.name)}</strong> <span class="app-badge">${escapeHtml(p.partyType || "CUSTOMER")}</span>
              <div class="small-muted">${p.phone ? "📞 " + escapeHtml(p.phone) + " · " : ""}${p.gstin ? "GSTIN: " + escapeHtml(p.gstin) + " · " : ""}${escapeHtml(p.city || "")}</div>
              <div class="small-muted" style="font-size:11px;">Credit Limit: <strong>${formatInr(p.creditLimitInr || 0)}</strong> · Terms: ${Number(p.paymentTermsDays || 0)}d · Opening: ${formatInr(p.openingBalanceInr || 0)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${
                isReadOnly
                  ? ""
                  : `<button type="button" class="btn btn-outline btn-sm" data-pt-edit="${escapeHtml(p.id)}">Edit</button>
                     <button type="button" class="btn btn-outline btn-sm" data-pt-del="${escapeHtml(p.id)}">Remove</button>`
              }
            </div>
          </div>`
          )
          .join("")
      : '<p class="small-muted">No matching parties found.</p>';

    stage.innerHTML = `
      ${formHtml}
      <div class="panel">
        <div class="panel-header">
          <h3>Shared Parties Directory (${filtered.length})</h3>
          <button type="button" id="sm-pt-csv" class="btn btn-outline btn-sm">⬇ Export CSV</button>
        </div>
        <div class="field" style="margin-bottom:12px;">
          <input id="sm-pt-search" type="search" value="${escapeHtml(searchQuery)}" placeholder="Search by party name, mobile, GSTIN, or city..." />
        </div>
        <div class="list-stack">${listHtml}</div>
      </div>
    `;

    stage.querySelector("#sm-pt-cancel")?.addEventListener("click", () => {
      editingPartyId = "";
      render();
    });

    stage.querySelector("#sm-pt-search")?.addEventListener("input", (ev) => {
      searchQuery = ev.target.value;
      renderParties(stage);
      const inp = stage.querySelector("#sm-pt-search");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    stage.querySelector("#sm-pt-csv")?.addEventListener("click", () => {
      downloadCsv(
        `flowverse-parties-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Name", "Type", "Mobile", "GSTIN", "CreditLimitINR", "TermsDays", "OpeningBalanceINR", "City"],
        data.parties.map((p) => [p.name, p.partyType, p.phone || "", p.gstin || "", p.creditLimitInr || 0, p.paymentTermsDays || 0, p.openingBalanceInr || 0, p.city || ""])
      );
      onFlash?.("Exported Shared Parties CSV.", "ok");
    });

    stage.querySelector("#sm-form-party")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = stage.querySelector("#sm-pt-name").value.trim();
      const partyType = stage.querySelector("#sm-pt-type").value;
      const phone = stage.querySelector("#sm-pt-phone").value.trim();
      const gstin = stage.querySelector("#sm-pt-gstin").value.trim().toUpperCase();
      const creditLimitInr = Math.max(0, Number(stage.querySelector("#sm-pt-credit").value || 0));
      const paymentTermsDays = Math.max(0, Number(stage.querySelector("#sm-pt-terms").value || 0));
      const openingBalanceInr = Number(stage.querySelector("#sm-pt-bal").value || 0);
      const city = stage.querySelector("#sm-pt-city").value.trim();

      const gMeta = parseGstinMetadata(gstin);
      if (!gMeta.empty && !gMeta.valid) {
        onFlash?.("Invalid 15-character GSTIN for party.", "error");
        return;
      }

      const dupParty = data.parties.find((p) => {
        if (p.id === editingPartyId) return false;
        if (gstin && String(p.gstin || "").trim().toUpperCase() === gstin) return true;
        const sameName = String(p.name || "").trim().toLowerCase() === name.toLowerCase();
        const samePhone = phone && String(p.phone || "").replace(/\D/g, "") === phone.replace(/\D/g, "");
        return sameName && (!phone || samePhone);
      });
      if (dupParty) {
        onFlash?.(`Duplicate party detected ("${dupParty.name}"). Edit the existing record instead of creating a duplicate.`, "warn");
        return;
      }

      const payload = {
        name,
        partyType,
        phone,
        gstin,
        stateCode: gMeta.stateCode || "",
        creditLimitInr,
        paymentTermsDays,
        openingBalanceInr,
        city: city || gMeta.stateName || "",
        active: true,
        updatedAt: serverTimestamp()
      };

      try {
        if (editingPartyId) {
          const prev = data.parties.find((p) => p.id === editingPartyId);
          await updateDoc(doc(db, "flowverse_workspaces", workspaceUid, "parties", editingPartyId), payload);
          await onAuditLog?.("HUB_PARTY_UPDATED", editingPartyId, `Updated party ${name}`, { creditLimitInr: prev?.creditLimitInr }, { creditLimitInr });
          editingPartyId = "";
          onFlash?.(`Updated party "${name}".`, "ok");
        } else {
          const ref = await addDoc(collection(db, "flowverse_workspaces", workspaceUid, "parties"), { ...payload, createdAt: serverTimestamp() });
          await onAuditLog?.("HUB_PARTY_CREATED", ref.id, `Added ${partyType} party ${name}`);
          onFlash?.(`Added shared party "${name}".`, "ok");
        }
        await refreshAndRender();
      } catch (err) {
        onFlash?.("Could not save party: " + (err.message || err.code), "error");
      }
    });

    stage.querySelectorAll("[data-pt-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingPartyId = btn.getAttribute("data-pt-edit");
        render();
      });
    });

    stage.querySelectorAll("[data-pt-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-pt-del");
        const p = data.parties.find((x) => x.id === id);
        if (!p || !window.confirm(`Remove "${p.name}" from Shared Hub Parties?`)) return;
        try {
          await deleteDoc(doc(db, "flowverse_workspaces", workspaceUid, "parties", id));
          await onAuditLog?.("HUB_PARTY_REMOVED", id, `Removed party ${p.name}`);
          onFlash?.(`Removed party "${p.name}".`, "ok");
          await refreshAndRender();
        } catch (err) {
          onFlash?.("Could not remove party: " + err.message, "error");
        }
      });
    });
  }

  function renderItems(stage) {
    const editing = data.items.find((i) => i.id === editingItemId) || null;
    const q = searchQuery.trim().toLowerCase();
    const filtered = data.items.filter((i) => {
      if (!q) return true;
      return `${i.name || ""} ${i.sku || ""} ${i.hsn || ""}`.toLowerCase().includes(q);
    });

    const gstOpts = GST_RATE_SLABS.map(
      (r) => `<option value="${r}" ${Number(editing?.gstRate ?? 18) === r ? "selected" : ""}>${r}% GST</option>`
    ).join("");
    const unitOpts = MASTER_UNITS.map(
      (u) => `<option value="${escapeHtml(u)}" ${(editing?.unit || "Pcs") === u ? "selected" : ""}>${escapeHtml(u)}</option>`
    ).join("");

    const formHtml = isReadOnly
      ? ""
      : `
      <div class="panel">
        <div class="panel-header">
          <h3>${editing ? "Edit Shared Item / SKU" : "Add Shared Item / HSN / GST Rate"}</h3>
          ${editing ? '<button type="button" id="sm-it-cancel" class="btn btn-outline btn-sm">Cancel Edit</button>' : ""}
        </div>
        <form id="sm-form-item">
          <div class="field-grid">
            <div class="field"><label>Item / Service Name *</label><input id="sm-it-name" type="text" required value="${escapeHtml(editing?.name || "")}" placeholder="e.g., OPC 53 Grade Cement 50kg" /></div>
            <div class="field"><label>SKU / Item Code</label><input id="sm-it-sku" type="text" value="${escapeHtml(editing?.sku || "")}" placeholder="e.g., CEM-OPC53" style="text-transform:uppercase;" /></div>
            <div class="field"><label>HSN / SAC Code *</label><input id="sm-it-hsn" type="text" required maxlength="8" value="${escapeHtml(editing?.hsn || "")}" placeholder="e.g., 2523" /></div>
            <div class="field"><label>GST Rate Slab</label><select id="sm-it-gst">${gstOpts}</select></div>
            <div class="field"><label>Unit</label><select id="sm-it-unit">${unitOpts}</select></div>
            <div class="field"><label>Standard Sale Rate (₹)</label><input id="sm-it-rate" type="number" min="0" step="0.01" value="${Number(editing?.saleRateInr || 0)}" /></div>
            <div class="field"><label>Min Stock Alert Qty</label><input id="sm-it-min" type="number" min="0" value="${Number(editing?.minStockQty || 10)}" /></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">${editing ? "💾 Update Item" : "➕ Save Shared Item"}</button>
        </form>
      </div>`;

    const listHtml = filtered.length
      ? filtered
          .slice(0, 80)
          .map(
            (it) => `
          <div class="item-card">
            <div>
              <strong>${escapeHtml(it.name)}</strong> ${it.sku ? `<span class="small-muted">(<code>${escapeHtml(it.sku)}</code>)</span>` : ""}
              <div class="small-muted">HSN/SAC: <strong>${escapeHtml(it.hsn || "—")}</strong> · GST: <strong>${Number(it.gstRate || 0)}%</strong> · Rate: <strong>${formatInr(it.saleRateInr || 0)}/${escapeHtml(it.unit || "Pcs")}</strong> · Min Alert: ${Number(it.minStockQty || 0)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${
                isReadOnly
                  ? ""
                  : `<button type="button" class="btn btn-outline btn-sm" data-it-edit="${escapeHtml(it.id)}">Edit</button>
                     <button type="button" class="btn btn-outline btn-sm" data-it-del="${escapeHtml(it.id)}">Remove</button>`
              }
            </div>
          </div>`
          )
          .join("")
      : '<p class="small-muted">No matching items found.</p>';

    stage.innerHTML = `
      ${formHtml}
      <div class="panel">
        <div class="panel-header">
          <h3>Shared Items &amp; HSN Catalogue (${filtered.length})</h3>
          <button type="button" id="sm-it-csv" class="btn btn-outline btn-sm">⬇ Export CSV</button>
        </div>
        <div class="field" style="margin-bottom:12px;">
          <input id="sm-it-search" type="search" value="${escapeHtml(searchQuery)}" placeholder="Search by item name, SKU, or HSN code..." />
        </div>
        <div class="list-stack">${listHtml}</div>
      </div>
    `;

    stage.querySelector("#sm-it-cancel")?.addEventListener("click", () => {
      editingItemId = "";
      render();
    });

    stage.querySelector("#sm-it-search")?.addEventListener("input", (ev) => {
      searchQuery = ev.target.value;
      renderItems(stage);
      const inp = stage.querySelector("#sm-it-search");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    stage.querySelector("#sm-it-csv")?.addEventListener("click", () => {
      downloadCsv(
        `flowverse-items-hsn-${new Date().toISOString().slice(0, 10)}.csv`,
        ["SKU", "Name", "HSN_SAC", "GST_Pct", "Unit", "SaleRateINR", "MinStockAlert"],
        data.items.map((i) => [i.sku || "", i.name, i.hsn || "", i.gstRate || 0, i.unit || "Pcs", i.saleRateInr || 0, i.minStockQty || 0])
      );
      onFlash?.("Exported Shared Items & HSN CSV.", "ok");
    });

    stage.querySelector("#sm-form-item")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = stage.querySelector("#sm-it-name").value.trim();
      const sku = stage.querySelector("#sm-it-sku").value.trim().toUpperCase();
      const hsn = stage.querySelector("#sm-it-hsn").value.trim();
      const gstRate = Number(stage.querySelector("#sm-it-gst").value || 0);
      const unit = stage.querySelector("#sm-it-unit").value;
      const saleRateInr = Math.max(0, Number(stage.querySelector("#sm-it-rate").value || 0));
      const minStockQty = Math.max(0, Number(stage.querySelector("#sm-it-min").value || 0));

      if (!/^\d{4,8}$/.test(hsn)) {
        onFlash?.("HSN/SAC code must be 4 to 8 digits.", "error");
        return;
      }

      const dupItem = data.items.find((it) => {
        if (it.id === editingItemId) return false;
        if (sku && String(it.sku || "").trim().toUpperCase() === sku) return true;
        return String(it.name || "").trim().toLowerCase() === name.toLowerCase() && String(it.hsn || "").trim() === hsn;
      });
      if (dupItem) {
        onFlash?.(`Duplicate item detected ("${dupItem.name}" / ${dupItem.sku || dupItem.hsn}). Edit the existing catalogue entry instead.`, "warn");
        return;
      }

      const payload = { name, sku, hsn, gstRate, unit, saleRateInr, minStockQty, active: true, updatedAt: serverTimestamp() };
      try {
        if (editingItemId) {
          const prev = data.items.find((i) => i.id === editingItemId);
          await updateDoc(doc(db, "flowverse_workspaces", workspaceUid, "items", editingItemId), payload);
          await onAuditLog?.("HUB_ITEM_UPDATED", editingItemId, `Updated item ${name} (HSN ${hsn}, ${gstRate}% GST)`, { saleRateInr: prev?.saleRateInr, gstRate: prev?.gstRate }, { saleRateInr, gstRate });
          editingItemId = "";
          onFlash?.(`Updated item "${name}".`, "ok");
        } else {
          const ref = await addDoc(collection(db, "flowverse_workspaces", workspaceUid, "items"), { ...payload, createdAt: serverTimestamp() });
          await onAuditLog?.("HUB_ITEM_CREATED", ref.id, `Added item ${name} (HSN ${hsn}, ${gstRate}% GST)`);
          onFlash?.(`Added shared item "${name}".`, "ok");
        }
        await refreshAndRender();
      } catch (err) {
        onFlash?.("Could not save item: " + (err.message || err.code), "error");
      }
    });

    stage.querySelectorAll("[data-it-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingItemId = btn.getAttribute("data-it-edit");
        render();
      });
    });

    stage.querySelectorAll("[data-it-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-it-del");
        const it = data.items.find((x) => x.id === id);
        if (!it || !window.confirm(`Remove "${it.name}" from Shared Hub Catalogue?`)) return;
        try {
          await deleteDoc(doc(db, "flowverse_workspaces", workspaceUid, "items", id));
          await onAuditLog?.("HUB_ITEM_REMOVED", id, `Removed item ${it.name}`);
          onFlash?.(`Removed item "${it.name}".`, "ok");
          await refreshAndRender();
        } catch (err) {
          onFlash?.("Could not remove item: " + err.message, "error");
        }
      });
    });
  }

  render();
}
