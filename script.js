import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, setDoc, getDoc, addDoc, updateDoc, deleteDoc,
  collection, onSnapshot, query, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
// GLOBAL STATE & HELPERS
// ==========================================
let currentAdmin = null;
let adminProfile = null;
let pendingAvatarDataUrl = "";

let allMods = [];
let allUploads = [];
let allProducts = [];
let allPolls = [];
let allUsers = [];
let allLogs = [];
let siteConfig = {};

let allSocialLinks = [];
let allSubscribers = [];
let dailyStatsList = [];
let socialTotals = {};
let socialProfile = {
  name: "Rehan",
  bio: "Minecraft Content Creator & Web Developer from Hyderabad. Mods, PNGs, Royal SMP & Gaming!",
  avatar: "",
  showVerified: true,
  newsletterEnabled: true,
  ignoreAdminTraffic: true,
  socials: {}
};

// Form / Modal Upload Buffers
let editingSocialLinkId = null;
let slCustomIconDataUrl = "";
let slAvatarDataUrl = "";

let editingModId = null;
let modThumbDataUrl = "";
let pngThumbDataUrl = "";
let commThumbDataUrl = "";
let prodThumbDataUrl = "";
let pollOpt1ImgUrl = "";
let pollOpt2ImgUrl = "";

const toastEl = document.getElementById("toast");
let toastTimer;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
}

// ==========================================
// MODAL CLOSE + UNSAVED INPUT CONFIRMATION GUARD
// ==========================================
const modalInitialSnapshots = new Map();
let pendingCloseModalId = null;

function getModalSnapshot(modalEl) {
  const fields = modalEl.querySelectorAll("form input, form textarea, form select");
  return Array.from(fields).map((el, idx) => {
    const key = el.id || el.name || `field_${idx}`;
    if (el.type === "file") return `${key}:files=${el.files ? el.files.length : 0}`;
    if (el.type === "checkbox" || el.type === "radio") return `${key}:checked=${el.checked}`;
    return `${key}:val=${el.value}`;
  }).join("|");
}

function captureModalSnapshot(id) {
  const el = document.getElementById(id);
  if (!el) return;
  modalInitialSnapshots.set(id, getModalSnapshot(el));
}

function isModalFormDirty(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  const forms = el.querySelectorAll("form");
  if (!forms.length) return false;

  const initial = modalInitialSnapshots.get(id) ?? "";
  const current = getModalSnapshot(el);
  if (current !== initial) return true;

  for (const f of el.querySelectorAll("form input, form textarea")) {
    if (f.type === "file" && f.files?.length > 0) return true;
    if (f.type !== "hidden" && f.type !== "file" && f.value.length > 0 && initial === "") return true;
  }
  return false;
}

function forceCloseModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("open");
  modalInitialSnapshots.delete(id);
  el.querySelectorAll("form").forEach((f) => f.reset());
}

function requestCloseModal(id) {
  if (id === "discardConfirmModal") {
    document.getElementById("discardConfirmModal")?.classList.remove("open");
    pendingCloseModalId = null;
    return;
  }
  if (isModalFormDirty(id)) {
    pendingCloseModalId = id;
    document.getElementById("discardConfirmModal").classList.add("open");
    lucide.createIcons();
    return;
  }
  forceCloseModal(id);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("open");
  captureModalSnapshot(id);
  lucide.createIcons();
}

function closeModal(id) {
  forceCloseModal(id);
}

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => requestCloseModal(btn.dataset.closeModal));
});

document.getElementById("discardKeepEditingBtn")?.addEventListener("click", () => requestCloseModal("discardConfirmModal"));
document.getElementById("discardKeepEditingX")?.addEventListener("click", () => requestCloseModal("discardConfirmModal"));
document.getElementById("discardConfirmCloseBtn")?.addEventListener("click", () => {
  const target = pendingCloseModalId;
  document.getElementById("discardConfirmModal")?.classList.remove("open");
  pendingCloseModalId = null;
  if (target) forceCloseModal(target);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (document.getElementById("discardConfirmModal")?.classList.contains("open")) {
      return requestCloseModal("discardConfirmModal");
    }
    const openModals = Array.from(document.querySelectorAll(".modal-backdrop.open"));
    if (openModals.length) {
      requestCloseModal(openModals[openModals.length - 1].id);
    }
  }
});

function isSafeUrl(url) {
  const u = (url || "").trim();
  return u.startsWith("https://") || u.startsWith("http://") || u.startsWith("#") || u.startsWith("mailto:");
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (m) => ({
    "&": "&",
    "<": "<",
    ">": ">",
    '': "",
    "": ""
  }[m]));
}

function bindImageFileInput(inputId, labelId, maxKb, onLoaded) {
  const input = document.getElementById(inputId);
  const label = document.getElementById(labelId);
  if (!input) return;
  input.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > maxKb * 1024) {
      e.target.value = "";
      if (label) label.textContent = "Invalid file";
      return showToast(`Only images under ${maxKb}KB allowed.`);
    }
    if (label) label.textContent = file.name;
    const reader = new FileReader();
    reader.onload = (ev) => onLoaded(ev.target.result);
    reader.readAsDataURL(file);
  });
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
document.getElementById("adminProfileMenuBtn")?.addEventListener("click", (e) => {
  e.stopPropagation();
  document.getElementById("adminUploadDropdown")?.classList.remove("open");
  document.getElementById("adminProfileDropdown")?.classList.toggle("open");
});

document.getElementById("adminUploadMenuBtn")?.addEventListener("click", (e) => {
  e.stopPropagation();
  document.getElementById("adminProfileDropdown")?.classList.remove("open");
  document.getElementById("adminUploadDropdown")?.classList.toggle("open");
});

