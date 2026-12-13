import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  onSnapshot,
  query,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ==========================================
// FIREBASE CONFIG
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyBfjZJPbDuH8Zay_kCufHherIGZQO-3h7s",
  authDomain: "minecrafthangout.firebaseapp.com",
  projectId: "minecrafthangout",
  storageBucket: "minecrafthangout.firebasestorage.app",
  messagingSenderId: "562545041004",
  appId: "1:562545041004:web:aaac70c33a5edd64530249",
  measurementId: "G-R6KRHR54SH"
};

const ADMIN_EMAILS = [
  "rehan18122006@gmail.com",
  "mirzarehanbaig18122006@gmail.com"
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

lucide.createIcons();

// ==========================================
// GLOBAL STATE
// ==========================================
let currentAdmin = null;
let adminProfile = null;
let pendingAvatarDataUrl = "";

let allMods = [];
let allUploads = [];
let allPolls = [];
let allUsers = [];
let allLogs = [];
let siteConfig = {};

let editingModId = null;
let modThumbDataUrl = "";
let selectedModIds = new Set();

let editingUploadId = null;
let uploadThumbDataUrl = "";
let selectedUploadIds = new Set();

let pollOpt1ImgUrl = "";
let pollOpt2ImgUrl = "";

// ==========================================
// TOAST & ACTIVITY LOGGER
// ==========================================
const toastEl = document.getElementById("toast");
let toastTimer;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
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
  } catch { /* ignore */ }
}

function updateClock() {
  const el = document.getElementById("liveClock");
  if (el) el.textContent = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
setInterval(updateClock, 1000);
updateClock();

// ==========================================
// THEME & LANGUAGE
// ==========================================
const htmlEl = document.documentElement;
const themeCards = document.querySelectorAll(".theme-card");
const themeOptionsBox = document.getElementById("themeOptions");
const systemThemeToggle = document.getElementById("systemThemeToggle");
const systemPref = window.matchMedia("(prefers-color-scheme: dark)");

function applyTheme(theme) {
  htmlEl.setAttribute("data-theme", theme);
  themeCards.forEach((c) => c.classList.toggle("active", c.dataset.themeChoice === theme));
  const icon = document.getElementById("themeIcon");
  if (icon) {
    icon.setAttribute("data-lucide", theme === "dark" ? "sun" : "moon");
    lucide.createIcons();
  }
}

function syncSystemTheme() {
  if (systemThemeToggle.checked) applyTheme(systemPref.matches ? "dark" : "light");
}

themeCards.forEach((card) => {
  card.addEventListener("click", () => {
    if (systemThemeToggle.checked) return;
    const chosen = card.dataset.themeChoice;
    applyTheme(chosen);
    localStorage.setItem("mh_theme", chosen);
    showToast(`Switched to ${chosen === "dark" ? "Dark" : "Light"} Mode`);
  });
});

document.getElementById("themeToggleBtn").addEventListener("click", () => {
  systemThemeToggle.checked = false;
  localStorage.setItem("mh_use_system_theme", "false");
  themeOptionsBox.classList.remove("disabled");
  const next = htmlEl.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem("mh_theme", next);
});

systemThemeToggle.addEventListener("change", () => {
  const useSystem = systemThemeToggle.checked;
  localStorage.setItem("mh_use_system_theme", String(useSystem));
  themeOptionsBox.classList.toggle("disabled", useSystem);
  if (useSystem) { syncSystemTheme(); showToast("Using system theme"); }
  else applyTheme(localStorage.getItem("mh_theme") || "dark");
});

systemPref.addEventListener("change", syncSystemTheme);

(function initTheme() {
  const useSystem = localStorage.getItem("mh_use_system_theme") === "true";
  systemThemeToggle.checked = useSystem;
  themeOptionsBox.classList.toggle("disabled", useSystem);
  if (useSystem) syncSystemTheme();
  else applyTheme(localStorage.getItem("mh_theme") || "dark");
})();

document.querySelectorAll(".lang-option").forEach((option) => {
  const radio = option.querySelector("input");
  const savedLang = localStorage.getItem("mh_lang") || "en";
  if (radio.value === savedLang) {
    radio.checked = true;
    document.querySelectorAll(".lang-option").forEach((o) => o.classList.remove("active"));
    option.classList.add("active");
  }
  radio.addEventListener("change", () => {
    document.querySelectorAll(".lang-option").forEach((o) => o.classList.remove("active"));
    option.classList.add("active");
    localStorage.setItem("mh_lang", radio.value);
    showToast(`Language set to ${option.querySelector("strong").textContent}`);
  });
});

document.querySelectorAll(".settings-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.settingsTab;
    document.querySelectorAll(".settings-tab").forEach((t) => t.classList.toggle("active", t === tab));
    document.querySelectorAll(".settings-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${target}`));
  });
});

