import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, addDoc, updateDoc, deleteDoc, collection, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBfjZJPbDuH8Zay_kCufHherIGZQO-3h7s",
  authDomain: "minecrafthangout.firebaseapp.com",
  projectId: "minecrafthangout",
  storageBucket: "minecrafthangout.firebasestorage.app",
  messagingSenderId: "562545041004",
  appId: "1:562545041004:web:aaac70c33a5edd64530249",
  measurementId: "G-R6KRHR54SH"
};

const ADMIN_EMAILS = ["rehan18122006@gmail.com", "mirzarehanbaig18122006@gmail.com"];
const PUBLIC_SITE_URL = "https://ogroyalgamer.github.io/MinecraftHangout/";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
lucide.createIcons();

// ==========================================
// STATE & SECURITY HELPERS
// ==========================================
let currentAdmin = null, adminProfile = null, pendingAvatarDataUrl = "";
let allMods = [], allUploads = [], allProducts = [], allPolls = [], allUsers = [], allLogs = [], siteConfig = {};
let allSocialLinks = [], allSubscribers = [], dailyStatsList = [], socialTotals = {};
let socialProfile = { name: "Rehan", bio: "Minecraft Content Creator & Web Developer from Hyderabad.", avatar: "", showVerified: true, newsletterEnabled: true, ignoreAdminTraffic: true, socials: {} };

let editingSocialLinkId = null, slAvatarDataUrl = "";
let editingModId = null, modThumbDataUrl = "", uploadThumbDataUrl = "", prodThumbDataUrl = "", pollOpt1ImgUrl = "", pollOpt2ImgUrl = "";

const toastEl = document.getElementById("toast"); let toastTimer;
function showToast(m) { toastEl.textContent = m; toastEl.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000); }
function openModal(id) { document.getElementById(id).classList.add("open"); }
function closeModal(id) { document.getElementById(id).classList.remove("open"); }
document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.closeModal)));