document.addEventListener("click", () => dropdowns.forEach((d) => d.classList.remove("open")));

document.getElementById("adminOpenProfileBtn")?.addEventListener("click", () => switchTab("settings"));
document.getElementById("adminOpenLogoutBtn")?.addEventListener("click", () => openModal("adminLogoutModal"));
document.getElementById("confirmAdminLogoutBtn")?.addEventListener("click", async () => {
  closeModal("adminLogoutModal");
  await signOut(auth);
  showToast("Logged out.");
});

function switchSlStudioModalTab(tabName) {
  document.querySelectorAll("[data-sl-modal-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.slModalTab === tabName);
  });
  document.querySelectorAll(".sl-modal-pane").forEach((pane) => {
    pane.classList.toggle("active", pane.id === `sl-modal-pane-${tabName}`);
  });
  captureModalSnapshot("socialLinksStudioModal");
}

document.querySelectorAll("[data-sl-modal-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchSlStudioModalTab(btn.dataset.slModalTab));
});

function openSocialLinksStudioModal(defaultTab = "addlink") {
  resetSocialLinkForm();
  fillSocialProfileForm();
  switchSlStudioModalTab(defaultTab);
  openModal("socialLinksStudioModal");
}

document.getElementById("dashOpenSocialModalBtn")?.addEventListener("click", () => openSocialLinksStudioModal("addlink"));

// TOPBAR UPLOAD DROPDOWN HANDLERS
document.querySelectorAll("[data-open-upload]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const type = btn.dataset.openUpload;
    if (type === "mod") {
      editingModId = null;
      modThumbDataUrl = "";
      document.getElementById("modForm")?.reset();
      const lbl = document.getElementById("modThumbFileName");
      if (lbl) lbl.textContent = "No file";
      document.getElementById("modModalHeading").textContent = "Upload Mod";
      openModal("modUploadModal");
    } else if (type === "png") {
      pngThumbDataUrl = "";
      document.getElementById("pngUploadForm")?.reset();
      const lbl = document.getElementById("pngThumbFileName");
      if (lbl) lbl.textContent = "No PNG chosen";
      openModal("pngUploadModal");
    } else if (type === "community") {
      commThumbDataUrl = "";
      document.getElementById("commUploadForm")?.reset();
      const lbl = document.getElementById("commThumbFileName");
      if (lbl) lbl.textContent = "No photo chosen";
      openModal("communityUploadModal");
    } else if (type === "product") {
      prodThumbDataUrl = "";
      document.getElementById("productForm")?.reset();
      const lbl = document.getElementById("prodThumbFileName");
      if (lbl) lbl.textContent = "No file";
      openModal("productUploadModal");
    } else if (type === "poll") {
      pollOpt1ImgUrl = "";
      pollOpt2ImgUrl = "";
      document.getElementById("pollForm")?.reset();
      document.getElementById("pollImagesWrap")?.classList.add("hidden");
      const n1 = document.getElementById("pollOpt1Name");
      const n2 = document.getElementById("pollOpt2Name");
      if (n1) n1.textContent = "None";
      if (n2) n2.textContent = "None";
      openModal("pollUploadModal");
    } else if (type === "sociallinks") {
      openSocialLinksStudioModal("addlink");
    }
  });
});

// SIDEBAR TABS
const tabNames = {
  dashboard: "Dashboard",
  sociallinks: "Social Links",
  mods: "Mods Manager",
  pngs: "Minecraft PNGs",
  community: "Community Posts",
  products: "Products",
  polls: "Polls Manager",
  users: "Users",
  sitecontrol: "Site Control",
  logs: "Activity Logs",
  settings: "Settings"
};

function switchTab(t) {
  document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  document.querySelectorAll(".tab-section").forEach((s) => s.classList.toggle("active", s.id === `tab-${t}`));
  const titleEl = document.getElementById("topbarTitle");
  if (titleEl) titleEl.textContent = tabNames[t] || t;
  document.body.classList.remove("sidebar-open");
  if (t === "sociallinks") renderSocialAnalytics();
}

document.querySelectorAll(".nav-item[data-tab]").forEach((b) => {
  b.addEventListener("click", () => switchTab(b.dataset.tab));
});

document.getElementById("menuToggleBtn")?.addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
document.getElementById("sidebarBackdrop")?.addEventListener("click", () => document.body.classList.remove("sidebar-open"));

// Social Links 2 Sub-tabs (Links & Preview | Analytics & Newsletter)
document.querySelectorAll(".sl-subtab").forEach((b) => {
  b.addEventListener("click", () => {
    const sub = b.dataset.slSub;
    document.querySelectorAll(".sl-subtab").forEach((x) => x.classList.toggle("active", x === b));
    document.querySelectorAll(".sl-subpanel").forEach((p) => p.classList.toggle("active", p.id === `sl-sub-${sub}`));
    if (sub === "analytics") renderSocialAnalytics();
  });
});

// Settings Sub-tabs & Theme
document.querySelectorAll(".settings-tab").forEach((t) => {
  t.addEventListener("click", () => {
    document.querySelectorAll(".settings-tab").forEach((x) => x.classList.toggle("active", x === t));
    document.querySelectorAll(".settings-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${t.dataset.settingsTab}`));
  });
});

document.getElementById("setDarkBtn")?.addEventListener("click", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  localStorage.setItem("mh_theme", "dark");
});
document.getElementById("setLightBtn")?.addEventListener("click", () => {
  document.documentElement.setAttribute("data-theme", "light");
  localStorage.setItem("mh_theme", "light");
});
document.documentElement.setAttribute("data-theme", localStorage.getItem("mh_theme") || "dark");