// ==========================================
// NAVIGATION & GLOBAL SEARCH
// ==========================================
const tabTitles = {
  dashboard: "Dashboard",
  mods: "Mods Manager",
  uploads: "PNGs & Community",
  polls: "Polls Manager",
  users: "Registered Users",
  sitecontrol: "Site Control",
  logs: "Activity Logs",
  settings: "Settings"
};

function switchTab(tabName) {
  document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
  document.querySelectorAll(".tab-section").forEach((sec) => sec.classList.toggle("active", sec.id === `tab-${tabName}`));
  document.getElementById("topbarTitle").textContent = tabTitles[tabName] || "Admin";
  document.body.classList.remove("sidebar-open");
}

document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
document.getElementById("sidebarProfileClick").addEventListener("click", () => switchTab("settings"));

document.querySelectorAll("[data-quick]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const a = btn.dataset.quick;
    if (a === "add-mod") switchTab("mods");
    if (a === "add-png") switchTab("uploads");
    if (a === "add-poll") switchTab("polls");
  });
});

document.getElementById("menuToggleBtn").addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
document.getElementById("sidebarBackdrop").addEventListener("click", () => document.body.classList.remove("sidebar-open"));

const globalSearchInput = document.getElementById("globalSearchInput");
const globalSearchResults = document.getElementById("globalSearchResults");

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); globalSearchInput.focus(); }
  else if (e.key === "Escape") globalSearchResults.classList.add("hidden");
});

globalSearchInput.addEventListener("input", () => {
  const q = globalSearchInput.value.trim().toLowerCase();
  if (!q) return globalSearchResults.classList.add("hidden");

  const hits = [
    ...allMods.filter((m) => (m.title || "").toLowerCase().includes(q)).map((m) => ({ label: m.title, tag: "Mod", tab: "mods" })),
    ...allUploads.filter((u) => (u.title || "").toLowerCase().includes(q)).map((u) => ({ label: u.title, tag: u.type, tab: "uploads" })),
    ...allPolls.filter((p) => (p.question || "").toLowerCase().includes(q)).map((p) => ({ label: p.question, tag: "Poll", tab: "polls" })),
    ...allUsers.filter((u) => (u.username || u.email || "").toLowerCase().includes(q)).map((u) => ({ label: u.displayName || u.username, tag: "User", tab: "users" }))
  ].slice(0, 8);

  globalSearchResults.innerHTML = hits.length
    ? hits.map((h) => `<div class="search-result-item" data-go="${h.tab}"><span>${h.label}</span><span class="badge">${h.tag}</span></div>`).join("")
    : `<div class="search-result-item"><span class="muted-text">No matches found</span></div>`;

  globalSearchResults.querySelectorAll("[data-go]").forEach((el) => {
    el.addEventListener("click", () => { switchTab(el.dataset.go); globalSearchResults.classList.add("hidden"); globalSearchInput.value = ""; });
  });
  globalSearchResults.classList.remove("hidden");
});

document.addEventListener("click", (e) => {
  if (!globalSearchInput.contains(e.target) && !globalSearchResults.contains(e.target)) globalSearchResults.classList.add("hidden");
});

// ==========================================
// AUTHENTICATION & ADMIN PROFILE
// ==========================================
const loginGate = document.getElementById("loginGate");
const adminApp = document.getElementById("adminApp");
const loginError = document.getElementById("loginError");

document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.classList.add("hidden");
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;

  if (!ADMIN_EMAILS.includes(email)) {
    loginError.textContent = "Access denied. This email is not an admin.";
    loginError.classList.remove("hidden");
    return;
  }
  try { await signInWithEmailAndPassword(auth, email, password); }
  catch { loginError.textContent = "Invalid email or password."; loginError.classList.remove("hidden"); }
});

document.getElementById("adminLogoutBtn").addEventListener("click", async () => { await signOut(auth); showToast("Logged out."); });