function isSafeUrl(url) {
  const u = (url || "").trim();
  return u.startsWith("https://") || u.startsWith("http://") || u.startsWith("#") || u.startsWith("mailto:");
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (m) => ({ "&": "&", "<": "<", ">": ">", '"': """, "'": "'" }[m]));
}

async function logAdminAction(action, details) {
  if (!currentAdmin) return;
  try {
    await addDoc(collection(db, "admin_logs"), {
      action,
      details,
      admin: adminProfile?.displayName || currentAdmin.email,
      createdAt: new Date().toISOString()
    });
  } catch {}
}

setInterval(() => {
  const el = document.getElementById("liveClock");
  if (el) el.textContent = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}, 1000);

// ==========================================
// TOPBAR DROPDOWNS & NAVIGATION
// ==========================================
const dropdowns = document.querySelectorAll(".dropdown");
document.getElementById("adminProfileMenuBtn").addEventListener("click", (e) => { e.stopPropagation(); document.getElementById("adminUploadDropdown").classList.remove("open"); document.getElementById("adminProfileDropdown").classList.toggle("open"); });
document.getElementById("adminUploadMenuBtn").addEventListener("click", (e) => { e.stopPropagation(); document.getElementById("adminProfileDropdown").classList.remove("open"); document.getElementById("adminUploadDropdown").classList.toggle("open"); });
document.addEventListener("click", () => dropdowns.forEach((d) => d.classList.remove("open")));

document.getElementById("adminOpenProfileBtn").addEventListener("click", () => switchTab("settings"));
document.getElementById("adminOpenLogoutBtn").addEventListener("click", () => openModal("adminLogoutModal"));
document.getElementById("confirmAdminLogoutBtn").addEventListener("click", async () => { closeModal("adminLogoutModal"); await signOut(auth); showToast("Logged out."); });
document.getElementById("dashGoSocialBtn").addEventListener("click", () => switchTab("sociallinks"));

document.querySelectorAll("[data-open-upload]").forEach((b) => b.addEventListener("click", () => {
  const t = b.dataset.openUpload;
  if (t === "mod") { editingModId = null; modThumbDataUrl = ""; document.getElementById("modForm").reset(); document.getElementById("modModalHeading").textContent = "Upload Mod"; openModal("modUploadModal"); }
  else if (t === "png" || t === "community") { uploadThumbDataUrl = ""; document.getElementById("uploadAdminForm").reset(); document.getElementById("uploadType").value = t === "png" ? "PNG" : "Community"; document.getElementById("mediaModalHeading").textContent = t === "png" ? "Upload PNG" : "Upload Community Post"; openModal("mediaUploadModal"); }
  else if (t === "product") { prodThumbDataUrl = ""; document.getElementById("productForm").reset(); openModal("productUploadModal"); }
  else if (t === "poll") { pollOpt1ImgUrl = ""; pollOpt2ImgUrl = ""; document.getElementById("pollForm").reset(); document.getElementById("pollImagesWrap").classList.add("hidden"); openModal("pollUploadModal"); }
}));

const tabNames = { dashboard: "Dashboard", sociallinks: "Social Links", mods: "Mods Manager", uploads: "PNGs & Community", products: "Products", polls: "Polls Manager", users: "Users", sitecontrol: "Site Control", logs: "Activity Logs", settings: "Settings" };
function switchTab(t) {
  document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  document.querySelectorAll(".tab-section").forEach((s) => s.classList.toggle("active", s.id === `tab-${t}`));
  document.getElementById("topbarTitle").textContent = tabNames[t] || t;
  document.body.classList.remove("sidebar-open");
  if (t === "sociallinks") renderSocialAnalytics();
}
document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
document.getElementById("menuToggleBtn").addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
document.getElementById("sidebarBackdrop").addEventListener("click", () => document.body.classList.remove("sidebar-open"));

// Social Links Sub-Tabs
document.querySelectorAll(".sl-subtab").forEach((b) => b.addEventListener("click", () => {
  const sub = b.dataset.slSub;
  document.querySelectorAll(".sl-subtab").forEach((x) => x.classList.toggle("active", x === b));
  document.querySelectorAll(".sl-subpanel").forEach((p) => p.classList.toggle("active", p.id === `sl-sub-${sub}`));
  if (sub === "analytics") renderSocialAnalytics();
}));

document.querySelectorAll(".settings-tab").forEach((t) => t.addEventListener("click", () => {
  document.querySelectorAll(".settings-tab").forEach((x) => x.classList.toggle("active", x === t));
  document.querySelectorAll(".settings-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${t.dataset.settingsTab}`));
}));
document.getElementById("setDarkBtn").addEventListener("click", () => { document.documentElement.setAttribute("data-theme", "dark"); localStorage.setItem("mh_theme", "dark"); });
document.getElementById("setLightBtn").addEventListener("click", () => { document.documentElement.setAttribute("data-theme", "light"); localStorage.setItem("mh_theme", "light"); });
document.documentElement.setAttribute("data-theme", localStorage.getItem("mh_theme") || "dark");

// ==========================================
// AUTHENTICATION
// ==========================================
document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const em = document.getElementById("loginEmail").value.trim().toLowerCase(), errEl = document.getElementById("loginError");
  if (!ADMIN_EMAILS.includes(em)) { errEl.textContent = "Not an authorized admin email."; return errEl.classList.remove("hidden"); }
  try { await signInWithEmailAndPassword(auth, em, document.getElementById("loginPassword").value); }
  catch (err) { errEl.textContent = err.message; errEl.classList.remove("hidden"); }
});

let started = false;
onAuthStateChanged(auth, async (user) => {
  if (user && ADMIN_EMAILS.includes((user.email || "").toLowerCase())) {
    currentAdmin = user;
    document.getElementById("loginGate").classList.add("hidden");
    document.getElementById("adminApp").classList.remove("hidden");
    const snap = await getDoc(doc(db, "users", user.uid));
    adminProfile = snap.exists() ? snap.data() : { displayName: "Rehan", username: "admin", email: user.email, bio: "", avatar: "" };
    renderAdminProfileUI();
    if (!started) { startListeners(); started = true; }
    lucide.createIcons();
  } else {
    currentAdmin = null;
    document.getElementById("adminApp").classList.add("hidden");
    document.getElementById("loginGate").classList.remove("hidden");
  }
});

function renderAdminProfileUI() {
  if (!adminProfile) return;
  const n = adminProfile.displayName || "Rehan";
  pendingAvatarDataUrl = adminProfile.avatar || "";
  const avatarHTML = adminProfile.avatar ? `<img src="${adminProfile.avatar}"/>` : n.charAt(0).toUpperCase();
  document.getElementById("adminProfileMenuBtn").innerHTML = avatarHTML;
  document.getElementById("profileAvatarPreview").innerHTML = avatarHTML;
  document.getElementById("profileDisplayName").value = adminProfile.displayName || "";
  document.getElementById("profileUsername").value = adminProfile.username || "";
  document.getElementById("profileBio").value = adminProfile.bio || "";
  document.getElementById("profileEmailReadonly").value = adminProfile.email || currentAdmin.email;
}

document.getElementById("profileAvatarFile").addEventListener("change", (e) => {
  const f = e.target.files[0]; if (!f || f.size > 600 * 1024) return showToast("Keep photo under 600KB.");
  const r = new FileReader(); r.onload = (ev) => { pendingAvatarDataUrl = ev.target.result; document.getElementById("profileAvatarPreview").innerHTML = `<img src="${pendingAvatarDataUrl}"/>`; }; r.readAsDataURL(f);
});
document.getElementById("adminProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const displayName = document.getElementById("profileDisplayName").value.trim(), username = document.getElementById("profileUsername").value.trim(), bio = document.getElementById("profileBio").value.trim();
  await setDoc(doc(db, "users", currentAdmin.uid), { displayName, username, usernameLower: username.toLowerCase(), bio, avatar: pendingAvatarDataUrl }, { merge: true });
  adminProfile = { ...adminProfile, displayName, username, bio, avatar: pendingAvatarDataUrl };
  renderAdminProfileUI(); showToast("Account synced to both sites!");
});

// ==========================================
// REAL-TIME FIRESTORE LISTENERS
// ==========================================
function startListeners() {
  onSnapshot(doc(db, "site_config", "social_profile"), (s) => {
    if (s.exists()) socialProfile = { ...socialProfile, ...s.data() };
    fillSocialProfileForm();
    renderLiveMobilePreview();
  });

  onSnapshot(query(collection(db, "social_links"), orderBy("order", "asc")), (s) => {
    allSocialLinks = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    document.getElementById("badgeSocialLinks").textContent = allSocialLinks.length;
    renderAdminSocialLinksList();
    renderLiveMobilePreview();
    renderSocialAnalytics();
    lucide.createIcons();
  });

  onSnapshot(doc(db, "site_config", "social_totals"), (s) => {
    socialTotals = s.exists() ? s.data() : {};
    updateStats();
    renderSocialAnalytics();
  });

  onSnapshot(collection(db, "social_daily_stats"), (s) => {
    dailyStatsList = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderSocialAnalytics();
  });

  onSnapshot(query(collection(db, "newsletter_subscribers"), orderBy("subscribedAt", "desc")), (s) => {
    allSubscribers = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    document.getElementById("slSubCountBadge").textContent = allSubscribers.length;
    document.getElementById("slTotalSubsLabel").textContent = allSubscribers.length;
    renderSubscribersTable();
  });

  onSnapshot(query(collection(db, "mods"), orderBy("createdAt", "desc")), (s) => { allMods = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderModsGrid(); });
  onSnapshot(query(collection(db, "uploads"), orderBy("createdAt", "desc")), (s) => { allUploads = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderUploadsGrid(); });
  onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (s) => { allProducts = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderProductsGrid(); });
  onSnapshot(query(collection(db, "polls"), orderBy("createdAt", "desc")), (s) => { allPolls = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderPollsGrid(); });
  onSnapshot(collection(db, "users"), (s) => { allUsers = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderUsersTable(); });

  onSnapshot(doc(db, "site_config", "main"), (s) => {
    if (!s.exists()) return; siteConfig = s.data();
    document.getElementById("bannerEnabledToggle").checked = Boolean(siteConfig.bannerEnabled);
    document.getElementById("bannerText").value = siteConfig.bannerText || ""; document.getElementById("bannerLink").value = siteConfig.bannerLink || "";
    document.getElementById("maintenanceToggle").checked = Boolean(siteConfig.maintenanceMode); document.getElementById("maintenanceMsg").value = siteConfig.maintenanceMsg || "";
  });

  onSnapshot(query(collection(db, "admin_logs"), orderBy("createdAt", "desc"), limit(25)), (s) => { allLogs = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderLogs(); });
}

function updateStats() {
  document.getElementById("statMods").textContent = allMods.length;
  document.getElementById("statViewsLikes").textContent = `${allMods.reduce((a, m) => a + (m.views || 0), 0)} views · ${allMods.reduce((a, m) => a + (m.likes?.length || 0), 0)} likes`;
  document.getElementById("statUploads").textContent = allUploads.length;
  document.getElementById("statSocialClicks").textContent = socialTotals.clicks || 0;
  document.getElementById("statSocialViewsFoot").textContent = `${socialTotals.views || 0} page views`;
  document.getElementById("statUsers").textContent = allUsers.length;
  document.getElementById("statBannedUsers").textContent = `${allUsers.filter((u) => u.banned).length} banned`;

  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgeUploads").textContent = allUploads.length;
  document.getElementById("badgeProducts").textContent = allProducts.length;
  document.getElementById("badgePolls").textContent = allPolls.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;
}

// ==========================================
// SOCIAL LINKS: PROFILE, LINKS CRUD, DRAG-DROP REORDER, LIVE PREVIEW, QR
// ==========================================
function fillSocialProfileForm() {
  document.getElementById("slNameInput").value = socialProfile.name || "Rehan";
  document.getElementById("slBioInput").value = socialProfile.bio || "";
  document.getElementById("slAvatarUrl").value = (socialProfile.avatar || "").startsWith("http") ? socialProfile.avatar : "";
  document.getElementById("slShowVerifiedToggle").checked = socialProfile.showVerified !== false;
  document.getElementById("slIgnoreAdminToggle").checked = socialProfile.ignoreAdminTraffic !== false;
  document.getElementById("slNewsletterEnableToggle").checked = socialProfile.newsletterEnabled !== false;

  const s = socialProfile.socials || {};
  document.getElementById("slSocYoutube").value = s.youtube || "";
  document.getElementById("slSocInstagram").value = s.instagram || "";
  document.getElementById("slSocFacebook").value = s.facebook || "";
  document.getElementById("slSocSnapchat").value = s.snapchat || "";
  document.getElementById("slSocX").value = s.x || "";
  document.getElementById("slSocBeacons").value = s.beacons || "";
  document.getElementById("slSocEmail").value = s.email || "";
}

document.getElementById("slAvatarFile").addEventListener("change", (e) => {
  const f = e.target.files[0]; if (!f || f.size > 600 * 1024) return showToast("Keep image under 600KB.");
  const r = new FileReader(); r.onload = (ev) => { slAvatarDataUrl = ev.target.result; }; r.readAsDataURL(f);
});

document.getElementById("slProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const avatarUrlInput = document.getElementById("slAvatarUrl").value.trim();
  const finalAvatar = slAvatarDataUrl || avatarUrlInput || socialProfile.avatar || "";

  const payload = {
    name: document.getElementById("slNameInput").value.trim() || "Rehan",
    bio: document.getElementById("slBioInput").value.trim(),
    avatar: finalAvatar,
    showVerified: document.getElementById("slShowVerifiedToggle").checked,
    ignoreAdminTraffic: document.getElementById("slIgnoreAdminToggle").checked,
    newsletterEnabled: document.getElementById("slNewsletterEnableToggle").checked,
    socials: {
      youtube: document.getElementById("slSocYoutube").value.trim(),
      instagram: document.getElementById("slSocInstagram").value.trim(),
      facebook: document.getElementById("slSocFacebook").value.trim(),
      snapchat: document.getElementById("slSocSnapchat").value.trim(),
      x: document.getElementById("slSocX").value.trim(),
      beacons: document.getElementById("slSocBeacons").value.trim(),
      email: document.getElementById("slSocEmail").value.trim()
    }
  };

  await setDoc(doc(db, "site_config", "social_profile"), payload, { merge: true });
  slAvatarDataUrl = "";
  await logAdminAction("Social Profile Updated", payload.name);
  showToast("Social Links profile saved live!");
});

// Add / Edit Social Link Modal
document.getElementById("openAddSocialLinkBtn").addEventListener("click", () => {
  editingSocialLinkId = null;
  document.getElementById("slModalTitle").textContent = "Add Social Link";
  document.getElementById("socialLinkForm").reset();
  openModal("socialLinkModal");
});

document.getElementById("socialLinkForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("slLinkTitleInput").value.trim();
  const url = document.getElementById("slLinkUrlInput").value.trim();
  if (!isSafeUrl(url)) return showToast("Please enter a valid https:// or #section URL.");

  const payload = {
    title,
    url,
    description: document.getElementById("slLinkDescInput").value.trim(),
    icon: document.getElementById("slLinkIconInput").value,
    visible: document.getElementById("slLinkVisibleInput").value === "true",
    startDate: document.getElementById("slLinkStartInput").value || "",
    endDate: document.getElementById("slLinkEndInput").value || ""
  };

  if (editingSocialLinkId) {
    await updateDoc(doc(db, "social_links", editingSocialLinkId), payload);
    await logAdminAction("Social Link Edited", title);
    showToast("Link updated!");
  } else {
    await addDoc(collection(db, "social_links"), { ...payload, order: allSocialLinks.length, clicks: 0, createdAt: new Date().toISOString() });
    await logAdminAction("Social Link Added", title);
    showToast("Link added live!");
  }
  closeModal("socialLinkModal");
});

// Drag & Drop + Up/Down Reorder
let dragSrcIndex = null;

async function persistSocialLinksOrder(reordered) {
  for (let i = 0; i < reordered.length; i++) {
    if (reordered[i].order !== i) {
      await updateDoc(doc(db, "social_links", reordered[i].id), { order: i });
    }
  }
  showToast("Order updated live!");
}

function renderAdminSocialLinksList() {
  const box = document.getElementById("slAdminLinksList");
  box.innerHTML = "";
  if (!allSocialLinks.length) {
    box.innerHTML = `<p class="muted-text" style="text-align:center;padding:24px;">No links added yet. Click "+ Add Link" above!</p>`;
    return;
  }

  allSocialLinks.forEach((link, idx) => {
    const row = document.createElement("div");
    row.className = `sl-admin-row ${link.visible === false ? "hidden-link" : ""}`;
    row.draggable = true;

    row.innerHTML = `
      <div class="sl-row-left">
        <i data-lucide="grip-vertical" class="sl-drag-grip"></i>
        <div class="sl-row-info">
          <strong>${escapeHtml(link.title)} ${link.visible === false ? '<span class="badge danger">Hidden</span>' : ''}</strong>
          <span>${escapeHtml(link.url)} · ${link.clicks || 0} clicks</span>
        </div>
      </div>
      <div class="sl-row-actions">
        <button type="button" class="btn-icon-sm up-btn" title="Move Up" ${idx === 0 ? "disabled" : ""}><i data-lucide="arrow-up"></i></button>
        <button type="button" class="btn-icon-sm down-btn" title="Move Down" ${idx === allSocialLinks.length - 1 ? "disabled" : ""}><i data-lucide="arrow-down"></i></button>
        <button type="button" class="btn-icon-sm vis-btn" title="Show/Hide"><i data-lucide="${link.visible === false ? "eye-off" : "eye"}"></i></button>
        <button type="button" class="btn-icon-sm edit-btn" title="Edit"><i data-lucide="pencil"></i></button>
        <button type="button" class="btn-icon-sm danger del-btn" title="Delete"><i data-lucide="trash-2"></i></button>
      </div>
    `;

    // Drag events
    row.addEventListener("dragstart", () => { dragSrcIndex = idx; row.classList.add("dragging"); });
    row.addEventListener("dragend", () => { row.classList.remove("dragging"); });
    row.addEventListener("dragover", (e) => e.preventDefault());
    row.addEventListener("drop", async (e) => {
      e.preventDefault();
      if (dragSrcIndex === null || dragSrcIndex === idx) return;
      const copy = [...allSocialLinks];
      const [moved] = copy.splice(dragSrcIndex, 1);
      copy.splice(idx, 0, moved);
      await persistSocialLinksOrder(copy);
    });

    // Up / Down buttons (Mobile friendly)
    row.querySelector(".up-btn").addEventListener("click", async () => {
      if (idx === 0) return;
      const copy = [...allSocialLinks];
      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
      await persistSocialLinksOrder(copy);
    });
    row.querySelector(".down-btn").addEventListener("click", async () => {
      if (idx === allSocialLinks.length - 1) return;
      const copy = [...allSocialLinks];
      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
      await persistSocialLinksOrder(copy);
    });

    row.querySelector(".vis-btn").addEventListener("click", () => updateDoc(doc(db, "social_links", link.id), { visible: link.visible === false }));

    row.querySelector(".edit-btn").addEventListener("click", () => {
      editingSocialLinkId = link.id;
      document.getElementById("slModalTitle").textContent = "Edit Social Link";
      document.getElementById("slLinkTitleInput").value = link.title || "";
      document.getElementById("slLinkUrlInput").value = link.url || "";
      document.getElementById("slLinkDescInput").value = link.description || "";
      document.getElementById("slLinkIconInput").value = link.icon || "link";
      document.getElementById("slLinkVisibleInput").value = link.visible === false ? "false" : "true";
      document.getElementById("slLinkStartInput").value = link.startDate || "";
      document.getElementById("slLinkEndInput").value = link.endDate || "";
      openModal("socialLinkModal");
    });

    row.querySelector(".del-btn").addEventListener("click", async () => {
      if (!confirm(`Delete "${link.title}"?`)) return;
      await deleteDoc(doc(db, "social_links", link.id));
      await logAdminAction("Social Link Deleted", link.title);
      showToast("Link deleted.");
    });

    box.appendChild(row);
  });
}

// Live Mobile Preview
function renderLiveMobilePreview() {
  const n = socialProfile.name || "Rehan";
  document.getElementById("prevAvatar").innerHTML = socialProfile.avatar ? `<img src="${socialProfile.avatar}"/>` : escapeHtml(n.charAt(0).toUpperCase());
  document.getElementById("prevName").textContent = n;
  document.getElementById("prevBio").textContent = socialProfile.bio || "";
  document.getElementById("prevBadge").classList.toggle("hidden", socialProfile.showVerified === false);
  document.getElementById("prevNlBox").classList.toggle("hidden", socialProfile.newsletterEnabled === false);

  const s = socialProfile.socials || {};
  const activeIcons = Object.entries(s).filter(([, v]) => Boolean(v)).map(([k]) => `<span>${k.slice(0, 2).toUpperCase()}</span>`).join("");
  document.getElementById("prevIconsRow").innerHTML = activeIcons;

  const list = document.getElementById("prevLinksList");
  const visibleLinks = allSocialLinks.filter((l) => l.visible !== false);
  list.innerHTML = visibleLinks.length
    ? visibleLinks.map((l) => `<div class="sl-prev-link-item"><span>${escapeHtml(l.title)}</span><span>→</span></div>`).join("")
    : `<p class="muted-text" style="text-align:center;">No visible links</p>`;
}

// QR Code Modal
document.getElementById("openQrModalBtn").addEventListener("click", () => {
  const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(PUBLIC_SITE_URL)}`;
  document.getElementById("qrCodeImg").src = qrApi;
  document.getElementById("downloadQrLink").href = qrApi;
  openModal("qrModal");
});
document.getElementById("copyBioUrlBtn").addEventListener("click", () => {
  navigator.clipboard?.writeText(PUBLIC_SITE_URL);
  showToast("Website link copied!");
});

// ==========================================
// SOCIAL LINKS ANALYTICS (DATE RANGE, LINE CHART, COUNTRY/STATE)
// ==========================================
document.getElementById("slDateRangeSelect").addEventListener("change", renderSocialAnalytics);

function renderSocialAnalytics() {
  const range = document.getElementById("slDateRangeSelect").value;
  let views = 0, clicks = 0;
  const countryMap = {}, stateMap = {}, perLinkMap = {};

  if (range === "lifetime") {
    views = socialTotals.views || 0;
    clicks = socialTotals.clicks || 0;
    Object.assign(countryMap, socialTotals.countries || {});
    Object.assign(stateMap, socialTotals.states || {});
    allSocialLinks.forEach((l) => { perLinkMap[l.id] = l.clicks || 0; });
  } else {
    const days = Number(range);
    const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
    dailyStatsList.filter((d) => (d.date || d.id) >= cutoff).forEach((d) => {
      views += d.views || 0;
      clicks += d.clicks || 0;
      Object.entries(d.countries || {}).forEach(([k, v]) => {
        countryMap[k] = countryMap[k] || { views: 0, clicks: 0 };
        countryMap[k].views += v.views || 0;
        countryMap[k].clicks += v.clicks || 0;
      });
      Object.entries(d.states || {}).forEach(([k, v]) => {
        stateMap[k] = stateMap[k] || { views: 0, clicks: 0 };
        stateMap[k].views += v.views || 0;
        stateMap[k].clicks += v.clicks || 0;
      });
      Object.entries(d.linkClicks || {}).forEach(([lid, c]) => {
        perLinkMap[lid] = (perLinkMap[lid] || 0) + (c || 0);
      });
    });
  }

  const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) + "%" : "0%";
  const sortedCountries = Object.entries(countryMap).sort((a, b) => ((b[1].views || 0) + (b[1].clicks || 0)) - ((a[1].views || 0) + (a[1].clicks || 0)));
  const topCountry = sortedCountries.length ? sortedCountries[0][0].replace(/_/g, " ") : "—";

  document.getElementById("slKpiViews").textContent = views;
  document.getElementById("slKpiClicks").textContent = clicks;
  document.getElementById("slKpiCtr").textContent = ctr;
  document.getElementById("slKpiCountry").textContent = topCountry;

  // Per-Link Table
  const tbody = document.getElementById("slPerLinkTableBody");
  tbody.innerHTML = allSocialLinks.length
    ? allSocialLinks.map((l) => {
        const c = perLinkMap[l.id] || 0;
        const share = clicks > 0 ? Math.round((c / clicks) * 100) + "%" : "0%";
        return `<tr><td><strong>${escapeHtml(l.title)}</strong></td><td>${c}</td><td><span class="badge">${share}</span></td></tr>`;
      }).join("")
    : `<tr><td colspan="3" class="muted-text">No links yet.</td></tr>`;

  // Country & State Bars
  renderGeoBars("slCountryBars", sortedCountries.slice(0, 5));
  const sortedStates = Object.entries(stateMap).sort((a, b) => ((b[1].views || 0) + (b[1].clicks || 0)) - ((a[1].views || 0) + (a[1].clicks || 0)));
  renderGeoBars("slStateBars", sortedStates.slice(0, 5));

  // Line Chart (Last 14 days from dailyStatsList)
  renderTrendSvgChart();
}

function renderGeoBars(containerId, entries) {
  const box = document.getElementById(containerId);
  if (!entries.length) { box.innerHTML = `<span class="muted-text">No traffic data yet.</span>`; return; }
  const maxVal = Math.max(...entries.map(([, v]) => (v.views || 0) + (v.clicks || 0)), 1);
  box.innerHTML = entries.map(([name, v]) => {
    const tot = (v.views || 0) + (v.clicks || 0);
    const pct = Math.round((tot / maxVal) * 100);
    return `<div class="geo-bar-row"><div class="geo-bar-top"><span>${escapeHtml(name.replace(/_/g, " "))}</span><span>${v.views || 0}v · ${v.clicks || 0}c</span></div><div class="geo-bar-track"><div class="geo-bar-fill" style="width:${pct}%"></div></div></div>`;
  }).join("");
}

function renderTrendSvgChart() {
  const box = document.getElementById("slTrendChartBox");
  const sorted = [...dailyStatsList].sort((a, b) => (a.date || a.id).localeCompare(b.date || b.id)).slice(-14);
  if (!sorted.length) {
    box.innerHTML = `<p class="muted-text" style="padding:20px;text-align:center;">Visit the Social Links tab on your main site to generate live analytics!</p>`;
    return;
  }
  const w = 640, h = 170, pad = 24;
  const maxY = Math.max(...sorted.map((d) => Math.max(d.views || 0, d.clicks || 0)), 5);
  const stepX = sorted.length > 1 ? (w - pad * 2) / (sorted.length - 1) : 0;

  const viewPts = sorted.map((d, i) => `${pad + i * stepX},${h - pad - ((d.views || 0) / maxY) * (h - pad * 2)}`).join(" ");
  const clickPts = sorted.map((d, i) => `${pad + i * stepX},${h - pad - ((d.clicks || 0) / maxY) * (h - pad * 2)}`).join(" ");

  box.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:170px;">
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#2e3340" stroke-width="1"/>
      <polyline fill="none" stroke="#00c2ff" stroke-width="3" points="${viewPts}"/>
      <polyline fill="none" stroke="#22c55e" stroke-width="3" points="${clickPts}"/>
    </svg>
  `;
}

// ==========================================
// NEWSLETTER MANAGER (TOGGLE, SEARCH, CSV EXPORT, SEND)
// ==========================================
document.getElementById("slNewsletterEnableToggle").addEventListener("change", async (e) => {
  await setDoc(doc(db, "site_config", "social_profile"), { newsletterEnabled: e.target.checked }, { merge: true });
  showToast(e.target.checked ? "Subscribe box enabled!" : "Subscribe box hidden.");
});

document.getElementById("slSubSearchInput").addEventListener("input", renderSubscribersTable);

function renderSubscribersTable() {
  const tb = document.getElementById("slSubscribersTableBody");
  const term = document.getElementById("slSubSearchInput").value.trim().toLowerCase();
  const list = allSubscribers.filter((s) => (s.email || "").toLowerCase().includes(term));

  if (!list.length) {
    tb.innerHTML = `<tr><td colspan="3" class="muted-text">No subscribers found.</td></tr>`;
    return;
  }

  tb.innerHTML = "";
  list.forEach((sub) => {
    const tr = document.createElement("tr");
    const dt = sub.subscribedAt ? new Date(sub.subscribedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "—";
    tr.innerHTML = `<td>${escapeHtml(sub.email)}</td><td>${dt}</td><td><button class="btn-icon-sm danger del-sub-btn"><i data-lucide="trash-2"></i></button></td>`;
    tr.querySelector(".del-sub-btn").addEventListener("click", async () => {
      if (!confirm(`Remove ${sub.email}?`)) return;
      await deleteDoc(doc(db, "newsletter_subscribers", sub.id));
      showToast("Subscriber removed.");
    });
    tb.appendChild(tr);
  });
  lucide.createIcons();
}

document.getElementById("slExportCsvBtn").addEventListener("click", () => {
  if (!allSubscribers.length) return showToast("No subscribers to export.");
  const rows = ["Email,SubscribedAt", ...allSubscribers.map((s) => `"${s.email}","${s.subscribedAt || ""}"`)];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
  a.download = `minecrafthangout-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  showToast("Subscribers CSV exported!");
});

document.getElementById("slSendNewsletterForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!allSubscribers.length) return showToast("No subscribers yet!");
  const subject = document.getElementById("slNlSubject").value.trim();
  const body = document.getElementById("slNlBody").value.trim();
  const resendKey = document.getElementById("slResendKey").value.trim();
  const footer = `\n\n---\nYou received this from MinecraftHangout (${PUBLIC_SITE_URL}). To unsubscribe, reply with "UNSUBSCRIBE".`;

  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "MinecraftHangout <onboarding@resend.dev>",
          to: allSubscribers.map((s) => s.email),
          subject,
          text: body + footer
        })
      });
      if (!res.ok) throw new Error("Resend API error");
      await logAdminAction("Newsletter Sent", `${subject} (${allSubscribers.length} subscribers)`);
      showToast(`Sent to ${allSubscribers.length} subscribers!`);
      e.target.reset();
    } catch {
      showToast("Resend API failed — opening default Mail app instead.");
    }
  } else {
    const bcc = allSubscribers.map((s) => s.email).join(",");
    window.open(`mailto:?bcc=${encodeURIComponent(bcc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + footer)}`);
    await logAdminAction("Newsletter Prepared", subject);
    showToast("Opened your Email app with all subscribers in BCC!");
  }
});

// ==========================================
// MODS, UPLOADS, PRODUCTS, POLLS, USERS, SITE CONTROL, LOGS
// ==========================================
const modEd = document.getElementById("modEdition");
modEd.addEventListener("change", () => document.getElementById("javaModFields").classList.toggle("hidden", modEd.value !== "Java"));
document.getElementById("modThumbFile").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f || f.size > 700 * 1024) return showToast("Under 700KB."); const r = new FileReader(); r.onload = (ev) => { modThumbDataUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("modForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const ed = modEd.value;
  const payload = { type: "Mod", edition: ed, title: document.getElementById("modTitle").value.trim(), subtitle: document.getElementById("modSubtitle").value.trim(), version: document.getElementById("modVersion").value.trim(), modrinthUrl: document.getElementById("modrinthUrl").value.trim(), curseforgeUrl: document.getElementById("curseforgeUrl").value.trim(), loader: ed === "Java" ? document.getElementById("modLoader").value : "", category: ed === "Java" ? document.getElementById("modCategory").value : "", environment: ed === "Java" ? document.getElementById("modEnvironment").value : "", thumb: modThumbDataUrl || document.getElementById("modThumbUrl").value.trim(), authorId: currentAdmin.uid, author: adminProfile?.displayName || "Admin" };
  if (editingModId) await updateDoc(doc(db, "mods", editingModId), payload);
  else await addDoc(collection(db, "mods"), { ...payload, featured: false, views: 0, likes: [], comments: [], createdAt: new Date().toISOString() });
  closeModal("modUploadModal"); showToast("Mod saved live!");
});
document.getElementById("searchMods").addEventListener("input", renderModsGrid);
document.getElementById("filterModEdition").addEventListener("change", renderModsGrid);
function renderModsGrid() {
  const g = document.getElementById("modsAdminGrid"); g.innerHTML = "";
  const t = document.getElementById("searchMods").value.trim().toLowerCase(), ed = document.getElementById("filterModEdition").value;
  allMods.filter((m) => (ed === "ALL" || (m.edition || "Java") === ed) && (m.title || "").toLowerCase().includes(t)).forEach((m) => {
    const c = document.createElement("div"); c.className = "item-card";
    c.innerHTML = `<div class="item-thumb">${m.thumb ? `<img src="${m.thumb}"/>` : `<i data-lucide="blocks"></i>`}</div><div class="item-body"><div class="item-title">${escapeHtml(m.title)} <span class="badge">${m.edition || "Java"}</span></div><div class="item-sub">${escapeHtml(m.version || "")} · ${m.views || 0} views</div><div class="item-actions"><button class="btn-icon-sm star-btn ${m.featured ? "starred" : ""}"><i data-lucide="star"></i></button><button class="btn-icon-sm edit-btn"><i data-lucide="pencil"></i></button><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i></button></div></div>`;
    c.querySelector(".star-btn").addEventListener("click", () => updateDoc(doc(db, "mods", m.id), { featured: !m.featured }));
    c.querySelector(".edit-btn").addEventListener("click", () => { editingModId = m.id; modEd.value = m.edition || "Java"; document.getElementById("javaModFields").classList.toggle("hidden", modEd.value !== "Java"); document.getElementById("modTitle").value = m.title || ""; document.getElementById("modSubtitle").value = m.subtitle || ""; document.getElementById("modVersion").value = m.version || ""; document.getElementById("modrinthUrl").value = m.modrinthUrl || ""; document.getElementById("curseforgeUrl").value = m.curseforgeUrl || ""; document.getElementById("modModalHeading").textContent = "Edit Mod"; openModal("modUploadModal"); });
    c.querySelector(".del-btn").addEventListener("click", () => confirm(`Delete "${m.title}"?`) && deleteDoc(doc(db, "mods", m.id)));
    g.appendChild(c);
  }); lucide.createIcons();
}

document.getElementById("uploadThumbFile").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f || f.size > 700 * 1024) return showToast("Under 700KB."); const r = new FileReader(); r.onload = (ev) => { uploadThumbDataUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("uploadAdminForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await addDoc(collection(db, "uploads"), { type: document.getElementById("uploadType").value, title: document.getElementById("uploadTitle").value.trim(), thumb: uploadThumbDataUrl || document.getElementById("uploadThumbUrl").value.trim(), authorId: currentAdmin.uid, author: adminProfile?.displayName || "Admin", isOwner: true, likes: [], comments: [], createdAt: new Date().toISOString() });
  closeModal("mediaUploadModal"); showToast("Published live!");
});
document.getElementById("filterUploadType").addEventListener("change", renderUploadsGrid);
function renderUploadsGrid() {
  const g = document.getElementById("uploadsAdminGrid"); g.innerHTML = "";
  const f = document.getElementById("filterUploadType").value;
  allUploads.filter((u) => f === "ALL" || u.type === f).forEach((item) => {
    const c = document.createElement("div"); c.className = "item-card";
    c.innerHTML = `<div class="item-thumb">${item.thumb ? `<img src="${item.thumb}"/>` : `<i data-lucide="image"></i>`}</div><div class="item-body"><div class="item-title">${escapeHtml(item.title)}</div><div class="item-sub">${item.type} · by ${escapeHtml(item.author || "User")}</div><div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div></div>`;
    c.querySelector(".del-btn").addEventListener("click", () => confirm("Delete?") && deleteDoc(doc(db, "uploads", item.id)));
    g.appendChild(c);
  }); lucide.createIcons();
}

document.getElementById("prodThumbFile").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f || f.size > 700 * 1024) return showToast("Under 700KB."); const r = new FileReader(); r.onload = (ev) => { prodThumbDataUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await addDoc(collection(db, "products"), { type: "Product", title: document.getElementById("prodTitle").value.trim(), price: document.getElementById("prodPrice").value.trim(), url: document.getElementById("prodUrl").value.trim(), thumb: prodThumbDataUrl || document.getElementById("prodThumbUrl").value.trim(), likes: [], createdAt: new Date().toISOString() });
  closeModal("productUploadModal"); showToast("Product published!");
});
function renderProductsGrid() {
  const g = document.getElementById("productsAdminGrid"); g.innerHTML = "";
  allProducts.forEach((p) => {
    const c = document.createElement("div"); c.className = "item-card";
    c.innerHTML = `<div class="item-thumb">${p.thumb ? `<img src="${p.thumb}"/>` : `<i data-lucide="shopping-bag"></i>`}</div><div class="item-body"><div class="item-title">${escapeHtml(p.title)}</div><div class="item-sub">${escapeHtml(p.price || "")}</div><div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div></div>`;
    c.querySelector(".del-btn").addEventListener("click", () => confirm("Delete product?") && deleteDoc(doc(db, "products", p.id)));
    g.appendChild(c);
  }); lucide.createIcons();
}

document.getElementById("pollType").addEventListener("change", (e) => document.getElementById("pollImagesWrap").classList.toggle("hidden", e.target.value !== "image"));
document.getElementById("pollOpt1File").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { pollOpt1ImgUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("pollOpt2File").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { pollOpt2ImgUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("pollForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const pt = document.getElementById("pollType").value;
  await addDoc(collection(db, "polls"), { pollType: pt, question: document.getElementById("pollQuestion").value.trim(), option1Text: document.getElementById("pollOpt1Text").value.trim(), option2Text: document.getElementById("pollOpt2Text").value.trim(), option1Img: pt === "image" ? pollOpt1ImgUrl : "", option2Img: pt === "image" ? pollOpt2ImgUrl : "", option1Votes: [], option2Votes: [], createdAt: new Date().toISOString() });
  closeModal("pollUploadModal"); showToast("Poll published!");
});
function renderPollsGrid() {
  const g = document.getElementById("pollsAdminGrid"); g.innerHTML = "";
  allPolls.forEach((p) => {
    const c = document.createElement("div"); c.className = "item-card";
    c.innerHTML = `<div class="item-body"><div class="item-title">${escapeHtml(p.question)}</div><div class="item-sub">${escapeHtml(p.option1Text)} (${p.option1Votes?.length || 0}) vs ${escapeHtml(p.option2Text)} (${p.option2Votes?.length || 0})</div><div class="item-actions"><button class="btn-icon-sm danger del-btn">Delete</button></div></div>`;
    c.querySelector(".del-btn").addEventListener("click", () => confirm("Delete poll?") && deleteDoc(doc(db, "polls", p.id)));
    g.appendChild(c);
  });
}

document.getElementById("searchUsers").addEventListener("input", renderUsersTable);
function renderUsersTable() {
  const tb = document.getElementById("usersTableBody"); tb.innerHTML = "";
  const t = document.getElementById("searchUsers").value.trim().toLowerCase();
  allUsers.filter((u) => (u.username || u.email || "").toLowerCase().includes(t)).forEach((u) => {
    const tr = document.createElement("tr"), isAdm = ADMIN_EMAILS.includes((u.email || "").toLowerCase());
    tr.innerHTML = `<td><strong>${escapeHtml(u.displayName || u.username)}</strong></td><td>@${escapeHtml(u.username || "")}</td><td>${escapeHtml(u.email || "")}</td><td><span class="badge ${u.banned ? "danger" : "success"}">${u.banned ? "Banned" : "Active"}</span></td><td>${isAdm ? `<span class="badge">Owner</span>` : `<button class="btn-icon-sm ban-btn">${u.banned ? "Unban" : "Ban"}</button>`}</td>`;
    const b = tr.querySelector(".ban-btn"); if (b) b.addEventListener("click", () => updateDoc(doc(db, "users", u.id), { banned: !u.banned }));
    tb.appendChild(tr);
  });
}

document.getElementById("siteControlForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await setDoc(doc(db, "site_config", "main"), { bannerEnabled: document.getElementById("bannerEnabledToggle").checked, bannerText: document.getElementById("bannerText").value.trim(), bannerLink: document.getElementById("bannerLink").value.trim(), maintenanceMode: document.getElementById("maintenanceToggle").checked, maintenanceMsg: document.getElementById("maintenanceMsg").value.trim() }, { merge: true });
  showToast("Site controls saved!");
});
document.getElementById("quickBackupBtn").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ socialProfile, socialLinks: allSocialLinks, subscribers: allSubscribers, mods: allMods, uploads: allUploads, products: allProducts, polls: allPolls, users: allUsers, siteConfig }, null, 2)], { type: "application/json" }));
  a.download = `mh-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
});
function renderLogs() { document.getElementById("logsTableBody").innerHTML = allLogs.map((l) => `<tr><td><span class="badge">${escapeHtml(l.action)}</span></td><td>${escapeHtml(l.details || "")}</td><td>${escapeHtml(l.admin || "")}</td><td>${new Date(l.createdAt).toLocaleTimeString("en-IN")}</td></tr>`).join(""); }
document.getElementById("clearLogsBtn").addEventListener("click", async () => { for (const l of allLogs) await deleteDoc(doc(db, "admin_logs", l.id)); showToast("Logs cleared."); });