// ==========================================
// AUTHENTICATION & ADMIN PROFILE SYNC
// ==========================================
document.getElementById("adminLoginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const em = document.getElementById("loginEmail").value.trim().toLowerCase();
  const errEl = document.getElementById("loginError");
  if (!ADMIN_EMAILS.includes(em)) {
    errEl.textContent = "Not an authorized admin email.";
    return errEl.classList.remove("hidden");
  }
  try {
    await signInWithEmailAndPassword(auth, em, document.getElementById("loginPassword").value);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
});

let started = false;
onAuthStateChanged(auth, async (user) => {
  if (user && ADMIN_EMAILS.includes((user.email || "").toLowerCase())) {
    currentAdmin = user;
    document.getElementById("loginGate")?.classList.add("hidden");
    document.getElementById("adminApp")?.classList.remove("hidden");
    const snap = await getDoc(doc(db, "users", user.uid));
    adminProfile = snap.exists()
      ? snap.data()
      : { displayName: "Rehan", username: "admin", email: user.email, bio: "", avatar: "" };
    renderAdminProfileUI();
    if (!started) {
      startListeners();
      started = true;
    }
    lucide.createIcons();
  } else {
    currentAdmin = null;
    document.getElementById("adminApp")?.classList.add("hidden");
    document.getElementById("loginGate")?.classList.remove("hidden");
  }
});

function renderAdminProfileUI() {
  if (!adminProfile) return;
  const n = adminProfile.displayName || "Rehan";
  pendingAvatarDataUrl = adminProfile.avatar || "";
  const avatarHTML = adminProfile.avatar ? `<img src="${adminProfile.avatar}" alt="Avatar"/>` : escapeHtml(n.charAt(0).toUpperCase());
  const topBtn = document.getElementById("adminProfileMenuBtn");
  const prevBox = document.getElementById("profileAvatarPreview");
  if (topBtn) topBtn.innerHTML = avatarHTML;
  if (prevBox) prevBox.innerHTML = avatarHTML;
  document.getElementById("profileDisplayName").value = adminProfile.displayName || "";
  document.getElementById("profileUsername").value = adminProfile.username || "";
  document.getElementById("profileBio").value = adminProfile.bio || "";
  document.getElementById("profileEmailReadonly").value = adminProfile.email || currentAdmin.email;
}

bindImageFileInput("profileAvatarFile", null, 600, (dataUrl) => {
  pendingAvatarDataUrl = dataUrl;
  const prevBox = document.getElementById("profileAvatarPreview");
  if (prevBox) prevBox.innerHTML = `<img src="${dataUrl}" alt="Preview"/>`;
});

document.getElementById("adminProfileForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const displayName = document.getElementById("profileDisplayName").value.trim();
  const username = document.getElementById("profileUsername").value.trim();
  const bio = document.getElementById("profileBio").value.trim();
  await setDoc(
    doc(db, "users", currentAdmin.uid),
    { displayName, username, usernameLower: username.toLowerCase(), bio, avatar: pendingAvatarDataUrl },
    { merge: true }
  );
  adminProfile = { ...adminProfile, displayName, username, bio, avatar: pendingAvatarDataUrl };
  renderAdminProfileUI();
  showToast("Account synced to both sites!");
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

  onSnapshot(query(collection(db, "mods"), orderBy("createdAt", "desc")), (s) => {
    allMods = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateStats();
    renderModsGrid();
  });

  onSnapshot(query(collection(db, "uploads"), orderBy("createdAt", "desc")), (s) => {
    allUploads = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateStats();
    renderPngsGrid();
    renderCommunityGrid();
  });

  onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (s) => {
    allProducts = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateStats();
    renderProductsGrid();
  });

  onSnapshot(query(collection(db, "polls"), orderBy("createdAt", "desc")), (s) => {
    allPolls = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateStats();
    renderPollsGrid();
  });

  onSnapshot(collection(db, "users"), (s) => {
    allUsers = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateStats();
    renderUsersTable();
  });

  onSnapshot(doc(db, "site_config", "main"), (s) => {
    if (!s.exists()) return;
    siteConfig = s.data();
    document.getElementById("bannerEnabledToggle").checked = Boolean(siteConfig.bannerEnabled);
    document.getElementById("bannerText").value = siteConfig.bannerText || "";
    document.getElementById("bannerLink").value = siteConfig.bannerLink || "";
    document.getElementById("maintenanceToggle").checked = Boolean(siteConfig.maintenanceMode);
    document.getElementById("maintenanceMsg").value = siteConfig.maintenanceMsg || "";
  });

  onSnapshot(query(collection(db, "admin_logs"), orderBy("createdAt", "desc"), limit(25)), (s) => {
    allLogs = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderLogs();
  });
}

function updateStats() {
  const pngCount = allUploads.filter((u) => u.type === "PNG").length;
  const commCount = allUploads.filter((u) => u.type === "Community").length;

  document.getElementById("statMods").textContent = allMods.length;
  document.getElementById("statViewsLikes").textContent = `${allMods.reduce((a, m) => a + (m.views || 0), 0)} views · ${allMods.reduce((a, m) => a + (m.likes?.length || 0), 0)} likes`;
  document.getElementById("statPngs").textContent = pngCount;
  document.getElementById("statCommFoot").textContent = `${commCount} community posts`;
  document.getElementById("statSocialClicks").textContent = socialTotals.clicks || 0;
  document.getElementById("statSocialViewsFoot").textContent = `${socialTotals.views || 0} page views`;
  document.getElementById("statUsers").textContent = allUsers.length;
  document.getElementById("statBannedUsers").textContent = `${allUsers.filter((u) => u.banned).length} banned`;

  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgePngs").textContent = pngCount;
  document.getElementById("badgeCommunity").textContent = commCount;
  document.getElementById("badgeProducts").textContent = allProducts.length;
  document.getElementById("badgePolls").textContent = allPolls.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;
}