let listenersStarted = false;

onAuthStateChanged(auth, async (user) => {
  if (user && ADMIN_EMAILS.includes((user.email || "").toLowerCase())) {
    currentAdmin = user;
    loginGate.classList.add("hidden");
    adminApp.classList.remove("hidden");
    await loadAdminProfile(user);
    if (!listenersStarted) { startRealtimeListeners(); listenersStarted = true; }
    lucide.createIcons();
  } else {
    currentAdmin = null;
    if (user) signOut(auth);
    adminApp.classList.add("hidden");
    loginGate.classList.remove("hidden");
  }
});

async function loadAdminProfile(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) adminProfile = snap.data();
  else {
    const fallback = user.email.split("@")[0];
    adminProfile = { id: user.uid, displayName: fallback, username: fallback, usernameLower: fallback.toLowerCase(), email: user.email, bio: "", avatar: "", provider: "email", collections: [], createdAt: new Date().toISOString() };
    await setDoc(ref, adminProfile);
  }
  renderAdminProfileUI();
}

function renderAdminProfileUI() {
  if (!adminProfile) return;
  const name = adminProfile.displayName || adminProfile.username || "Admin";
  pendingAvatarDataUrl = adminProfile.avatar || "";

  document.getElementById("sidebarAdminName").textContent = name;
  document.getElementById("sidebarAdminEmail").textContent = `@${adminProfile.username}`;
  document.getElementById("sidebarAvatar").innerHTML = adminProfile.avatar ? `<img src="${adminProfile.avatar}" alt="${name}" />` : name.charAt(0).toUpperCase();
  document.getElementById("profileAvatarPreview").innerHTML = adminProfile.avatar ? `<img src="${adminProfile.avatar}" alt="${name}" />` : name.charAt(0).toUpperCase();
  document.getElementById("profileDisplayName").value = adminProfile.displayName || "";
  document.getElementById("profileUsername").value = adminProfile.username || "";
  document.getElementById("profileBio").value = adminProfile.bio || "";
  document.getElementById("profileEmailReadonly").value = adminProfile.email || currentAdmin.email;
}

document.getElementById("profileAvatarFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 600 * 1024) return showToast("Image too large! Keep under 600KB.");
  const reader = new FileReader();
  reader.onload = (ev) => { pendingAvatarDataUrl = ev.target.result; document.getElementById("profileAvatarPreview").innerHTML = `<img src="${pendingAvatarDataUrl}" alt="Avatar" />`; };
  reader.readAsDataURL(file);
});

document.getElementById("removeAvatarBtn").addEventListener("click", () => {
  pendingAvatarDataUrl = "";
  const name = document.getElementById("profileDisplayName").value || "A";
  document.getElementById("profileAvatarPreview").textContent = name.charAt(0).toUpperCase();
});

document.getElementById("adminProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentAdmin) return;
  const displayName = document.getElementById("profileDisplayName").value.trim();
  const username = document.getElementById("profileUsername").value.trim();
  const bio = document.getElementById("profileBio").value.trim();

  try {
    await setDoc(doc(db, "users", currentAdmin.uid), { displayName, username, usernameLower: username.toLowerCase(), bio, avatar: pendingAvatarDataUrl || "" }, { merge: true });
    adminProfile = { ...adminProfile, displayName, username, usernameLower: username.toLowerCase(), bio, avatar: pendingAvatarDataUrl || "" };
    renderAdminProfileUI();
    await logAdminAction("Profile Updated", `Updated name to "${displayName}" (@${username})`);
    showToast("Profile synced to both websites!");
  } catch { showToast("Failed to save profile (keep avatar under 600KB)."); }
});