// ==========================================
// SOCIAL LINKS STUDIO (LINKS + CUSTOM ICON + PROFILE + NEWSLETTER)
// ==========================================
bindImageFileInput("slLinkCustomIconFile", "slLinkCustomIconFileName", 400, (dataUrl) => {
  slCustomIconDataUrl = dataUrl;
});

function resetSocialLinkForm() {
  editingSocialLinkId = null;
  slCustomIconDataUrl = "";
  document.getElementById("socialLinkForm")?.reset();
  const lbl = document.getElementById("slLinkCustomIconFileName");
  if (lbl) lbl.textContent = "No icon chosen";
  const saveBtn = document.getElementById("slSaveLinkBtn");
  if (saveBtn) saveBtn.textContent = "Save Link Live";
  captureModalSnapshot("socialLinksStudioModal");
}

document.getElementById("slResetLinkFormBtn")?.addEventListener("click", resetSocialLinkForm);

document.getElementById("socialLinkForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("slLinkTitleInput").value.trim();
  const url = document.getElementById("slLinkUrlInput").value.trim();
  if (!isSafeUrl(url)) return showToast("Please enter a valid https:// or #section URL.");

  const customUrlInput = document.getElementById("slLinkCustomIconUrl").value.trim();
  const existingLink = editingSocialLinkId ? allSocialLinks.find((x) => x.id === editingSocialLinkId) : null;
  const finalCustomIcon = slCustomIconDataUrl || customUrlInput || (editingSocialLinkId ? (existingLink?.customIconUrl || "") : "");

  const payload = {
    title,
    url,
    description: document.getElementById("slLinkDescInput").value.trim(),
    icon: document.getElementById("slLinkIconInput").value,
    customIconUrl: finalCustomIcon,
    visible: document.getElementById("slLinkVisibleInput").value === "true",
    startDate: document.getElementById("slLinkStartInput").value || "",
    endDate: document.getElementById("slLinkEndInput").value || ""
  };

  if (editingSocialLinkId) {
    await updateDoc(doc(db, "social_links", editingSocialLinkId), payload);
    await logAdminAction("Social Link Edited", title);
    showToast("Link updated live!");
  } else {
    await addDoc(collection(db, "social_links"), {
      ...payload,
      order: allSocialLinks.length,
      clicks: 0,
      createdAt: new Date().toISOString()
    });
    await logAdminAction("Social Link Added", title);
    showToast("Link added live!");
  }
  resetSocialLinkForm();
  closeModal("socialLinksStudioModal");
});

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

bindImageFileInput("slAvatarFile", "slAvatarFileName", 600, (dataUrl) => {
  slAvatarDataUrl = dataUrl;
});

document.getElementById("slProfileForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const avatarUrlInput = document.getElementById("slAvatarUrl").value.trim();
  const finalAvatar = slAvatarDataUrl || avatarUrlInput || socialProfile.avatar || "";

  const payload = {
    name: document.getElementById("slNameInput").value.trim() || "Rehan",
    bio: document.getElementById("slBioInput").value.trim(),
    avatar: finalAvatar,
    showVerified: document.getElementById("slShowVerifiedToggle").checked,
    ignoreAdminTraffic: document.getElementById("slIgnoreAdminToggle").checked,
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
  const lbl = document.getElementById("slAvatarFileName");
  if (lbl) lbl.textContent = "No photo chosen";
  await logAdminAction("Social Profile Updated", payload.name);
  showToast("Profile & badges saved live!");
  closeModal("socialLinksStudioModal");
});

// DRAG & DROP + UP/DOWN REORDER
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
  if (!box) return;
  box.innerHTML = "";
  if (!allSocialLinks.length) {
    box.innerHTML = `<p class="muted-text" style="text-align:center;padding:24px;">No links added yet. Click Top-Right <strong>Upload → Social Links</strong> to add links!</p>`;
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
          <strong>${escapeHtml(link.title)} ${link.visible === false ? '<span class="badge danger">Hidden</span>' : ""}</strong>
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

    row.addEventListener("dragstart", () => { dragSrcIndex = idx; row.classList.add("dragging"); });
    row.addEventListener("dragend", () => row.classList.remove("dragging"));
    row.addEventListener("dragover", (e) => e.preventDefault());
    row.addEventListener("drop", async (e) => {
      e.preventDefault();
      if (dragSrcIndex === null || dragSrcIndex === idx) return;
      const copy = [...allSocialLinks];
      const [moved] = copy.splice(dragSrcIndex, 1);
      copy.splice(idx, 0, moved);
      await persistSocialLinksOrder(copy);
    });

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

    row.querySelector(".vis-btn").addEventListener("click", () => {
      updateDoc(doc(db, "social_links", link.id), { visible: link.visible === false });
    });

    row.querySelector(".edit-btn").addEventListener("click", () => {
      editingSocialLinkId = link.id;
      slCustomIconDataUrl = "";
      document.getElementById("slLinkTitleInput").value = link.title || "";
      document.getElementById("slLinkUrlInput").value = link.url || "";
      document.getElementById("slLinkDescInput").value = link.description || "";
      document.getElementById("slLinkIconInput").value = link.icon || "link";
      document.getElementById("slLinkVisibleInput").value = link.visible === false ? "false" : "true";
      document.getElementById("slLinkCustomIconUrl").value = (link.customIconUrl || "").startsWith("http") ? link.customIconUrl : "";
      document.getElementById("slLinkCustomIconFileName").textContent = link.customIconUrl ? "Existing icon set" : "No icon chosen";
      document.getElementById("slLinkStartInput").value = link.startDate || "";
      document.getElementById("slLinkEndInput").value = link.endDate || "";
      document.getElementById("slSaveLinkBtn").textContent = "Update Link Live";
      switchSlStudioModalTab("addlink");
      openModal("socialLinksStudioModal");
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

function renderLiveMobilePreview() {
  const n = socialProfile.name || "Rehan";
  document.getElementById("prevAvatar").innerHTML = socialProfile.avatar
    ? `<img src="${socialProfile.avatar}" alt="Avatar"/>`
    : escapeHtml(n.charAt(0).toUpperCase());
  document.getElementById("prevName").textContent = n;
  document.getElementById("prevBio").textContent = socialProfile.bio || "";
  document.getElementById("prevBadge").classList.toggle("hidden", socialProfile.showVerified === false);
  document.getElementById("prevNlBox").classList.toggle("hidden", socialProfile.newsletterEnabled === false);

  const s = socialProfile.socials || {};
  document.getElementById("prevIconsRow").innerHTML = Object.entries(s)
    .filter(([, v]) => Boolean(v))
    .map(([k]) => `<span>${k.slice(0, 2).toUpperCase()}</span>`)
    .join("");

  const list = document.getElementById("prevLinksList");
  const visibleLinks = allSocialLinks.filter((l) => l.visible !== false);
  list.innerHTML = visibleLinks.length
    ? visibleLinks.map((l) => `<div class="sl-prev-link-item"><span>${escapeHtml(l.title)}</span><span>→</span></div>`).join("")
    : `<p class="muted-text" style="text-align:center;">No visible links</p>`;
}

// QR Code Modal
document.getElementById("openQrModalBtn")?.addEventListener("click", () => {
  const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(PUBLIC_SITE_URL)}`;
  document.getElementById("qrCodeImg").src = qrApi;
  document.getElementById("downloadQrLink").href = qrApi;
  openModal("qrModal");
});

document.getElementById("copyBioUrlBtn")?.addEventListener("click", () => {
  navigator.clipboard?.writeText(PUBLIC_SITE_URL);
  showToast("Website link copied!");
});

// ==========================================
// SOCIAL LINKS ANALYTICS & NEWSLETTER SUBSCRIBERS
// ==========================================
document.getElementById("slDateRangeSelect")?.addEventListener("change", renderSocialAnalytics);

function renderSocialAnalytics() {
  const rangeEl = document.getElementById("slDateRangeSelect");
  if (!rangeEl) return;
  const range = rangeEl.value;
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
  const sortedCountries = Object.entries(countryMap).sort(
    (a, b) => ((b[1].views || 0) + (b[1].clicks || 0)) - ((a[1].views || 0) + (a[1].clicks || 0))
  );
  const topCountry = sortedCountries.length ? sortedCountries[0][0].replace(/_/g, " ") : "—";

  document.getElementById("slKpiViews").textContent = views;
  document.getElementById("slKpiClicks").textContent = clicks;
  document.getElementById("slKpiCtr").textContent = ctr;
  document.getElementById("slKpiCountry").textContent = topCountry;

  const tbody = document.getElementById("slPerLinkTableBody");
  tbody.innerHTML = allSocialLinks.length
    ? allSocialLinks.map((l) => {
        const c = perLinkMap[l.id] || 0;
        const share = clicks > 0 ? Math.round((c / clicks) * 100) + "%" : "0%";
        return `<tr><td><strong>${escapeHtml(l.title)}</strong></td><td>${c}</td><td><span class="badge">${share}</span></td></tr>`;
      }).join("")
    : `<tr><td colspan="3" class="muted-text">No links yet.</td></tr>`;

  renderGeoBars("slCountryBars", sortedCountries.slice(0, 5));
  const sortedStates = Object.entries(stateMap).sort(
    (a, b) => ((b[1].views || 0) + (b[1].clicks || 0)) - ((a[1].views || 0) + (a[1].clicks || 0))
  );
  renderGeoBars("slStateBars", sortedStates.slice(0, 5));
  renderTrendSvgChart();
}

function renderGeoBars(containerId, entries) {
  const box = document.getElementById(containerId);
  if (!box) return;
  if (!entries.length) {
    box.innerHTML = `<span class="muted-text">No traffic data yet.</span>`;
    return;
  }
  const maxVal = Math.max(...entries.map(([, v]) => (v.views || 0) + (v.clicks || 0)), 1);
  box.innerHTML = entries.map(([name, v]) => {
    const tot = (v.views || 0) + (v.clicks || 0);
    const pct = Math.round((tot / maxVal) * 100);
    return `<div class="geo-bar-row"><div class="geo-bar-top"><span>${escapeHtml(name.replace(/_/g, " "))}</span><span>${v.views || 0}v · ${v.clicks || 0}c</span></div><div class="geo-bar-track"><div class="geo-bar-fill" style="width:${pct}%"></div></div></div>`;
  }).join("");
}

function renderTrendSvgChart() {
  const box = document.getElementById("slTrendChartBox");
  if (!box) return;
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

document.getElementById("slNewsletterEnableToggle")?.addEventListener("change", async (e) => {
  await setDoc(doc(db, "site_config", "social_profile"), { newsletterEnabled: e.target.checked }, { merge: true });
  showToast(e.target.checked ? "Subscribe box enabled!" : "Subscribe box hidden.");
});

document.getElementById("slSubSearchInput")?.addEventListener("input", renderSubscribersTable);

function renderSubscribersTable() {
  const tb = document.getElementById("slSubscribersTableBody");
  if (!tb) return;
  const term = (document.getElementById("slSubSearchInput")?.value || "").trim().toLowerCase();
  const list = allSubscribers.filter((s) => (s.email || "").toLowerCase().includes(term));

  if (!list.length) {
    tb.innerHTML = `<tr><td colspan="3" class="muted-text">No subscribers found.</td></tr>`;
    return;
  }

  tb.innerHTML = "";
  list.forEach((sub) => {
    const tr = document.createElement("tr");
    const dt = sub.subscribedAt ? new Date(sub.subscribedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "—";
    tr.innerHTML = `
      <td style="word-break:break-all;">${escapeHtml(sub.email)}</td>
      <td style="white-space:nowrap;">${dt}</td>
      <td style="text-align:right;"><button class="btn-icon-sm danger del-sub-btn" title="Delete"><i data-lucide="trash-2"></i></button></td>
    `;
    tr.querySelector(".del-sub-btn").addEventListener("click", async () => {
      if (!confirm(`Remove ${sub.email}?`)) return;
      await deleteDoc(doc(db, "newsletter_subscribers", sub.id));
      showToast("Subscriber removed.");
    });
    tb.appendChild(tr);
  });
  lucide.createIcons();
}

document.getElementById("slExportCsvBtn")?.addEventListener("click", () => {
  if (!allSubscribers.length) return showToast("No subscribers to export.");
  const rows = ["Email,SubscribedAt", ...allSubscribers.map((s) => `"${s.email}","${s.subscribedAt || ""}"`)];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
  a.download = `minecrafthangout-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  showToast("Subscribers CSV exported!");
});

document.getElementById("slSendNewsletterForm")?.addEventListener("submit", async (e) => {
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
      closeModal("socialLinksStudioModal");
    } catch {
      showToast("Resend API failed — opening default Mail app instead.");
    }
  } else {
    const bcc = allSubscribers.map((s) => s.email).join(",");
    window.open(`mailto:?bcc=${encodeURIComponent(bcc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + footer)}`);
    await logAdminAction("Newsletter Prepared", subject);
    showToast("Opened your Email app with all subscribers in BCC!");
    closeModal("socialLinksStudioModal");
  }
});