// ==========================================
// REAL-TIME LISTENERS
// ==========================================
function startRealtimeListeners() {
  onSnapshot(query(collection(db, "mods"), orderBy("createdAt", "desc")), (snap) => {
    allMods = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateDashboard();
    renderModsGrid();
  });

  onSnapshot(query(collection(db, "uploads"), orderBy("createdAt", "desc")), (snap) => {
    allUploads = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateDashboard();
    renderUploadsGrid();
  });

  onSnapshot(query(collection(db, "polls"), orderBy("createdAt", "desc")), (snap) => {
    allPolls = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateDashboard();
    renderPollsAdminGrid();
  });

  onSnapshot(collection(db, "users"), (snap) => {
    allUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateDashboard();
    renderUsersTable();
  });

  onSnapshot(doc(db, "site_config", "main"), (snap) => {
    if (snap.exists()) {
      siteConfig = snap.data();
      document.getElementById("bannerEnabledToggle").checked = Boolean(siteConfig.bannerEnabled);
      document.getElementById("bannerText").value = siteConfig.bannerText || "";
      document.getElementById("bannerLink").value = siteConfig.bannerLink || "";
      document.getElementById("maintenanceToggle").checked = Boolean(siteConfig.maintenanceMode);
      document.getElementById("maintenanceMsg").value = siteConfig.maintenanceMsg || "";
    }
  });

  onSnapshot(query(collection(db, "admin_logs"), orderBy("createdAt", "desc"), limit(30)), (snap) => {
    allLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderLogsTable();
  });
}

// ==========================================
// DASHBOARD
// ==========================================
function updateDashboard() {
  const pngCount = allUploads.filter((u) => u.type === "PNG").length;
  const featuredMods = allMods.filter((m) => m.featured).length;
  const bannedUsers = allUsers.filter((u) => u.banned).length;

  document.getElementById("statMods").textContent = allMods.length;
  document.getElementById("statFeaturedMods").textContent = `${featuredMods} featured`;
  document.getElementById("statPngs").textContent = pngCount;
  document.getElementById("statPolls").textContent = allPolls.length;
  document.getElementById("statUsers").textContent = allUsers.length;
  document.getElementById("statBannedUsers").textContent = `${bannedUsers} banned`;

  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgeUploads").textContent = allUploads.length;
  document.getElementById("badgePolls").textContent = allPolls.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;

  const combined = [...allMods, ...allUploads].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 6);
  const tbody = document.getElementById("recentActivityBody");
  tbody.innerHTML = combined.length
    ? combined.map((item) => {
        const d = item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "—";
        return `<tr><td><strong>${item.title || "Untitled"}</strong></td><td><span class="badge">${item.type || "Item"}</span></td><td>${item.author || "Admin"}</td><td>${d}</td></tr>`;
      }).join("")
    : `<tr><td colspan="4" class="empty-cell">No activity yet.</td></tr>`;
}

// ==========================================
// POLLS MANAGER (TEXT & IMAGE POLLS)
// ==========================================
const pollTypeSelect = document.getElementById("pollType");
const pollImagesWrap = document.getElementById("pollImagesWrap");

pollTypeSelect.addEventListener("change", () => {
  pollImagesWrap.classList.toggle("hidden", pollTypeSelect.value !== "image");
});

document.getElementById("pollOpt1File").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 400 * 1024) return showToast("Keep poll option image under 400KB.");
  const r = new FileReader();
  r.onload = (ev) => { pollOpt1ImgUrl = ev.target.result; };
  r.readAsDataURL(file);
});

document.getElementById("pollOpt2File").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 400 * 1024) return showToast("Keep poll option image under 400KB.");
  const r = new FileReader();
  r.onload = (ev) => { pollOpt2ImgUrl = ev.target.result; };
  r.readAsDataURL(file);
});

document.getElementById("pollForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pollType = pollTypeSelect.value;
  const question = document.getElementById("pollQuestion").value.trim();
  const option1Text = document.getElementById("pollOpt1Text").value.trim();
  const option2Text = document.getElementById("pollOpt2Text").value.trim();

  try {
    await addDoc(collection(db, "polls"), {
      pollType,
      question,
      option1Text,
      option2Text,
      option1Img: pollType === "image" ? pollOpt1ImgUrl : "",
      option2Img: pollType === "image" ? pollOpt2ImgUrl : "",
      option1Votes: [],
      option2Votes: [],
      author: adminProfile?.displayName || currentAdmin.email,
      createdAt: new Date().toISOString()
    });
    e.target.reset();
    pollOpt1ImgUrl = "";
    pollOpt2ImgUrl = "";
    pollImagesWrap.classList.add("hidden");
    await logAdminAction("Poll Created", question);
    showToast("Poll published live!");
  } catch {
    showToast("Failed to publish poll.");
  }
});