// ==========================================
// MODS MANAGER (BEDROCK & JAVA)
// ==========================================
bindImageFileInput("modThumbFile", "modThumbFileName", 700, (dataUrl) => {
  modThumbDataUrl = dataUrl;
});

document.getElementById("modForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const ed = document.getElementById("modEdition").value;
  const payload = {
    type: "Mod",
    edition: ed,
    title: document.getElementById("modTitle").value.trim(),
    subtitle: document.getElementById("modSubtitle").value.trim(),
    version: document.getElementById("modVersion").value.trim(),
    modrinthUrl: document.getElementById("modrinthUrl").value.trim(),
    curseforgeUrl: document.getElementById("curseforgeUrl").value.trim(),
    thumb: modThumbDataUrl || document.getElementById("modThumbUrl").value.trim(),
    authorId: currentAdmin.uid,
    author: adminProfile?.displayName || "Admin"
  };

  if (editingModId) {
    await updateDoc(doc(db, "mods", editingModId), payload);
    await logAdminAction("Mod Edited", payload.title);
    showToast("Mod updated live!");
  } else {
    await addDoc(collection(db, "mods"), {
      ...payload,
      featured: false,
      views: 0,
      likes: [],
      comments: [],
      createdAt: new Date().toISOString()
    });
    await logAdminAction("Mod Published", payload.title);
    showToast("Mod published live!");
  }
  closeModal("modUploadModal");
});

document.getElementById("searchMods")?.addEventListener("input", renderModsGrid);
document.getElementById("filterModEdition")?.addEventListener("change", renderModsGrid);

function renderModsGrid() {
  const g = document.getElementById("modsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  const t = (document.getElementById("searchMods")?.value || "").trim().toLowerCase();
  const ed = document.getElementById("filterModEdition")?.value || "ALL";

  allMods
    .filter((m) => (ed === "ALL" || (m.edition || "Java") === ed) && (m.title || "").toLowerCase().includes(t))
    .forEach((m) => {
      const c = document.createElement("div");
      c.className = "item-card";
      c.innerHTML = `
        <div class="item-thumb">${m.thumb ? `<img src="${m.thumb}" alt="${escapeHtml(m.title)}"/>` : `<i data-lucide="blocks"></i>`}</div>
        <div class="item-body">
          <div class="item-title">${escapeHtml(m.title)} <span class="badge">${m.edition || "Java"}</span></div>
          <div class="item-sub">${escapeHtml(m.version || "")} · ${m.views || 0} views</div>
          <div class="item-actions">
            <button class="btn-icon-sm star-btn ${m.featured ? "starred" : ""}" title="Feature"><i data-lucide="star"></i></button>
            <button class="btn-icon-sm edit-btn" title="Edit"><i data-lucide="pencil"></i></button>
            <button class="btn-icon-sm danger del-btn" title="Delete"><i data-lucide="trash-2"></i></button>
          </div>
        </div>
      `;
      c.querySelector(".star-btn").addEventListener("click", () => updateDoc(doc(db, "mods", m.id), { featured: !m.featured }));
      c.querySelector(".edit-btn").addEventListener("click", () => {
        editingModId = m.id;
        modThumbDataUrl = "";
        document.getElementById("modEdition").value = m.edition || "Java";
        document.getElementById("modTitle").value = m.title || "";
        document.getElementById("modSubtitle").value = m.subtitle || "";
        document.getElementById("modVersion").value = m.version || "";
        document.getElementById("modrinthUrl").value = m.modrinthUrl || "";
        document.getElementById("curseforgeUrl").value = m.curseforgeUrl || "";
        document.getElementById("modThumbUrl").value = (m.thumb || "").startsWith("http") ? m.thumb : "";
        document.getElementById("modThumbFileName").textContent = m.thumb ? "Existing image" : "No file";
        document.getElementById("modModalHeading").textContent = "Edit Mod";
        openModal("modUploadModal");
      });
      c.querySelector(".del-btn").addEventListener("click", () => {
        if (confirm(`Delete "${m.title}"?`)) deleteDoc(doc(db, "mods", m.id));
      });
      g.appendChild(c);
    });
  lucide.createIcons();
}

// ==========================================
// SEPARATE MINECRAFT PNGS SECTION (WITH HIDDEN SEARCH HASHTAGS)
// ==========================================
bindImageFileInput("pngThumbFile", "pngThumbFileName", 700, (dataUrl) => {
  pngThumbDataUrl = dataUrl;
});

document.getElementById("pngUploadForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("pngTitleInput").value.trim();
  const hashtags = document.getElementById("pngHashtagsInput").value.trim();
  const thumb = pngThumbDataUrl || document.getElementById("pngThumbUrl").value.trim();
  if (!thumb) return showToast("Please select a PNG file or paste a URL.");

  await addDoc(collection(db, "uploads"), {
    type: "PNG",
    title,
    hashtags,
    thumb,
    authorId: currentAdmin.uid,
    author: adminProfile?.displayName || "Admin",
    isOwner: true,
    likes: [],
    comments: [],
    createdAt: new Date().toISOString()
  });

  await logAdminAction("PNG Uploaded", title);
  closeModal("pngUploadModal");
  showToast("Minecraft PNG published live!");
});

document.getElementById("searchPngsAdmin")?.addEventListener("input", renderPngsGrid);

function renderPngsGrid() {
  const g = document.getElementById("pngsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  const term = (document.getElementById("searchPngsAdmin")?.value || "").trim().toLowerCase().replace(/^#/, "");

  const list = allUploads.filter((u) => {
    if (u.type !== "PNG") return false;
    if (!term) return true;
    return (u.title || "").toLowerCase().includes(term) || (u.hashtags || "").toLowerCase().includes(term);
  });

  if (!list.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No PNGs found.</p>`;
    return;
  }

  list.forEach((item) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${item.thumb ? `<img src="${item.thumb}" alt="${escapeHtml(item.title)}"/>` : `<i data-lucide="image"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(item.title)}</div>
        <div class="item-sub">${item.hashtags ? escapeHtml(item.hashtags) : "No hashtags"}</div>
        <div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div>
      </div>
    `;
    c.querySelector(".del-btn").addEventListener("click", () => {
      if (confirm(`Delete PNG "${item.title}"?`)) deleteDoc(doc(db, "uploads", item.id));
    });
    g.appendChild(c);
  });
  lucide.createIcons();
}

// ==========================================
// SEPARATE COMMUNITY POSTS SECTION
// ==========================================
bindImageFileInput("commThumbFile", "commThumbFileName", 700, (dataUrl) => {
  commThumbDataUrl = dataUrl;
});

document.getElementById("commUploadForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!commThumbDataUrl) return showToast("Please select a photo first.");
  const title = document.getElementById("commTitleInput").value.trim();

  await addDoc(collection(db, "uploads"), {
    type: "Community",
    title,
    description: document.getElementById("commDescInput").value.trim(),
    hashtags: document.getElementById("commHashtagsInput").value.trim(),
    thumb: commThumbDataUrl,
    authorId: currentAdmin.uid,
    author: adminProfile?.displayName || "Admin",
    isOwner: true,
    likes: [],
    comments: [],
    createdAt: new Date().toISOString()
  });

  await logAdminAction("Community Post Published", title);
  closeModal("communityUploadModal");
  showToast("Community Post published live!");
});

document.getElementById("searchCommunityAdmin")?.addEventListener("input", renderCommunityGrid);

function renderCommunityGrid() {
  const g = document.getElementById("communityAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  const term = (document.getElementById("searchCommunityAdmin")?.value || "").trim().toLowerCase();

  const list = allUploads.filter((u) => {
    if (u.type !== "Community") return false;
    if (!term) return true;
    return (
      (u.title || "").toLowerCase().includes(term) ||
      (u.author || "").toLowerCase().includes(term) ||
      (u.hashtags || "").toLowerCase().includes(term)
    );
  });

  if (!list.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No community posts found.</p>`;
    return;
  }

  list.forEach((item) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${item.thumb ? `<img src="${item.thumb}" alt="${escapeHtml(item.title)}"/>` : `<i data-lucide="camera"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(item.title)}</div>
        <div class="item-sub">by ${escapeHtml(item.author || "User")} · ${(item.likes || []).length} likes</div>
        <div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div>
      </div>
    `;
    c.querySelector(".del-btn").addEventListener("click", () => {
      if (confirm(`Delete post "${item.title}"?`)) deleteDoc(doc(db, "uploads", item.id));
    });
    g.appendChild(c);
  });
  lucide.createIcons();
}

// ==========================================
// PRODUCTS, POLLS, USERS, SITE CONTROL, LOGS
// ==========================================
bindImageFileInput("prodThumbFile", "prodThumbFileName", 700, (dataUrl) => {
  prodThumbDataUrl = dataUrl;
});