function renderPollsAdminGrid() {
  const grid = document.getElementById("pollsAdminGrid");
  if (!grid) return;
  grid.innerHTML = "";

  if (!allPolls.length) return (grid.innerHTML = `<p class="muted-text">No polls created yet.</p>`);

  allPolls.forEach((poll) => {
    const v1 = (poll.option1Votes || []).length;
    const v2 = (poll.option2Votes || []).length;
    const total = v1 + v2;
    const pct1 = total ? Math.round((v1 / total) * 100) : 0;
    const pct2 = total ? Math.round((v2 / total) * 100) : 0;

    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `
      <div class="item-body">
        <div class="item-title">${poll.question}</div>
        <div class="item-sub"><span class="badge">${poll.pollType === "image" ? "Image Poll" : "Text Poll"}</span> · ${total} total votes</div>
        <div class="item-sub">1. ${poll.option1Text} — <strong>${pct1}%</strong> (${v1})</div>
        <div class="item-sub">2. ${poll.option2Text} — <strong>${pct2}%</strong> (${v2})</div>
        <div class="item-actions">
          <button class="btn-icon-sm danger del-poll-btn"><i data-lucide="trash-2"></i> Delete Poll</button>
        </div>
      </div>
    `;

    card.querySelector(".del-poll-btn").addEventListener("click", async () => {
      if (!confirm(`Delete poll "${poll.question}"?`)) return;
      await deleteDoc(doc(db, "polls", poll.id));
      await logAdminAction("Poll Deleted", poll.question);
      showToast("Poll deleted.");
    });

    grid.appendChild(card);
  });
  lucide.createIcons();
}

// ==========================================
// MODS CRUD
// ==========================================
document.getElementById("modThumbFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 700 * 1024) return showToast("Image over 700KB! Compress it first.");
  const reader = new FileReader();
  reader.onload = (ev) => {
    modThumbDataUrl = ev.target.result;
    document.getElementById("modPreviewImg").src = modThumbDataUrl;
    document.getElementById("modPreviewInfo").textContent = `${file.name} (${Math.round(file.size / 1024)}KB)`;
    document.getElementById("modPreviewWrap").classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

function resetModForm() {
  editingModId = null;
  modThumbDataUrl = "";
  document.getElementById("modForm").reset();
  document.getElementById("modPreviewWrap").classList.add("hidden");
  document.getElementById("modFormHeading").textContent = "Add New Mod";
  document.getElementById("modSubmitText").textContent = "Publish Mod Live";
  document.getElementById("cancelModEditBtn").classList.add("hidden");
}

document.getElementById("cancelModEditBtn").addEventListener("click", resetModForm);

document.getElementById("modForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    type: "Mod",
    title: document.getElementById("modTitle").value.trim(),
    subtitle: document.getElementById("modSubtitle").value.trim(),
    version: document.getElementById("modVersion").value.trim(),
    url: document.getElementById("modUrl").value.trim() || "#",
    thumb: modThumbDataUrl || document.getElementById("modThumbUrl").value.trim(),
    authorId: currentAdmin.uid,
    author: adminProfile?.displayName || currentAdmin.email.split("@")[0]
  };

  try {
    if (editingModId) {
      await updateDoc(doc(db, "mods", editingModId), payload);
      await logAdminAction("Mod Edited", payload.title);
      showToast(`Mod "${payload.title}" updated!`);
    } else {
      await addDoc(collection(db, "mods"), { ...payload, featured: false, createdAt: new Date().toISOString() });
      await logAdminAction("Mod Published", payload.title);
      showToast(`Mod "${payload.title}" published!`);
    }
    resetModForm();
  } catch { showToast("Error saving mod."); }
});

document.getElementById("bulkDeleteModsBtn").addEventListener("click", async () => {
  if (!confirm(`Delete ${selectedModIds.size} selected mods permanently?`)) return;
  for (const id of selectedModIds) await deleteDoc(doc(db, "mods", id));
  await logAdminAction("Bulk Delete Mods", `Deleted ${selectedModIds.size} mods`);
  selectedModIds.clear();
  updateBulkModUI();
  showToast("Selected mods deleted.");
});

function updateBulkModUI() {
  document.getElementById("selectedModsCount").textContent = selectedModIds.size;
  document.getElementById("bulkDeleteModsBtn").classList.toggle("hidden", selectedModIds.size === 0);
}

document.getElementById("searchMods").addEventListener("input", renderModsGrid);

function renderModsGrid() {
  const grid = document.getElementById("modsAdminGrid");
  const term = document.getElementById("searchMods").value.trim().toLowerCase();
  const filtered = allMods.filter((m) => (m.title || "").toLowerCase().includes(term));

  grid.innerHTML = "";
  if (!filtered.length) return (grid.innerHTML = `<p class="muted-text">No mods found.</p>`);

  filtered.forEach((mod) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `
      <input type="checkbox" class="item-select-cb" ${selectedModIds.has(mod.id) ? "checked" : ""} />
      <div class="item-thumb">${mod.thumb ? `<img src="${mod.thumb}" alt="${mod.title}" />` : `<i data-lucide="blocks"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${mod.title} ${mod.version ? `<span class="badge">${mod.version}</span>` : ""}</div>
        <div class="item-sub">${mod.subtitle || "No description"}</div>
        <div class="item-actions">
          <button class="btn-icon-sm star-btn ${mod.featured ? "starred" : ""}" title="Feature"><i data-lucide="star"></i></button>
          <button class="btn-icon-sm edit-btn" title="Edit"><i data-lucide="pencil"></i></button>
          <button class="btn-icon-sm dup-btn" title="Duplicate"><i data-lucide="copy"></i></button>
          <button class="btn-icon-sm danger del-btn" title="Delete"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `;

    card.querySelector(".item-select-cb").addEventListener("change", (e) => {
      e.target.checked ? selectedModIds.add(mod.id) : selectedModIds.delete(mod.id);
      updateBulkModUI();
    });
    card.querySelector(".star-btn").addEventListener("click", async () => { await updateDoc(doc(db, "mods", mod.id), { featured: !mod.featured }); showToast(mod.featured ? "Unpinned." : "Pinned!"); });
    card.querySelector(".dup-btn").addEventListener("click", async () => { const { id, ...copy } = mod; await addDoc(collection(db, "mods"), { ...copy, title: `${mod.title} (Copy)`, createdAt: new Date().toISOString() }); showToast("Mod duplicated!"); });
    card.querySelector(".edit-btn").addEventListener("click", () => {
      editingModId = mod.id;
      document.getElementById("modTitle").value = mod.title || "";
      document.getElementById("modSubtitle").value = mod.subtitle || "";
      document.getElementById("modVersion").value = mod.version || "";
      document.getElementById("modUrl").value = mod.url || "";
      document.getElementById("modThumbUrl").value = mod.thumb?.startsWith("http") ? mod.thumb : "";
      modThumbDataUrl = mod.thumb?.startsWith("data:") ? mod.thumb : "";
      document.getElementById("modFormHeading").textContent = "Edit Mod";
      document.getElementById("modSubmitText").textContent = "Update Mod Live";
      document.getElementById("cancelModEditBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    card.querySelector(".del-btn").addEventListener("click", async () => {
      if (!confirm(`Delete mod "${mod.title}"?`)) return;
      await deleteDoc(doc(db, "mods", mod.id));
      await logAdminAction("Mod Deleted", mod.title);
      showToast(`Deleted "${mod.title}".`);
    });
    grid.appendChild(card);
  });
  lucide.createIcons();
}

// ==========================================
// UPLOADS (PNG & COMMUNITY POST) CRUD
// ==========================================
document.getElementById("uploadThumbFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 700 * 1024) return showToast("Image over 700KB! Compress it first.");
  const reader = new FileReader();
  reader.onload = (ev) => {
    uploadThumbDataUrl = ev.target.result;
    document.getElementById("uploadPreviewImg").src = uploadThumbDataUrl;
    document.getElementById("uploadPreviewInfo").textContent = `${file.name} (${Math.round(file.size / 1024)}KB)`;
    document.getElementById("uploadPreviewWrap").classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});

function resetUploadForm() {
  editingUploadId = null;
  uploadThumbDataUrl = "";
  document.getElementById("uploadAdminForm").reset();
  document.getElementById("uploadPreviewWrap").classList.add("hidden");
  document.getElementById("uploadFormHeading").textContent = "Add PNG / Community Post";
  document.getElementById("uploadSubmitText").textContent = "Publish Live";
  document.getElementById("cancelUploadEditBtn").classList.add("hidden");
}

document.getElementById("cancelUploadEditBtn").addEventListener("click", resetUploadForm);

document.getElementById("uploadAdminForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    type: document.getElementById("uploadType").value,
    title: document.getElementById("uploadTitle").value.trim(),
    thumb: uploadThumbDataUrl || document.getElementById("uploadThumbUrl").value.trim(),
    authorId: currentAdmin.uid,
    author: adminProfile?.displayName || currentAdmin.email.split("@")[0]
  };

  try {
    if (editingUploadId) {
      await updateDoc(doc(db, "uploads", editingUploadId), payload);
      await logAdminAction("Upload Edited", payload.title);
      showToast(`Updated "${payload.title}"!`);
    } else {
      await addDoc(collection(db, "uploads"), { ...payload, featured: false, createdAt: new Date().toISOString() });
      await logAdminAction("Upload Published", payload.title);
      showToast(`Published "${payload.title}"!`);
    }
    resetUploadForm();
  } catch { showToast("Error saving upload."); }
});

document.getElementById("bulkDeleteUploadsBtn").addEventListener("click", async () => {
  if (!confirm(`Delete ${selectedUploadIds.size} selected uploads permanently?`)) return;
  for (const id of selectedUploadIds) await deleteDoc(doc(db, "uploads", id));
  await logAdminAction("Bulk Delete Uploads", `Deleted ${selectedUploadIds.size} uploads`);
  selectedUploadIds.clear();
  updateBulkUploadUI();
  showToast("Selected uploads deleted.");
});

function updateBulkUploadUI() {
  document.getElementById("selectedUploadsCount").textContent = selectedUploadIds.size;
  document.getElementById("bulkDeleteUploadsBtn").classList.toggle("hidden", selectedUploadIds.size === 0);
}

document.getElementById("filterUploadType").addEventListener("change", renderUploadsGrid);
document.getElementById("searchUploads").addEventListener("input", renderUploadsGrid);

function renderUploadsGrid() {
  const grid = document.getElementById("uploadsAdminGrid");
  const filter = document.getElementById("filterUploadType").value;
  const term = document.getElementById("searchUploads").value.trim().toLowerCase();
  const filtered = allUploads.filter((u) => (filter === "ALL" || u.type === filter) && (u.title || "").toLowerCase().includes(term));

  grid.innerHTML = "";
  if (!filtered.length) return (grid.innerHTML = `<p class="muted-text">No uploads found.</p>`);

  filtered.forEach((item) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `
      <input type="checkbox" class="item-select-cb" ${selectedUploadIds.has(item.id) ? "checked" : ""} />
      <div class="item-thumb">${item.thumb ? `<img src="${item.thumb}" alt="${item.title}" />` : `<i data-lucide="image"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${item.title}</div>
        <div class="item-sub"><span class="badge">${item.type}</span> · by ${item.author || "User"}</div>
        <div class="item-actions">
          <button class="btn-icon-sm star-btn ${item.featured ? "starred" : ""}" title="Feature"><i data-lucide="star"></i></button>
          <button class="btn-icon-sm edit-btn" title="Edit"><i data-lucide="pencil"></i></button>
          <button class="btn-icon-sm dup-btn" title="Duplicate"><i data-lucide="copy"></i></button>
          <button class="btn-icon-sm danger del-btn" title="Delete"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `;

    card.querySelector(".item-select-cb").addEventListener("change", (e) => {
      e.target.checked ? selectedUploadIds.add(item.id) : selectedUploadIds.delete(item.id);
      updateBulkUploadUI();
    });
    card.querySelector(".star-btn").addEventListener("click", async () => { await updateDoc(doc(db, "uploads", item.id), { featured: !item.featured }); showToast(item.featured ? "Unpinned." : "Pinned!"); });
    card.querySelector(".dup-btn").addEventListener("click", async () => { const { id, ...copy } = item; await addDoc(collection(db, "uploads"), { ...copy, title: `${item.title} (Copy)`, createdAt: new Date().toISOString() }); showToast("Duplicated!"); });
    card.querySelector(".edit-btn").addEventListener("click", () => {
      editingUploadId = item.id;
      document.getElementById("uploadType").value = item.type === "Community" ? "Community" : "PNG";
      document.getElementById("uploadTitle").value = item.title || "";
      document.getElementById("uploadThumbUrl").value = item.thumb?.startsWith("http") ? item.thumb : "";
      uploadThumbDataUrl = item.thumb?.startsWith("data:") ? item.thumb : "";
      document.getElementById("uploadFormHeading").textContent = "Edit Upload";
      document.getElementById("uploadSubmitText").textContent = "Update Live";
      document.getElementById("cancelUploadEditBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    card.querySelector(".del-btn").addEventListener("click", async () => {
      if (!confirm(`Delete "${item.title}"?`)) return;
      await deleteDoc(doc(db, "uploads", item.id));
      await logAdminAction("Upload Deleted", item.title);
      showToast(`Deleted "${item.title}".`);
    });
    grid.appendChild(card);
  });
  lucide.createIcons();
}

// ==========================================
// USERS, SITE CONTROL, BACKUP, LOGS
// ==========================================
document.getElementById("searchUsers").addEventListener("input", renderUsersTable);

function renderUsersTable() {
  const tbody = document.getElementById("usersTableBody");
  const term = document.getElementById("searchUsers").value.trim().toLowerCase();
  const filtered = allUsers.filter((u) => (u.displayName || "").toLowerCase().includes(term) || (u.username || "").toLowerCase().includes(term) || (u.email || "").toLowerCase().includes(term));

  if (!filtered.length) return (tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No users found.</td></tr>`);
  tbody.innerHTML = "";

  filtered.forEach((u) => {
    const tr = document.createElement("tr");
    const isSelfAdmin = ADMIN_EMAILS.includes((u.email || "").toLowerCase());
    const colCount = Array.isArray(u.collections) ? u.collections.length : 0;

    tr.innerHTML = `
      <td><strong>${u.displayName || u.username || "User"}</strong></td>
      <td>@${u.username || "—"}</td>
      <td>${u.email || "—"}</td>
      <td>${colCount}</td>
      <td>${u.banned ? `<span class="badge danger">Banned</span>` : `<span class="badge success">Active</span>`}</td>
      <td>${isSelfAdmin ? `<span class="badge">Admin</span>` : `<button class="btn-icon-sm ${u.banned ? "" : "danger"} ban-btn">${u.banned ? "Unban" : "Ban"}</button>`}</td>
    `;

    const banBtn = tr.querySelector(".ban-btn");
    if (banBtn) {
      banBtn.addEventListener("click", async () => {
        await updateDoc(doc(db, "users", u.id), { banned: !u.banned });
        await logAdminAction(u.banned ? "User Unbanned" : "User Banned", u.email);
        showToast(u.banned ? "User unbanned." : "User banned.");
      });
    }
    tbody.appendChild(tr);
  });
}

document.getElementById("siteControlForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    bannerEnabled: document.getElementById("bannerEnabledToggle").checked,
    bannerText: document.getElementById("bannerText").value.trim(),
    bannerLink: document.getElementById("bannerLink").value.trim(),
    maintenanceMode: document.getElementById("maintenanceToggle").checked,
    maintenanceMsg: document.getElementById("maintenanceMsg").value.trim(),
    updatedAt: new Date().toISOString()
  };
  await setDoc(doc(db, "site_config", "main"), payload, { merge: true });
  await logAdminAction("Site Control Updated", `Banner: ${payload.bannerEnabled}, Maintenance: ${payload.maintenanceMode}`);
  showToast("Site controls saved live!");
});

function exportBackupJSON() {
  const data = { exportedAt: new Date().toISOString(), mods: allMods, uploads: allUploads, polls: allPolls, users: allUsers, siteConfig };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `minecrafthangout-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast("Backup JSON downloaded!");
}

document.getElementById("exportBackupBtn").addEventListener("click", exportBackupJSON);
document.getElementById("quickBackupBtn").addEventListener("click", exportBackupJSON);

function renderLogsTable() {
  const tbody = document.getElementById("logsTableBody");
  if (!allLogs.length) return (tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">No logs yet.</td></tr>`);
  tbody.innerHTML = allLogs.map((l) => {
    const t = l.createdAt ? new Date(l.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
    return `<tr><td><span class="badge">${l.action}</span></td><td>${l.details || "—"}</td><td>${l.admin || "Admin"}</td><td>${t}</td></tr>`;
  }).join("");
}

document.getElementById("clearLogsBtn").addEventListener("click", async () => {
  if (!confirm("Clear all visible activity logs?")) return;
  for (const l of allLogs) await deleteDoc(doc(db, "admin_logs", l.id));
  showToast("Activity logs cleared.");
});