document.getElementById("productForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("prodTitle").value.trim();
  await addDoc(collection(db, "products"), {
    type: "Product",
    title,
    price: document.getElementById("prodPrice").value.trim(),
    url: document.getElementById("prodUrl").value.trim(),
    thumb: prodThumbDataUrl || document.getElementById("prodThumbUrl").value.trim(),
    likes: [],
    createdAt: new Date().toISOString()
  });
  await logAdminAction("Product Published", title);
  closeModal("productUploadModal");
  showToast("Product published!");
});

function renderProductsGrid() {
  const g = document.getElementById("productsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  allProducts.forEach((p) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${p.thumb ? `<img src="${p.thumb}" alt="${escapeHtml(p.title)}"/>` : `<i data-lucide="shopping-bag"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(p.title)}</div>
        <div class="item-sub">${escapeHtml(p.price || "")}</div>
        <div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div>
      </div>
    `;
    c.querySelector(".del-btn").addEventListener("click", () => {
      if (confirm(`Delete product "${p.title}"?`)) deleteDoc(doc(db, "products", p.id));
    });
    g.appendChild(c);
  });
  lucide.createIcons();
}

document.getElementById("pollType")?.addEventListener("change", (e) => {
  document.getElementById("pollImagesWrap")?.classList.toggle("hidden", e.target.value !== "image");
});

bindImageFileInput("pollOpt1File", "pollOpt1Name", 500, (dataUrl) => { pollOpt1ImgUrl = dataUrl; });
bindImageFileInput("pollOpt2File", "pollOpt2Name", 500, (dataUrl) => { pollOpt2ImgUrl = dataUrl; });

document.getElementById("pollForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pt = document.getElementById("pollType").value;
  const question = document.getElementById("pollQuestion").value.trim();
  await addDoc(collection(db, "polls"), {
    pollType: pt,
    question,
    option1Text: document.getElementById("pollOpt1Text").value.trim(),
    option2Text: document.getElementById("pollOpt2Text").value.trim(),
    option1Img: pt === "image" ? pollOpt1ImgUrl : "",
    option2Img: pt === "image" ? pollOpt2ImgUrl : "",
    option1Votes: [],
    option2Votes: [],
    createdAt: new Date().toISOString()
  });
  await logAdminAction("Poll Created", question);
  closeModal("pollUploadModal");
  showToast("Poll published!");
});

function renderPollsGrid() {
  const g = document.getElementById("pollsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  allPolls.forEach((p) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-body">
        <div class="item-title">${escapeHtml(p.question)}</div>
        <div class="item-sub">${escapeHtml(p.option1Text)} (${p.option1Votes?.length || 0}) vs ${escapeHtml(p.option2Text)} (${p.option2Votes?.length || 0})</div>
        <div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div>
      </div>
    `;
    c.querySelector(".del-btn").addEventListener("click", () => {
      if (confirm("Delete poll?")) deleteDoc(doc(db, "polls", p.id));
    });
    g.appendChild(c);
  });
  lucide.createIcons();
}

document.getElementById("searchUsers")?.addEventListener("input", renderUsersTable);

function renderUsersTable() {
  const tb = document.getElementById("usersTableBody");
  if (!tb) return;
  tb.innerHTML = "";
  const t = (document.getElementById("searchUsers")?.value || "").trim().toLowerCase();
  allUsers
    .filter((u) => (u.username || u.email || "").toLowerCase().includes(t))
    .forEach((u) => {
      const tr = document.createElement("tr");
      const isAdm = ADMIN_EMAILS.includes((u.email || "").toLowerCase());
      tr.innerHTML = `
        <td><strong>${escapeHtml(u.displayName || u.username)}</strong></td>
        <td>@${escapeHtml(u.username || "")}</td>
        <td>${escapeHtml(u.email || "")}</td>
        <td><span class="badge ${u.banned ? "danger" : "success"}">${u.banned ? "Banned" : "Active"}</span></td>
        <td>${isAdm ? `<span class="badge">Owner</span>` : `<button class="btn-icon-sm ban-btn">${u.banned ? "Unban" : "Ban"}</button>`}</td>
      `;
      const b = tr.querySelector(".ban-btn");
      if (b) b.addEventListener("click", () => updateDoc(doc(db, "users", u.id), { banned: !u.banned }));
      tb.appendChild(tr);
    });
}

document.getElementById("siteControlForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  await setDoc(
    doc(db, "site_config", "main"),
    {
      bannerEnabled: document.getElementById("bannerEnabledToggle").checked,
      bannerText: document.getElementById("bannerText").value.trim(),
      bannerLink: document.getElementById("bannerLink").value.trim(),
      maintenanceMode: document.getElementById("maintenanceToggle").checked,
      maintenanceMsg: document.getElementById("maintenanceMsg").value.trim()
    },
    { merge: true }
  );
  showToast("Site controls saved!");
});

document.getElementById("quickBackupBtn")?.addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ socialProfile, socialLinks: allSocialLinks, subscribers: allSubscribers, mods: allMods, uploads: allUploads, products: allProducts, polls: allPolls, users: allUsers, siteConfig }, null, 2)],
      { type: "application/json" }
    )
  );
  a.download = `mh-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
});

function renderLogs() {
  const tb = document.getElementById("logsTableBody");
  if (!tb) return;
  tb.innerHTML = allLogs
    .map((l) => `<tr><td><span class="badge">${escapeHtml(l.action)}</span></td><td>${escapeHtml(l.details || "")}</td><td>${escapeHtml(l.admin || "")}</td><td>${new Date(l.createdAt).toLocaleTimeString("en-IN")}</td></tr>`)
    .join("");
}

document.getElementById("clearLogsBtn")?.addEventListener("click", async () => {
  for (const l of allLogs) await deleteDoc(doc(db, "admin_logs", l.id));
  showToast("Logs cleared.");
});
