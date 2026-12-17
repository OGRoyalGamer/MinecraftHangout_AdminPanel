/* ==========================================================================
   MINECRAFTHANGOUT — ADMIN PANEL SCRIPT (script.js)
   Firebase v10.12.2 Modular SDK | Vanilla JavaScript
   ========================================================================== */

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

/* ==========================================================================
   1. FIREBASE CONFIG & CONSTANTS
   ========================================================================== */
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

const PUBLIC_SITE_URL = "https://ogroyalgamer.github.io/MinecraftHangout/";

const VALID_TABS = [
  "dashboard",
  "sociallinks",
  "mods",
  "pngs",
  "community",
  "products",
  "polls",
  "users",
  "customize",
  "sitecontrol",
  "logs",
  "settings"
];

const TAB_TITLES = {
  dashboard: "Dashboard",
  sociallinks: "Social Links",
  mods: "Mods Manager",
  pngs: "Minecraft PNGs",
  community: "Community Posts",
  products: "Products",
  polls: "Polls Manager",
  users: "Users",
  customize: "Customize",
  sitecontrol: "Site Control",
  logs: "Activity Logs",
  settings: "Settings"
};

const SL_FONT_MAP = {
  "Plus Jakarta Sans": '"Plus Jakarta Sans", sans-serif',
  "Inter": '"Inter", sans-serif',
  "Outfit": '"Outfit", sans-serif',
  "Poppins": '"Poppins", sans-serif',
  "Space Grotesk": '"Space Grotesk", sans-serif',
  "Playfair Display": '"Playfair Display", serif',
  "JetBrains Mono": '"JetBrains Mono", monospace'
};

const DEFAULT_CUSTOMIZE = {
  tabTitle: "MinecraftHangout",
  favicon: "",
  bgImage: "",
  bgOverlay: 0.72,
  accentColor: "#00c2ff",
  buttonTextColor: "#07131a",
  headingColor: "#f1f5f9",
  textColor: "#f1f5f9",
  mutedTextColor: "#94a3b8",
  cardColor: "#1c1f26",
  bodyBgColor: "#14161a",
  applyToAdmin: true
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
lucide.createIcons();

/* ==========================================================================
   2. GLOBAL STATE
   ========================================================================== */
let currentAdmin = null;
let adminProfile = null;
let listenersStarted = false;
let activeTabName = "dashboard";

// Firestore synced collections
let allMods = [];
let allUploads = [];
let allProducts = [];
let allPolls = [];
let allUsers = [];
let allLogs = [];
let allSocialLinks = [];
let allSubscribers = [];
let socialDailyList = [];
let siteDailyList = [];
let socialTotals = {};
let siteTotals = {};
let siteConfig = {};
let customizeConfig = { ...DEFAULT_CUSTOMIZE };

let socialProfile = {
  name: "Rehan",
  bio: "Minecraft Content Creator & Web Developer from Hyderabad.",
  avatar: "",
  profileAlign: "center",
  linksTextAlign: "left",
  fontFamily: "Plus Jakarta Sans",
  showVerified: true,
  newsletterEnabled: true,
  ignoreAdminTraffic: true,
  socials: {}
};

// Edit / Upload image buffers
let pendingAdminAvatarDataUrl = "";
let editingSocialLinkId = null;
let slCustomIconDataUrl = "";
let slAvatarDataUrl = "";

let editingModId = null;
let modThumbDataUrl = "";
let editingPngId = null;
let pngThumbDataUrl = "";
let commThumbDataUrl = "";
let editingProductId = null;
let prodThumbDataUrl = "";
let pollOpt1ImgUrl = "";
let pollOpt2ImgUrl = "";

// Customize buffers
let custFaviconDataUrl = "";
let custFaviconRemoved = false;
let custBgDataUrl = "";
let custBgRemoved = false;

// Unsaved changes guard state
const modalDirtySnapshots = new Map();
const GUARDED_MODAL_FORMS = {
  socialLinksStudioModal: ["socialLinkForm", "slProfileForm", "slSendNewsletterForm"],
  modUploadModal: ["modForm"],
  pngUploadModal: ["pngUploadForm"],
  communityUploadModal: ["commUploadForm"],
  productUploadModal: ["productForm"],
  pollUploadModal: ["pollForm"]
};

/* ==========================================================================
   3. SECURITY, FORMATTING & UTILITY HELPERS
   ========================================================================== */
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&",
    "<": "<",
    ">": ">",
    '"': "",
    "": ""
  }[ch]));
}

function isSafeUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return false;
  return (
    clean.startsWith("https://") ||
    clean.startsWith("http://") ||
    clean.startsWith("#") ||
    clean.startsWith("mailto:")
  );
}

function isSafeImgSrc(src) {
  const clean = String(src || "").trim();
  if (!clean) return false;
  return (
    clean.startsWith("https://") ||
    clean.startsWith("http://") ||
    clean.startsWith("data:image/")
  );
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString("en-IN");
}

function formatRelativeTime(iso) {
  if (!iso) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `${m} minute${m === 1 ? "" : "s"} ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  const d = Math.floor(diffSec / 86400);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function formatShortDate(isoDay) {
  if (!isoDay) return "—";
  const dt = new Date(`${isoDay}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDay;
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function refreshIcons() {
  if (window.lucide) lucide.createIcons();
}

const toastEl = document.getElementById("toast");
let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
}

function bindImageFileInput(inputId, labelId, maxKb, onLoaded) {
  const input = document.getElementById(inputId);
  const label = labelId ? document.getElementById(labelId) : null;
  if (!input) return;
  input.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > maxKb * 1024) {
      e.target.value = "";
      if (label) label.textContent = `Max ${maxKb}KB image`;
      return showToast(`Only images under ${maxKb}KB allowed.`);
    }
    if (label) label.textContent = file.name;
    const reader = new FileReader();
    reader.onload = (ev) => onLoaded(ev.target.result, file);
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

/* ==========================================================================
   4. MODAL MANAGER & UNSAVED CHANGES CONFIRMATION GUARD
   ========================================================================== */
function getModalExtraState(modalId) {
  if (modalId === "socialLinksStudioModal") return `${slCustomIconDataUrl.length}:${slAvatarDataUrl.length}`;
  if (modalId === "modUploadModal") return `${modThumbDataUrl.length}`;
  if (modalId === "pngUploadModal") return `${pngThumbDataUrl.length}`;
  if (modalId === "communityUploadModal") return `${commThumbDataUrl.length}`;
  if (modalId === "productUploadModal") return `${prodThumbDataUrl.length}`;
  if (modalId === "pollUploadModal") return `${pollOpt1ImgUrl.length}:${pollOpt2ImgUrl.length}`;
  return "";
}

function getModalSnapshot(modalId) {
  const formIds = GUARDED_MODAL_FORMS[modalId];
  if (!formIds) return "";
  const parts = [getModalExtraState(modalId)];
  formIds.forEach((fid) => {
    const form = document.getElementById(fid);
    if (!form) return;
    form.querySelectorAll("input, textarea, select").forEach((el) => {
      if (el.type === "file") {
        parts.push(`${el.id}:f=${el.files?.length || 0}`);
      } else if (el.type === "checkbox" || el.type === "radio") {
        parts.push(`${el.id || el.name}:${el.checked}`);
      } else {
        parts.push(`${el.id || el.name}:${el.value}`);
      }
    });
  });
  return parts.join("|");
}

function markModalClean(modalId) {
  if (GUARDED_MODAL_FORMS[modalId]) {
    modalDirtySnapshots.set(modalId, getModalSnapshot(modalId));
  }
}

function isModalDirty(modalId) {
  if (!GUARDED_MODAL_FORMS[modalId]) return false;
  const saved = modalDirtySnapshots.get(modalId);
  if (saved === undefined) return false;
  return getModalSnapshot(modalId) !== saved;
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add("open");
  markModalClean(id);
  refreshIcons();
}

function closeModal(id, force = false) {
  const modal = document.getElementById(id);
  if (!modal || !modal.classList.contains("open")) return;
  if (!force && isModalDirty(id)) {
    const confirmDiscard = window.confirm("You have unsaved changes. Discard and close?");
    if (!confirmDiscard) return;
  }
  modal.classList.remove("open");
  modalDirtySnapshots.delete(id);
}

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
});

document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (e) => {
    if (e.target !== backdrop) return;
    if (backdrop.id === "cropModal") cancelCropper();
    else closeModal(backdrop.id);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const openList = Array.from(document.querySelectorAll(".modal-backdrop.open"));
    if (openList.length) {
      const top = openList[openList.length - 1];
      if (top.id === "cropModal") cancelCropper();
      else closeModal(top.id);
    }
  }
});

/* ==========================================================================
   5. NAVIGATION, REFRESH PERSISTENCE, SWIPE SIDEBAR & SMOOTH SCROLL-TO-TOP
   ========================================================================== */
function getInitialTab() {
  const hash = window.location.hash.replace("#", "").trim().toLowerCase();
  if (VALID_TABS.includes(hash)) return hash;
  const saved = (localStorage.getItem("mh_admin_active_tab") || "").trim().toLowerCase();
  if (VALID_TABS.includes(saved)) return saved;
  return "dashboard";
}

function switchTab(tab, options = {}) {
  const target = VALID_TABS.includes(tab) ? tab : "dashboard";
  activeTabName = target;

  document.querySelectorAll(".nav-item[data-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === target);
  });
  document.querySelectorAll(".tab-section").forEach((s) => {
    s.classList.toggle("active", s.id === `tab-${target}`);
  });

  const titleEl = document.getElementById("topbarTitle");
  if (titleEl) titleEl.textContent = TAB_TITLES[target] || target;

  if (options.persist !== false) {
    localStorage.setItem("mh_admin_active_tab", target);
    if (window.location.hash !== `#${target}`) {
      history.replaceState(null, "", `#${target}`);
    }
  }

  document.body.classList.remove("sidebar-open");

  if (target === "dashboard") renderDashboard();
  if (target === "sociallinks") renderSocialAnalytics();
  if (!options.keepScroll) window.scrollTo({ top: 0, behavior: "auto" });
  refreshIcons();
}

document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

window.addEventListener("hashchange", () => {
  const hash = window.location.hash.replace("#", "").trim().toLowerCase();
  if (VALID_TABS.includes(hash) && hash !== activeTabName) {
    switchTab(hash, { persist: false });
  }
});

// Topbar buttons & dropdowns
document.getElementById("menuToggleBtn")?.addEventListener("click", (e) => {
  e.stopPropagation();
  document.body.classList.toggle("sidebar-open");
});
document.getElementById("sidebarBackdrop")?.addEventListener("click", () => {
  document.body.classList.remove("sidebar-open");
});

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
  closeModal("adminLogoutModal", true);
  await signOut(auth);
  showToast("Logged out.");
});

document.getElementById("dashViewAllLogsBtn")?.addEventListener("click", () => switchTab("logs"));
document.getElementById("jumpToCustomizeBtn")?.addEventListener("click", () => switchTab("customize"));

// Mobile Swipe-to-Open / Close Sidebar (ChatGPT style)
(function setupSwipeSidebar() {
  let startX = 0;
  let startY = 0;
  let tracking = false;
  let openedAtStart = false;

  document.addEventListener("touchstart", (e) => {
    if (window.innerWidth > 820 || e.touches.length !== 1) return;
    if (document.querySelector(".modal-backdrop.open")) return;
    if (e.target.closest("input, textarea, select, .crop-stage, .settings-nav, .table-wrap, .sl-admin-row, .chart-wrap")) {
      return;
    }

    const touch = e.touches[0];
    openedAtStart = document.body.classList.contains("sidebar-open");
    if (!openedAtStart && touch.clientX > 110) return;

    startX = touch.clientX;
    startY = touch.clientY;
    tracking = true;
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    if (!tracking || e.changedTouches.length !== 1) {
      tracking = false;
      return;
    }
    tracking = false;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    if (!openedAtStart && dx > 0) document.body.classList.add("sidebar-open");
    else if (openedAtStart && dx < 0) document.body.classList.remove("sidebar-open");
  }, { passive: true });
})();

// Smooth fast Scroll-to-Top Arrow (no instant jump, no page refresh)
const scrollTopBtn = document.getElementById("scrollTopBtn");
let scrollAnimFrame = null;

window.addEventListener("scroll", () => {
  if (!scrollTopBtn) return;
  scrollTopBtn.classList.toggle("hidden", window.scrollY < 260);
}, { passive: true });

scrollTopBtn?.addEventListener("click", (e) => {
  e.preventDefault();
  if (scrollAnimFrame) cancelAnimationFrame(scrollAnimFrame);
  const startY = window.scrollY;
  if (startY <= 0) return;

  const duration = Math.min(520, Math.max(280, startY * 0.25));
  const startTime = performance.now();

  function step(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    window.scrollTo(0, Math.round(startY * (1 - eased)));
    if (t < 1) scrollAnimFrame = requestAnimationFrame(step);
    else scrollAnimFrame = null;
  }
  scrollAnimFrame = requestAnimationFrame(step);
});

// Social Links sub-tabs
document.querySelectorAll(".sl-subtab").forEach((b) => {
  b.addEventListener("click", () => {
    const sub = b.dataset.slSub;
    document.querySelectorAll(".sl-subtab").forEach((x) => x.classList.toggle("active", x === b));
    document.querySelectorAll(".sl-subpanel").forEach((p) => p.classList.toggle("active", p.id === `sl-sub-${sub}`));
    if (sub === "analytics") renderSocialAnalytics();
  });
});

// Settings sub-tabs
document.querySelectorAll(".settings-tab").forEach((t) => {
  t.addEventListener("click", () => {
    document.querySelectorAll(".settings-tab").forEach((x) => x.classList.toggle("active", x === t));
    document.querySelectorAll(".settings-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${t.dataset.settingsTab}`));
  });
});

// Dark / Light mode buttons
document.getElementById("setDarkBtn")?.addEventListener("click", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  localStorage.setItem("mh_theme", "dark");
});
document.getElementById("setLightBtn")?.addEventListener("click", () => {
  document.documentElement.setAttribute("data-theme", "light");
  localStorage.setItem("mh_theme", "light");
});
document.documentElement.setAttribute("data-theme", localStorage.getItem("mh_theme") || "dark");

/* ==========================================================================
   6. AUTHENTICATION & ADMIN PROFILE SYNC
   ========================================================================== */
document.getElementById("adminLoginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const errEl = document.getElementById("loginError");
  errEl.classList.add("hidden");

  if (!ADMIN_EMAILS.includes(email)) {
    errEl.textContent = "Not an authorized admin email.";
    return errEl.classList.remove("hidden");
  }
  try {
    await signInWithEmailAndPassword(auth, email, document.getElementById("loginPassword").value);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
});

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
    switchTab(getInitialTab(), { persist: true, keepScroll: true });

    if (!listenersStarted) {
      startListeners();
      listenersStarted = true;
    }
    refreshIcons();
  } else {
    currentAdmin = null;
    document.getElementById("adminApp")?.classList.add("hidden");
    document.getElementById("loginGate")?.classList.remove("hidden");
  }
});

function renderAdminProfileUI() {
  if (!adminProfile) return;
  const name = adminProfile.displayName || "Rehan";
  pendingAdminAvatarDataUrl = adminProfile.avatar || "";

  const avatarHTML = isSafeImgSrc(adminProfile.avatar)
    ? `<img src="${escapeHtml(adminProfile.avatar)}" alt="${escapeHtml(name)}" />`
    : escapeHtml(name.charAt(0).toUpperCase());

  document.getElementById("adminProfileMenuBtn").innerHTML = avatarHTML;
  document.getElementById("profileAvatarPreview").innerHTML = avatarHTML;
  document.getElementById("profileDisplayName").value = adminProfile.displayName || "";
  document.getElementById("profileUsername").value = adminProfile.username || "";
  document.getElementById("profileBio").value = adminProfile.bio || "";
  document.getElementById("profileEmailReadonly").value = adminProfile.email || currentAdmin.email;
}

/* ==========================================================================
   7. CIRCULAR PROFILE PHOTO CROPPER (REUSED FOR SETTINGS & SOCIAL LINKS)
   ========================================================================== */
const cropCanvas = document.getElementById("cropCanvas");
const cropCtx = cropCanvas ? cropCanvas.getContext("2d") : null;
const cropZoomInput = document.getElementById("cropZoomInput");

let cropImageObj = null;
let cropBaseScale = 1;
let cropZoom = 1;
let cropOffsetX = 0;
let cropOffsetY = 0;
let cropDragging = false;
let cropDragStartX = 0;
let cropDragStartY = 0;
let cropOnApply = null;
let cropOnCancel = null;

function clampCropOffsets() {
  if (!cropImageObj || !cropCanvas) return;
  const scale = cropBaseScale * cropZoom;
  const drawW = cropImageObj.naturalWidth * scale;
  const drawH = cropImageObj.naturalHeight * scale;
  const maxX = Math.max(0, (drawW - cropCanvas.width) / 2);
  const maxY = Math.max(0, (drawH - cropCanvas.height) / 2);
  cropOffsetX = Math.max(-maxX, Math.min(maxX, cropOffsetX));
  cropOffsetY = Math.max(-maxY, Math.min(maxY, cropOffsetY));
}

function drawCropCanvas() {
  if (!cropImageObj || !cropCtx || !cropCanvas) return;
  const cw = cropCanvas.width;
  const ch = cropCanvas.height;
  const scale = cropBaseScale * cropZoom;
  const drawW = cropImageObj.naturalWidth * scale;
  const drawH = cropImageObj.naturalHeight * scale;

  cropCtx.clearRect(0, 0, cw, ch);
  cropCtx.fillStyle = "#0d0f13";
  cropCtx.fillRect(0, 0, cw, ch);
  cropCtx.drawImage(
    cropImageObj,
    (cw - drawW) / 2 + cropOffsetX,
    (ch - drawH) / 2 + cropOffsetY,
    drawW,
    drawH
  );

  const radius = cw / 2 - 4;
  cropCtx.save();
  cropCtx.beginPath();
  cropCtx.rect(0, 0, cw, ch);
  cropCtx.arc(cw / 2, ch / 2, radius, 0, Math.PI * 2, true);
  cropCtx.fillStyle = "rgba(0, 0, 0, 0.58)";
  cropCtx.fill("evenodd");
  cropCtx.restore();

  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#00c2ff";
  cropCtx.beginPath();
  cropCtx.arc(cw / 2, ch / 2, radius, 0, Math.PI * 2);
  cropCtx.strokeStyle = accent;
  cropCtx.lineWidth = 2.5;
  cropCtx.stroke();
}

function openCropper(file, onApply, onCancel) {
  if (!file || !file.type.startsWith("image/") || file.size > 4 * 1024 * 1024) {
    if (typeof onCancel === "function") onCancel();
    return showToast("Please select an image file under 4MB.");
  }

  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      cropImageObj = img;
      cropOnApply = onApply;
      cropOnCancel = onCancel;
      cropBaseScale = Math.max(cropCanvas.width / img.naturalWidth, cropCanvas.height / img.naturalHeight);
      cropZoom = 1;
      cropOffsetX = 0;
      cropOffsetY = 0;
      if (cropZoomInput) cropZoomInput.value = "1";
      drawCropCanvas();
      openModal("cropModal");
    };
    img.onerror = () => showToast("Could not load selected image.");
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function cancelCropper() {
  if (typeof cropOnCancel === "function") cropOnCancel();
  cropImageObj = null;
  cropOnApply = null;
  cropOnCancel = null;
  closeModal("cropModal", true);
}

cropCanvas?.addEventListener("pointerdown", (e) => {
  if (!cropImageObj) return;
  cropDragging = true;
  cropDragStartX = e.clientX - cropOffsetX;
  cropDragStartY = e.clientY - cropOffsetY;
  cropCanvas.setPointerCapture?.(e.pointerId);
});

cropCanvas?.addEventListener("pointermove", (e) => {
  if (!cropDragging) return;
  cropOffsetX = e.clientX - cropDragStartX;
  cropOffsetY = e.clientY - cropDragStartY;
  clampCropOffsets();
  drawCropCanvas();
});

["pointerup", "pointercancel"].forEach((ev) => {
  cropCanvas?.addEventListener(ev, () => { cropDragging = false; });
});

cropZoomInput?.addEventListener("input", () => {
  cropZoom = parseFloat(cropZoomInput.value) || 1;
  clampCropOffsets();
  drawCropCanvas();
});

document.getElementById("cropResetBtn")?.addEventListener("click", () => {
  cropZoom = 1;
  cropOffsetX = 0;
  cropOffsetY = 0;
  if (cropZoomInput) cropZoomInput.value = "1";
  drawCropCanvas();
});

document.getElementById("cropCancelBtn")?.addEventListener("click", cancelCropper);
document.getElementById("cropCancelX")?.addEventListener("click", cancelCropper);

document.getElementById("cropApplyBtn")?.addEventListener("click", () => {
  if (!cropImageObj || !cropCanvas) return;
  const out = document.createElement("canvas");
  const size = 256;
  out.width = size;
  out.height = size;
  const octx = out.getContext("2d");

  const ratio = size / cropCanvas.width;
  const scale = cropBaseScale * cropZoom * ratio;
  const drawW = cropImageObj.naturalWidth * scale;
  const drawH = cropImageObj.naturalHeight * scale;

  octx.fillStyle = "#14161a";
  octx.fillRect(0, 0, size, size);
  octx.drawImage(
    cropImageObj,
    (size - drawW) / 2 + cropOffsetX * ratio,
    (size - drawH) / 2 + cropOffsetY * ratio,
    drawW,
    drawH
  );

  const dataUrl = out.toDataURL("image/jpeg", 0.86);
  const cb = cropOnApply;
  cropImageObj = null;
  cropOnApply = null;
  cropOnCancel = null;
  closeModal("cropModal", true);
  if (typeof cb === "function") cb(dataUrl);
});

// Hook Settings Account avatar upload to Cropper
document.getElementById("profileAvatarFile")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  openCropper(
    file,
    (croppedUrl) => {
      pendingAdminAvatarDataUrl = croppedUrl;
      document.getElementById("profileAvatarPreview").innerHTML = `<img src="${croppedUrl}" alt="Preview" />`;
      document.getElementById("profileAvatarFileName").textContent = "Cropped photo ready — click Save";
    },
    () => { e.target.value = ""; }
  );
});

document.getElementById("adminProfileForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const displayName = document.getElementById("profileDisplayName").value.trim();
  const username = document.getElementById("profileUsername").value.trim();
  const bio = document.getElementById("profileBio").value.trim();

  await setDoc(
    doc(db, "users", currentAdmin.uid),
    { displayName, username, usernameLower: username.toLowerCase(), bio, avatar: pendingAdminAvatarDataUrl },
    { merge: true }
  );
  adminProfile = { ...adminProfile, displayName, username, bio, avatar: pendingAdminAvatarDataUrl };
  renderAdminProfileUI();
  document.getElementById("profileAvatarFileName").textContent = "Circular crop opens automatically";
  await logAdminAction("Profile Updated", displayName);
  showToast("Account synced to both sites!");
});

/* ==========================================================================
   8. REAL-TIME FIRESTORE LISTENERS
   ========================================================================== */
function startListeners() {
  onSnapshot(doc(db, "site_config", "customize"), (s) => {
    customizeConfig = s.exists() ? { ...DEFAULT_CUSTOMIZE, ...s.data() } : { ...DEFAULT_CUSTOMIZE };
    fillCustomizeForm(customizeConfig);
    applyAdminCustomize(customizeConfig);
  });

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
    refreshIcons();
  });

  onSnapshot(doc(db, "site_config", "social_totals"), (s) => {
    socialTotals = s.exists() ? s.data() : {};
    renderDashboard();
    renderSocialAnalytics();
  });

  onSnapshot(doc(db, "site_config", "site_totals"), (s) => {
    siteTotals = s.exists() ? s.data() : {};
    renderDashboard();
  });

  onSnapshot(collection(db, "social_daily_stats"), (s) => {
    socialDailyList = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderDashboard();
    renderSocialAnalytics();
  });

  onSnapshot(collection(db, "site_daily_stats"), (s) => {
    siteDailyList = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderDashboard();
  });

  onSnapshot(query(collection(db, "newsletter_subscribers"), orderBy("subscribedAt", "desc")), (s) => {
    allSubscribers = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    document.getElementById("slSubCountBadge").textContent = allSubscribers.length;
    document.getElementById("slTotalSubsLabel").textContent = allSubscribers.length;
    renderSubscribersTable();
  });

  onSnapshot(query(collection(db, "mods"), orderBy("createdAt", "desc")), (s) => {
    allMods = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateSidebarBadges();
    renderModsGrid();
    renderDashboard();
  });

  onSnapshot(query(collection(db, "uploads"), orderBy("createdAt", "desc")), (s) => {
    allUploads = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateSidebarBadges();
    renderPngsGrid();
    renderCommunityGrid();
    renderDashboard();
  });

  onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (s) => {
    allProducts = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateSidebarBadges();
    renderProductsGrid();
    renderDashboard();
  });

  onSnapshot(query(collection(db, "polls"), orderBy("createdAt", "desc")), (s) => {
    allPolls = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateSidebarBadges();
    renderPollsGrid();
  });

  onSnapshot(collection(db, "users"), (s) => {
    allUsers = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateSidebarBadges();
    renderUsersTable();
    renderDashboard();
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

  onSnapshot(query(collection(db, "admin_logs"), orderBy("createdAt", "desc"), limit(30)), (s) => {
    allLogs = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderLogs();
    renderDashboardActivity();
  });
}

function updateSidebarBadges() {
  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgePngs").textContent = allUploads.filter((u) => u.type === "PNG").length;
  document.getElementById("badgeCommunity").textContent = allUploads.filter((u) => u.type === "Community").length;
  document.getElementById("badgeProducts").textContent = allProducts.length;
  document.getElementById("badgePolls").textContent = allPolls.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;
}

/* ==========================================================================
   9. DASHBOARD (9 KPI CARDS + % TRENDS + TRAFFIC CHART + RECENT ACTIVITY)
   ========================================================================== */
document.getElementById("dashDateRangeSelect")?.addEventListener("change", renderDashboard);

function computeTrendText(curr, prev, fallbackText) {
  if (prev > 0) {
    const pct = (((curr - prev) / prev) * 100).toFixed(1);
    const up = curr >= prev;
    return {
      text: `${up ? "↑" : "↓"} ${Math.abs(pct)}% vs prev`,
      cls: up ? "up" : "down"
    };
  }
  if (curr > 0) return { text: `↑ ${formatNumber(curr)} new`, cls: "up" };
  return { text: fallbackText, cls: "" };
}

function setDashTrend(id, info) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = info.text;
  el.className = `stat-trend ${info.cls}`.trim();
}

function renderDashboard() {
  const monthLabel = document.getElementById("dashMonthLabel");
  if (monthLabel) {
    const mStr = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
    monthLabel.textContent = `Overview · ${mStr}`;
  }

  const range = document.getElementById("dashDateRangeSelect")?.value || "30";
  const isLifetime = range === "lifetime";
  const days = isLifetime ? 0 : Number(range);

  const nowMs = Date.now();
  const currCutoff = isLifetime ? "" : new Date(nowMs - days * 86400000).toISOString().slice(0, 10);
  const prevCutoff = isLifetime ? "" : new Date(nowMs - days * 2 * 86400000).toISOString().slice(0, 10);

  let visitors = 0, prevVisitors = 0;
  let downloads = 0, prevDownloads = 0;
  let productClicks = 0, prevProdClicks = 0;
  let socialClicks = 0, prevSocialClicks = 0;
  let socialViews = 0;
  const countryMap = {};
  const trafficByDay = {};

  function addCountry(target, mapObj, fields) {
    Object.entries(mapObj || {}).forEach(([country, stats]) => {
      const addVal = fields.reduce((acc, f) => acc + (stats?.[f] || 0), 0);
      if (addVal > 0) target[country] = (target[country] || 0) + addVal;
    });
  }

  if (isLifetime) {
    visitors = siteTotals.visitors || 0;
    downloads = siteTotals.downloads || 0;
    productClicks = siteTotals.productClicks || allProducts.reduce((a, p) => a + (p.clicks || 0), 0);
    socialClicks = socialTotals.clicks || allSocialLinks.reduce((a, l) => a + (l.clicks || 0), 0);
    socialViews = socialTotals.views || 0;

    addCountry(countryMap, siteTotals.countries, ["visitors", "downloads", "productClicks"]);
    addCountry(countryMap, socialTotals.countries, ["views", "clicks"]);

    // Build chart from available daily records
    siteDailyList.forEach((d) => {
      const key = d.date || d.id;
      trafficByDay[key] = (trafficByDay[key] || 0) + (d.visitors || 0);
    });
    socialDailyList.forEach((d) => {
      const key = d.date || d.id;
      trafficByDay[key] = (trafficByDay[key] || 0) + (d.views || 0);
    });
  } else {
    siteDailyList.forEach((d) => {
      const day = d.date || d.id;
      if (day >= currCutoff) {
        visitors += d.visitors || 0;
        downloads += d.downloads || 0;
        productClicks += d.productClicks || 0;
        trafficByDay[day] = (trafficByDay[day] || 0) + (d.visitors || 0);
        addCountry(countryMap, d.countries, ["visitors", "downloads", "productClicks"]);
      } else if (day >= prevCutoff && day < currCutoff) {
        prevVisitors += d.visitors || 0;
        prevDownloads += d.downloads || 0;
        prevProdClicks += d.productClicks || 0;
      }
    });

    socialDailyList.forEach((d) => {
      const day = d.date || d.id;
      if (day >= currCutoff) {
        socialClicks += d.clicks || 0;
        socialViews += d.views || 0;
        trafficByDay[day] = (trafficByDay[day] || 0) + (d.views || 0);
        addCountry(countryMap, d.countries, ["views", "clicks"]);
      } else if (day >= prevCutoff && day < currCutoff) {
        prevSocialClicks += d.clicks || 0;
      }
    });
  }

  // Fallback if visitors counter hasn't logged yet
  if (visitors === 0 && socialViews > 0) visitors = socialViews;

  // Content counts (date-filtered for posts/users/pngs/mods or total)
  const inRange = (iso) => isLifetime || !iso || iso.slice(0, 10) >= currCutoff;
  const inPrevRange = (iso) => !isLifetime && iso && iso.slice(0, 10) >= prevCutoff && iso.slice(0, 10) < currCutoff;

  const commPosts = allUploads.filter((u) => u.type === "Community");
  const pngItems = allUploads.filter((u) => u.type === "PNG");

  const usersCount = allUsers.length;
  const newUsersCurr = allUsers.filter((u) => inRange(u.createdAt)).length;
  const newUsersPrev = allUsers.filter((u) => inPrevRange(u.createdAt)).length;
  const bannedCount = allUsers.filter((u) => u.banned).length;

  const postsCurr = commPosts.filter((u) => inRange(u.createdAt)).length;
  const postsPrev = commPosts.filter((u) => inPrevRange(u.createdAt)).length;

  const pngsCurr = pngItems.filter((u) => inRange(u.createdAt)).length;
  const modsCurr = allMods.filter((m) => inRange(m.createdAt)).length;
  const totalModViews = allMods.reduce((acc, m) => acc + (m.views || 0), 0);

  const sortedCountries = Object.entries(countryMap).sort((a, b) => b[1] - a[1]);
  const topCountry = sortedCountries.length ? sortedCountries[0][0].replace(/_/g, " ") : "—";

  // Populate 9 KPI Cards
  document.getElementById("dashVisitors").textContent = formatNumber(visitors);
  setDashTrend("dashVisitorsSub", isLifetime ? { text: "All time", cls: "" } : computeTrendText(visitors, prevVisitors, "0 in range"));

  document.getElementById("dashUsers").textContent = formatNumber(usersCount);
  setDashTrend("dashUsersSub", isLifetime ? { text: `${bannedCount} banned`, cls: "" } : computeTrendText(newUsersCurr, newUsersPrev, `${bannedCount} banned`));

  document.getElementById("dashDownloads").textContent = formatNumber(downloads);
  setDashTrend("dashDownloadsSub", isLifetime ? { text: "Mods & PNGs", cls: "" } : computeTrendText(downloads, prevDownloads, "Mods & PNGs"));

  document.getElementById("dashPosts").textContent = formatNumber(isLifetime ? commPosts.length : postsCurr);
  setDashTrend("dashPostsSub", isLifetime ? { text: "Total posts", cls: "" } : computeTrendText(postsCurr, postsPrev, `${commPosts.length} total`));

  document.getElementById("dashPngs").textContent = formatNumber(pngItems.length);
  setDashTrend("dashPngsSub", { text: isLifetime ? "Published" : `+${pngsCurr} in range`, cls: pngsCurr > 0 ? "up" : "" });

  document.getElementById("dashMods").textContent = formatNumber(allMods.length);
  setDashTrend("dashModsSub", { text: isLifetime ? `${formatNumber(totalModViews)} views` : `+${modsCurr} · ${formatNumber(totalModViews)}v`, cls: modsCurr > 0 ? "up" : "" });

  document.getElementById("dashProductClicks").textContent = formatNumber(productClicks);
  setDashTrend("dashProductClicksSub", isLifetime ? { text: "Affiliate Buy", cls: "" } : computeTrendText(productClicks, prevProdClicks, "Affiliate Buy"));

  document.getElementById("dashSocialClicks").textContent = formatNumber(socialClicks);
  setDashTrend("dashSocialClicksSub", isLifetime ? { text: `${formatNumber(socialViews)} bio views`, cls: "" } : computeTrendText(socialClicks, prevSocialClicks, "Social Links"));

  document.getElementById("dashTopCountry").textContent = topCountry;
  setDashTrend("dashTopCountrySub", { text: sortedCountries.length ? `${formatNumber(sortedCountries[0][1])} hits` : "No data yet", cls: "" });

  // Traffic Chart + Highlight Cards
  document.getElementById("dashTrafficValue").textContent = formatNumber(visitors);
  renderDashTrafficChart(trafficByDay, isLifetime ? 14 : Math.min(days, 30));

  document.getElementById("dashTopCountryBig").textContent = topCountry;
  const tcList = document.getElementById("dashTopCountriesList");
  if (tcList) {
    const top4 = sortedCountries.slice(0, 4);
    if (!top4.length) {
      tcList.innerHTML = `<span class="muted-text">Traffic will appear as visitors browse.</span>`;
    } else {
      const maxC = Math.max(...top4.map(([, v]) => v), 1);
      tcList.innerHTML = top4.map(([cName, val]) => `
        <div class="geo-bar-row">
          <div class="geo-bar-top"><span>${escapeHtml(cName.replace(/_/g, " "))}</span><span>${formatNumber(val)}</span></div>
          <div class="geo-bar-track"><div class="geo-bar-fill" style="width:${Math.round((val / maxC) * 100)}%"></div></div>
        </div>
      `).join("");
    }
  }

  document.getElementById("dashLinkClicksBig").textContent = formatNumber(socialClicks + productClicks);
  document.getElementById("dashLinkClicksSub").textContent = `${formatNumber(socialClicks)} bio links · ${formatNumber(productClicks)} product clicks`;

  renderDashboardActivity();
}

function renderDashTrafficChart(dayMap, fallbackDays) {
  const box = document.getElementById("dashTrafficChartBox");
  const startEl = document.getElementById("dashTrafficStartDate");
  const midEl = document.getElementById("dashTrafficMidDate");
  const endEl = document.getElementById("dashTrafficEndDate");
  if (!box) return;

  let keys = Object.keys(dayMap).sort();
  if (!keys.length) {
    // Build empty zero-baseline timeline so chart still looks clean
    const count = Math.max(7, Math.min(fallbackDays || 14, 14));
    keys = Array.from({ length: count }, (_, i) =>
      new Date(Date.now() - (count - 1 - i) * 86400000).toISOString().slice(0, 10)
    );
  } else if (keys.length === 1) {
    const prev = new Date(new Date(`${keys[0]}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
    keys = [prev, keys[0]];
  } else if (keys.length > 30) {
    keys = keys.slice(-30);
  }

  const values = keys.map((k) => dayMap[k] || 0);
  const w = 640, h = 155, padX = 12, padTop = 16, padBot = 12;
  const maxY = Math.max(...values, 5);
  const stepX = keys.length > 1 ? (w - padX * 2) / (keys.length - 1) : 0;

  const coords = values.map((v, i) => [
    Math.round(padX + i * stepX),
    Math.round(h - padBot - (v / maxY) * (h - padTop - padBot))
  ]);

  const linePts = coords.map(([x, y]) => `${x},${y}`).join(" ");
  const areaPts = `${padX},${h - padBot} ${linePts} ${coords[coords.length - 1][0]},${h - padBot}`;
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#00c2ff";

  box.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:155px;" preserveAspectRatio="none">
      <defs>
        <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${escapeHtml(accent)}" stop-opacity="0.35" />
          <stop offset="100%" stop-color="${escapeHtml(accent)}" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points="${areaPts}" fill="url(#dashAreaGrad)" />
      <polyline points="${linePts}" fill="none" stroke="${escapeHtml(accent)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;

  if (startEl) startEl.textContent = formatShortDate(keys[0]);
  if (midEl) midEl.textContent = formatShortDate(keys[Math.floor(keys.length / 2)]);
  if (endEl) endEl.textContent = formatShortDate(keys[keys.length - 1]);
}

function getActivityIcon(action) {
  const a = String(action || "").toLowerCase();
  if (a.includes("png")) return "image";
  if (a.includes("mod")) return "blocks";
  if (a.includes("product")) return "shopping-bag";
  if (a.includes("poll")) return "bar-chart-2";
  if (a.includes("community") || a.includes("post")) return "message-square";
  if (a.includes("social") || a.includes("link")) return "link";
  if (a.includes("newsletter")) return "mail";
  if (a.includes("customize") || a.includes("theme")) return "paintbrush";
  return "activity";
}

function renderDashboardActivity() {
  const listEl = document.getElementById("dashRecentActivityList");
  if (!listEl) return;

  const recent = allLogs.slice(0, 6);
  if (!recent.length) {
    listEl.innerHTML = `<p class="muted-text" style="padding:10px 0;">No recent activity yet.</p>`;
    return;
  }

  listEl.innerHTML = recent.map((l) => `
    <div class="dash-activity-item">
      <div class="dash-activity-icon"><i data-lucide="${getActivityIcon(l.action)}"></i></div>
      <div class="dash-activity-text">
        <strong>${escapeHtml(l.action)}${l.details ? ` — ${escapeHtml(l.details)}` : ""}</strong>
        <span>${formatRelativeTime(l.createdAt)}</span>
      </div>
      <i data-lucide="chevron-right" class="dash-activity-chevron"></i>
    </div>
  `).join("");
  refreshIcons();
}

/* ==========================================================================
   10. CUSTOMIZE TAB (TAB ICON, TAB NAME, BG PHOTO & THEME COLOURS)
   ========================================================================== */
const COLOR_FIELDS = [
  { id: "custAccentColor", key: "accentColor" },
  { id: "custButtonTextColor", key: "buttonTextColor" },
  { id: "custHeadingColor", key: "headingColor" },
  { id: "custTextColor", key: "textColor" },
  { id: "custMutedTextColor", key: "mutedTextColor" },
  { id: "custCardColor", key: "cardColor" },
  { id: "custBodyBgColor", key: "bodyBgColor" }
];

function darkenHex(hex, percent = 14) {
  const clean = String(hex || "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const f = 1 - percent / 100;
  const r = Math.max(0, Math.round(((num >> 16) & 255) * f));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * f));
  const b = Math.max(0, Math.round((num & 255) * f));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function hexToRgba(hex, alpha = 0.14) {
  const clean = String(hex || "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return "";
  const num = parseInt(clean, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

// Sync color pickers with hex text inputs
COLOR_FIELDS.forEach(({ id }) => {
  const picker = document.getElementById(id);
  const hexIn = document.getElementById(`${id}Hex`);
  picker?.addEventListener("input", () => { if (hexIn) hexIn.value = picker.value; });
  hexIn?.addEventListener("input", () => {
    const val = hexIn.value.trim();
    if (/^#[0-9a-f]{6}$/i.test(val) && picker) picker.value = val;
  });
});

document.getElementById("custTabTitle")?.addEventListener("input", (e) => {
  document.getElementById("custTabTitlePreview").textContent = e.target.value.trim() || "MinecraftHangout";
});

document.getElementById("custBgOverlay")?.addEventListener("input", (e) => {
  document.getElementById("custBgOverlayVal").textContent = `${Math.round(parseFloat(e.target.value) * 100)}%`;
});

bindImageFileInput("custFaviconFile", "custFaviconFileName", 300, (dataUrl) => {
  custFaviconDataUrl = dataUrl;
  custFaviconRemoved = false;
  document.getElementById("custFaviconPreview").src = dataUrl;
});

document.getElementById("custFaviconUrl")?.addEventListener("input", (e) => {
  const url = e.target.value.trim();
  if (isSafeImgSrc(url)) {
    custFaviconRemoved = false;
    document.getElementById("custFaviconPreview").src = url;
  }
});

document.getElementById("custClearFaviconBtn")?.addEventListener("click", () => {
  custFaviconDataUrl = "";
  custFaviconRemoved = true;
  document.getElementById("custFaviconFile").value = "";
  document.getElementById("custFaviconUrl").value = "";
  document.getElementById("custFaviconFileName").textContent = "Default icon";
  document.getElementById("custFaviconPreview").src = "images.jpeg";
});

bindImageFileInput("custBgFile", "custBgFileName", 700, (dataUrl) => {
  custBgDataUrl = dataUrl;
  custBgRemoved = false;
  const prev = document.getElementById("custBgPreview");
  prev.style.backgroundImage = `url("${dataUrl}")`;
  prev.innerHTML = "";
});

document.getElementById("custBgUrl")?.addEventListener("input", (e) => {
  const url = e.target.value.trim();
  const prev = document.getElementById("custBgPreview");
  if (isSafeImgSrc(url)) {
    custBgRemoved = false;
    prev.style.backgroundImage = `url("${url}")`;
    prev.innerHTML = "";
  }
});

document.getElementById("custClearBgBtn")?.addEventListener("click", () => {
  custBgDataUrl = "";
  custBgRemoved = true;
  document.getElementById("custBgFile").value = "";
  document.getElementById("custBgUrl").value = "";
  document.getElementById("custBgFileName").textContent = "No background photo";
  const prev = document.getElementById("custBgPreview");
  prev.style.backgroundImage = "";
  prev.innerHTML = `<span class="muted-text">No background image set</span>`;
});

function fillCustomizeForm(cfg) {
  document.getElementById("custTabTitle").value = cfg.tabTitle || "MinecraftHangout";
  document.getElementById("custTabTitlePreview").textContent = cfg.tabTitle || "MinecraftHangout";

  document.getElementById("custFaviconUrl").value = (cfg.favicon || "").startsWith("http") ? cfg.favicon : "";
  document.getElementById("custFaviconPreview").src = isSafeImgSrc(cfg.favicon) ? cfg.favicon : "images.jpeg";
  document.getElementById("custFaviconFileName").textContent = cfg.favicon ? "Custom icon set" : "Default icon";

  document.getElementById("custBgUrl").value = (cfg.bgImage || "").startsWith("http") ? cfg.bgImage : "";
  const bgPrev = document.getElementById("custBgPreview");
  if (isSafeImgSrc(cfg.bgImage)) {
    bgPrev.style.backgroundImage = `url("${cfg.bgImage}")`;
    bgPrev.innerHTML = "";
    document.getElementById("custBgFileName").textContent = "Custom photo set";
  } else {
    bgPrev.style.backgroundImage = "";
    bgPrev.innerHTML = `<span class="muted-text">No background image set</span>`;
    document.getElementById("custBgFileName").textContent = "No background photo";
  }

  const ov = typeof cfg.bgOverlay === "number" ? cfg.bgOverlay : 0.72;
  document.getElementById("custBgOverlay").value = String(ov);
  document.getElementById("custBgOverlayVal").textContent = `${Math.round(ov * 100)}%`;

  COLOR_FIELDS.forEach(({ id, key }) => {
    const val = /^#[0-9a-f]{6}$/i.test(cfg[key] || "") ? cfg[key] : DEFAULT_CUSTOMIZE[key];
    const picker = document.getElementById(id);
    const hexIn = document.getElementById(`${id}Hex`);
    if (picker) picker.value = val;
    if (hexIn) hexIn.value = val;
  });

  document.getElementById("custApplyToAdmin").checked = cfg.applyToAdmin !== false;
}

function applyAdminCustomize(cfg) {
  const root = document.documentElement;
  const fav = document.getElementById("adminFavicon");
  if (fav) fav.href = isSafeImgSrc(cfg.favicon) ? cfg.favicon : "images.jpeg";

  document.title = cfg.tabTitle && cfg.tabTitle.trim()
    ? `Admin Panel — ${cfg.tabTitle.trim()}`
    : "Admin Panel — MinecraftHangout";

  const bgLayer = document.getElementById("adminCustomBgLayer");
  const bgOverlay = document.getElementById("adminCustomBgOverlay");

  if (cfg.applyToAdmin === false) {
    bgLayer?.classList.add("hidden");
    bgOverlay?.classList.add("hidden");
    ["--accent", "--accent-hover", "--accent-soft", "--accent-text", "--heading-color", "--text-main", "--text-muted", "--bg-surface", "--bg-body"]
      .forEach((v) => root.style.removeProperty(v));
    return;
  }

  if (bgLayer && bgOverlay) {
    if (isSafeImgSrc(cfg.bgImage)) {
      bgLayer.style.backgroundImage = `url("${cfg.bgImage}")`;
      bgLayer.classList.remove("hidden");
      const dim = typeof cfg.bgOverlay === "number" ? cfg.bgOverlay : 0.72;
      bgOverlay.style.background = `rgba(14, 16, 20, ${Math.min(0.95, Math.max(0, dim))})`;
      bgOverlay.classList.remove("hidden");
    } else {
      bgLayer.style.backgroundImage = "";
      bgLayer.classList.add("hidden");
      bgOverlay.classList.add("hidden");
    }
  }

  const setVar = (name, val) => {
    if (val && /^#[0-9a-f]{6}$/i.test(val)) {
      root.style.setProperty(name, val);
      return true;
    }
    root.style.removeProperty(name);
    return false;
  };

  if (setVar("--accent", cfg.accentColor)) {
    root.style.setProperty("--accent-hover", darkenHex(cfg.accentColor, 14));
    root.style.setProperty("--accent-soft", hexToRgba(cfg.accentColor, 0.14));
  }
  setVar("--accent-text", cfg.buttonTextColor);
  setVar("--heading-color", cfg.headingColor);
  setVar("--text-main", cfg.textColor);
  setVar("--text-muted", cfg.mutedTextColor);
  setVar("--bg-surface", cfg.cardColor);
  setVar("--bg-body", cfg.bodyBgColor);
}

document.getElementById("customizeForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const favUrl = document.getElementById("custFaviconUrl").value.trim();
  const bgUrl = document.getElementById("custBgUrl").value.trim();

  const finalFavicon = custFaviconRemoved ? "" : (custFaviconDataUrl || favUrl || customizeConfig.favicon || "");
  const finalBg = custBgRemoved ? "" : (custBgDataUrl || bgUrl || customizeConfig.bgImage || "");

  if (finalFavicon && !isSafeImgSrc(finalFavicon)) return showToast("Invalid favicon URL.");
  if (finalBg && !isSafeImgSrc(finalBg)) return showToast("Invalid background image URL.");

  const payload = {
    tabTitle: document.getElementById("custTabTitle").value.trim() || "MinecraftHangout",
    favicon: finalFavicon,
    bgImage: finalBg,
    bgOverlay: parseFloat(document.getElementById("custBgOverlay").value) || 0.72,
    applyToAdmin: document.getElementById("custApplyToAdmin").checked
  };

  COLOR_FIELDS.forEach(({ id, key }) => {
    const hex = document.getElementById(`${id}Hex`)?.value.trim() || "";
    payload[key] = /^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_CUSTOMIZE[key];
  });

  await setDoc(doc(db, "site_config", "customize"), payload, { merge: true });
  custFaviconDataUrl = "";
  custBgDataUrl = "";
  custFaviconRemoved = false;
  custBgRemoved = false;
  await logAdminAction("Theme Customized", payload.tabTitle);
  showToast("Customize settings saved live!");
});

document.getElementById("custResetBtn")?.addEventListener("click", async () => {
  if (!window.confirm("Reset tab icon, name, background photo, and all colors back to default?")) return;
  await setDoc(doc(db, "site_config", "customize"), { ...DEFAULT_CUSTOMIZE });
  custFaviconDataUrl = "";
  custBgDataUrl = "";
  custFaviconRemoved = false;
  custBgRemoved = false;
  await logAdminAction("Theme Reset", "Restored default colors & tab identity");
  showToast("Theme reset to default!");
});

/* ==========================================================================
   11. UPLOAD DROPDOWN & SOCIAL LINKS STUDIO MODAL
   ========================================================================== */
function switchSlStudioModalTab(tabName) {
  document.querySelectorAll("[data-sl-modal-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.slModalTab === tabName);
  });
  document.querySelectorAll(".sl-modal-pane").forEach((pane) => {
    pane.classList.toggle("active", pane.id === `sl-modal-pane-${tabName}`);
  });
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

// Topbar Upload Dropdown items
document.querySelectorAll("[data-open-upload]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const type = btn.dataset.openUpload;
    if (type === "mod") {
      editingModId = null;
      modThumbDataUrl = "";
      document.getElementById("modForm")?.reset();
      document.getElementById("modThumbFileName").textContent = "No file";
      document.getElementById("modModalHeading").textContent = "Upload Mod";
      openModal("modUploadModal");
    } else if (type === "png") {
      editingPngId = null;
      pngThumbDataUrl = "";
      document.getElementById("pngUploadForm")?.reset();
      document.getElementById("pngThumbFileName").textContent = "No PNG chosen";
      openModal("pngUploadModal");
    } else if (type === "community") {
      commThumbDataUrl = "";
      document.getElementById("commUploadForm")?.reset();
      document.getElementById("commThumbFileName").textContent = "No photo chosen";
      openModal("communityUploadModal");
    } else if (type === "product") {
      editingProductId = null;
      prodThumbDataUrl = "";
      document.getElementById("productForm")?.reset();
      document.getElementById("prodThumbFileName").textContent = "No file";
      document.getElementById("prodModalHeading").textContent = "Upload Product";
      document.getElementById("prodSubmitBtn").textContent = "Publish Product";
      openModal("productUploadModal");
    } else if (type === "poll") {
      pollOpt1ImgUrl = "";
      pollOpt2ImgUrl = "";
      document.getElementById("pollForm")?.reset();
      document.getElementById("pollImagesWrap")?.classList.add("hidden");
      document.getElementById("pollOpt1Name").textContent = "None";
      document.getElementById("pollOpt2Name").textContent = "None";
      openModal("pollUploadModal");
    } else if (type === "sociallinks") {
      openSocialLinksStudioModal("addlink");
    }
  });
});

// Social Link custom icon file
bindImageFileInput("slLinkCustomIconFile", "slLinkCustomIconFileName", 400, (dataUrl) => {
  slCustomIconDataUrl = dataUrl;
});

function resetSocialLinkForm() {
  editingSocialLinkId = null;
  slCustomIconDataUrl = "";
  document.getElementById("socialLinkForm")?.reset();
  document.getElementById("slLinkCustomIconFileName").textContent = "No icon chosen";
  document.getElementById("slSaveLinkBtn").textContent = "Save Link Live";
}

document.getElementById("slResetLinkFormBtn")?.addEventListener("click", () => {
  resetSocialLinkForm();
  markModalClean("socialLinksStudioModal");
});

document.getElementById("socialLinkForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("slLinkTitleInput").value.trim();
  const url = document.getElementById("slLinkUrlInput").value.trim();
  if (!isSafeUrl(url)) return showToast("Enter a valid https:// or #section URL.");

  const customUrlInput = document.getElementById("slLinkCustomIconUrl").value.trim();
  if (customUrlInput && !isSafeImgSrc(customUrlInput)) return showToast("Invalid custom icon URL.");

  const existing = editingSocialLinkId ? allSocialLinks.find((x) => x.id === editingSocialLinkId) : null;
  const finalCustomIcon = slCustomIconDataUrl || customUrlInput || (editingSocialLinkId ? (existing?.customIconUrl || "") : "");

  const payload = {
    title,
    url,
    description: document.getElementById("slLinkDescInput").value.trim(),
    icon: document.getElementById("slLinkIconInput").value,
    textAlign: document.getElementById("slLinkTextAlignInput").value,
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
  closeModal("socialLinksStudioModal", true);
});

// Social Links Profile Photo -> Circular Cropper
document.getElementById("slAvatarFile")?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  openCropper(
    file,
    (croppedUrl) => {
      slAvatarDataUrl = croppedUrl;
      document.getElementById("slAvatarFileName").textContent = "Cropped photo ready";
    },
    () => { e.target.value = ""; }
  );
});

function fillSocialProfileForm() {
  document.getElementById("slNameInput").value = socialProfile.name || "Rehan";
  document.getElementById("slBioInput").value = socialProfile.bio || "";
  document.getElementById("slAvatarUrl").value = (socialProfile.avatar || "").startsWith("http") ? socialProfile.avatar : "";
  document.getElementById("slAvatarFileName").textContent = socialProfile.avatar ? "Current photo set" : "No photo chosen";

  document.getElementById("slProfileAlignInput").value = socialProfile.profileAlign || "center";
  document.getElementById("slLinksTextAlignInput").value = socialProfile.linksTextAlign || "left";
  document.getElementById("slFontFamilyInput").value = socialProfile.fontFamily || "Plus Jakarta Sans";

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

document.getElementById("slProfileForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const avatarUrlInput = document.getElementById("slAvatarUrl").value.trim();
  const finalAvatar = slAvatarDataUrl || avatarUrlInput || socialProfile.avatar || "";

  const payload = {
    name: document.getElementById("slNameInput").value.trim() || "Rehan",
    bio: document.getElementById("slBioInput").value.trim(),
    avatar: finalAvatar,
    profileAlign: document.getElementById("slProfileAlignInput").value || "center",
    linksTextAlign: document.getElementById("slLinksTextAlignInput").value || "left",
    fontFamily: document.getElementById("slFontFamilyInput").value || "Plus Jakarta Sans",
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
  await logAdminAction("Social Profile Updated", payload.name);
  showToast("Profile & layout saved live!");
  closeModal("socialLinksStudioModal", true);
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
      fillSocialProfileForm();
      document.getElementById("slLinkTitleInput").value = link.title || "";
      document.getElementById("slLinkUrlInput").value = link.url || "";
      document.getElementById("slLinkDescInput").value = link.description || "";
      document.getElementById("slLinkIconInput").value = link.icon || "link";
      document.getElementById("slLinkTextAlignInput").value = link.textAlign || "";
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
      if (!window.confirm(`Delete "${link.title}"?`)) return;
      await deleteDoc(doc(db, "social_links", link.id));
      await logAdminAction("Social Link Deleted", link.title);
      showToast("Link deleted.");
    });

    box.appendChild(row);
  });
}

// Live Mobile Preview (mirrors Beacons.ai alignment, font & text alignment)
function renderLiveMobilePreview() {
  const screen = document.getElementById("prevPhoneScreen");
  const card = document.getElementById("prevProfileCard");
  if (!screen || !card) return;

  const fontName = socialProfile.fontFamily || "Plus Jakarta Sans";
  screen.style.setProperty("--sl-font", SL_FONT_MAP[fontName] || SL_FONT_MAP["Plus Jakarta Sans"]);

  const align = ["left", "center", "right"].includes(socialProfile.profileAlign) ? socialProfile.profileAlign : "center";
  card.classList.remove("align-left", "align-center", "align-right");
  card.classList.add(`align-${align}`);

  const n = socialProfile.name || "Rehan";
  document.getElementById("prevAvatar").innerHTML = isSafeImgSrc(socialProfile.avatar)
    ? `<img src="${escapeHtml(socialProfile.avatar)}" alt="${escapeHtml(n)}" />`
    : escapeHtml(n.charAt(0).toUpperCase());
  document.getElementById("prevName").textContent = n;
  document.getElementById("prevBio").textContent = socialProfile.bio || "";
  document.getElementById("prevBadge").classList.toggle("hidden", socialProfile.showVerified === false);
  document.getElementById("prevNlBox").classList.toggle("hidden", socialProfile.newsletterEnabled === false);

  const s = socialProfile.socials || {};
  document.getElementById("prevIconsRow").innerHTML = Object.entries(s)
    .filter(([, v]) => Boolean(v))
    .map(([k]) => `<span>${escapeHtml(k.slice(0, 2).toUpperCase())}</span>`)
    .join("");

  const defaultAlign = socialProfile.linksTextAlign || "left";
  const visibleLinks = allSocialLinks.filter((l) => l.visible !== false);
  document.getElementById("prevLinksList").innerHTML = visibleLinks.length
    ? visibleLinks.map((l) => {
        const tAlign = l.textAlign || defaultAlign;
        return `<div class="sl-prev-link-item text-${escapeHtml(tAlign)}"><span>${escapeHtml(l.title)}</span><span>→</span></div>`;
      }).join("")
    : `<p class="muted-text" style="text-align:center;">No visible links</p>`;
}

// QR Code Modal
document.getElementById("openQrModalBtn")?.addEventListener("click", () => {
  const qrUrl = `${PUBLIC_SITE_URL}#sociallinks`;
  const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(qrUrl)}`;
  document.getElementById("qrCodeImg").src = qrApi;
  document.getElementById("downloadQrLink").href = qrApi;
  openModal("qrModal");
});

document.getElementById("copyBioUrlBtn")?.addEventListener("click", () => {
  navigator.clipboard?.writeText(`${PUBLIC_SITE_URL}#sociallinks`);
  showToast("Social Links URL copied!");
});

/* ==========================================================================
   12. SOCIAL LINKS ANALYTICS & NEWSLETTER SUBSCRIBERS
   ========================================================================== */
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
    socialDailyList.filter((d) => (d.date || d.id) >= cutoff).forEach((d) => {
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

  const ctr = views > 0 ? `${((clicks / views) * 100).toFixed(1)}%` : "0%";
  const sortedCountries = Object.entries(countryMap).sort(
    (a, b) => ((b[1].views || 0) + (b[1].clicks || 0)) - ((a[1].views || 0) + (a[1].clicks || 0))
  );
  const topCountry = sortedCountries.length ? sortedCountries[0][0].replace(/_/g, " ") : "—";

  document.getElementById("slKpiViews").textContent = formatNumber(views);
  document.getElementById("slKpiClicks").textContent = formatNumber(clicks);
  document.getElementById("slKpiCtr").textContent = ctr;
  document.getElementById("slKpiCountry").textContent = topCountry;

  const tbody = document.getElementById("slPerLinkTableBody");
  tbody.innerHTML = allSocialLinks.length
    ? allSocialLinks.map((l) => {
        const c = perLinkMap[l.id] || 0;
        const share = clicks > 0 ? `${Math.round((c / clicks) * 100)}%` : "0%";
        return `<tr><td><strong>${escapeHtml(l.title)}</strong></td><td>${formatNumber(c)}</td><td><span class="badge">${share}</span></td></tr>`;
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
  const sorted = [...socialDailyList].sort((a, b) => (a.date || a.id).localeCompare(b.date || b.id)).slice(-14);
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
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#2e3340" stroke-width="1" />
      <polyline fill="none" stroke="#00c2ff" stroke-width="3" points="${viewPts}" />
      <polyline fill="none" stroke="#22c55e" stroke-width="3" points="${clickPts}" />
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
      <td style="text-align:right;"><button type="button" class="btn-icon-sm danger del-sub-btn" title="Delete"><i data-lucide="trash-2"></i></button></td>
    `;
    tr.querySelector(".del-sub-btn").addEventListener("click", async () => {
      if (!window.confirm(`Remove ${sub.email}?`)) return;
      await deleteDoc(doc(db, "newsletter_subscribers", sub.id));
      await logAdminAction("Subscriber Removed", sub.email);
      showToast("Subscriber removed.");
    });
    tb.appendChild(tr);
  });
  refreshIcons();
}

document.getElementById("slExportCsvBtn")?.addEventListener("click", () => {
  if (!allSubscribers.length) return showToast("No subscribers to export.");
  const rows = ["Email,SubscribedAt", ...allSubscribers.map((s) => `"${String(s.email || "").replace(/"/g, '""')}","${s.subscribedAt || ""}"`)];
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
      closeModal("socialLinksStudioModal", true);
    } catch {
      const bcc = allSubscribers.map((s) => s.email).join(",");
      window.open(`mailto:?bcc=${encodeURIComponent(bcc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + footer)}`);
      showToast("Direct API blocked — opened Mail App with BCC instead.");
    }
  } else {
    const bcc = allSubscribers.map((s) => s.email).join(",");
    window.open(`mailto:?bcc=${encodeURIComponent(bcc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body + footer)}`);
    await logAdminAction("Newsletter Prepared", subject);
    showToast("Opened Mail App with all subscribers in BCC!");
    closeModal("socialLinksStudioModal", true);
  }
});

/* ==========================================================================
   13. MODS MANAGER
   ========================================================================== */
bindImageFileInput("modThumbFile", "modThumbFileName", 700, (dataUrl) => {
  modThumbDataUrl = dataUrl;
});

document.getElementById("modForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const existing = editingModId ? allMods.find((x) => x.id === editingModId) : null;
  const thumbUrl = document.getElementById("modThumbUrl").value.trim();

  const payload = {
    type: "Mod",
    edition: document.getElementById("modEdition").value,
    title: document.getElementById("modTitle").value.trim(),
    subtitle: document.getElementById("modSubtitle").value.trim(),
    version: document.getElementById("modVersion").value.trim(),
    modrinthUrl: document.getElementById("modrinthUrl").value.trim(),
    curseforgeUrl: document.getElementById("curseforgeUrl").value.trim(),
    thumb: modThumbDataUrl || thumbUrl || (editingModId ? (existing?.thumb || "") : ""),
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
  editingModId = null;
  modThumbDataUrl = "";
  closeModal("modUploadModal", true);
});

document.getElementById("searchMods")?.addEventListener("input", renderModsGrid);
document.getElementById("filterModEdition")?.addEventListener("change", renderModsGrid);

function renderModsGrid() {
  const g = document.getElementById("modsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  const term = (document.getElementById("searchMods")?.value || "").trim().toLowerCase();
  const ed = document.getElementById("filterModEdition")?.value || "ALL";

  const list = allMods.filter((m) => (ed === "ALL" || (m.edition || "Java") === ed) && (m.title || "").toLowerCase().includes(term));
  if (!list.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No mods found.</p>`;
    return;
  }

  list.forEach((m) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${isSafeImgSrc(m.thumb) ? `<img src="${escapeHtml(m.thumb)}" alt="${escapeHtml(m.title)}" />` : `<i data-lucide="blocks"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(m.title)} <span class="badge">${escapeHtml(m.edition || "Java")}</span></div>
        <div class="item-sub">${escapeHtml(m.version || "")} · ${formatNumber(m.views || 0)} views</div>
        <div class="item-actions">
          <button type="button" class="btn-icon-sm star-btn ${m.featured ? "starred" : ""}" title="Feature"><i data-lucide="star"></i></button>
          <button type="button" class="btn-icon-sm edit-btn" title="Edit"><i data-lucide="pencil"></i></button>
          <button type="button" class="btn-icon-sm danger del-btn" title="Delete"><i data-lucide="trash-2"></i></button>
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
    c.querySelector(".del-btn").addEventListener("click", async () => {
      if (!window.confirm(`Delete "${m.title}"?`)) return;
      await deleteDoc(doc(db, "mods", m.id));
      await logAdminAction("Mod Deleted", m.title);
    });
    g.appendChild(c);
  });
  refreshIcons();
}

/* ==========================================================================
   14. MINECRAFT PNGS SECTION (HIDDEN HASHTAGS + EDIT/DELETE)
   ========================================================================== */
bindImageFileInput("pngThumbFile", "pngThumbFileName", 700, (dataUrl) => {
  pngThumbDataUrl = dataUrl;
});

document.getElementById("pngUploadForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("pngTitleInput").value.trim();
  const hashtags = document.getElementById("pngHashtagsInput").value.trim();
  const urlVal = document.getElementById("pngThumbUrl").value.trim();
  const existing = editingPngId ? allUploads.find((x) => x.id === editingPngId) : null;
  const thumb = pngThumbDataUrl || urlVal || (editingPngId ? (existing?.thumb || "") : "");

  if (!thumb) return showToast("Please select a PNG file or paste a URL.");

  if (editingPngId) {
    await updateDoc(doc(db, "uploads", editingPngId), { title, hashtags, thumb });
    await logAdminAction("PNG Edited", title);
    showToast("PNG updated live!");
  } else {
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
    showToast("Minecraft PNG published live!");
  }

  editingPngId = null;
  pngThumbDataUrl = "";
  closeModal("pngUploadModal", true);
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
    return `${u.title || ""} ${u.hashtags || ""}`.toLowerCase().includes(term);
  });

  if (!list.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No PNGs found.</p>`;
    return;
  }

  list.forEach((item) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${isSafeImgSrc(item.thumb) ? `<img src="${escapeHtml(item.thumb)}" alt="${escapeHtml(item.title)}" />` : `<i data-lucide="image"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(item.title)}</div>
        <div class="item-sub">${item.hashtags ? escapeHtml(item.hashtags) : "No hidden hashtags"}</div>
        <div class="item-actions">
          <button type="button" class="btn-icon-sm edit-btn"><i data-lucide="pencil"></i> Edit</button>
          <button type="button" class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button>
        </div>
      </div>
    `;
    c.querySelector(".edit-btn").addEventListener("click", () => {
      editingPngId = item.id;
      pngThumbDataUrl = "";
      document.getElementById("pngTitleInput").value = item.title || "";
      document.getElementById("pngHashtagsInput").value = item.hashtags || "";
      document.getElementById("pngThumbUrl").value = (item.thumb || "").startsWith("http") ? item.thumb : "";
      document.getElementById("pngThumbFileName").textContent = item.thumb ? "Existing PNG" : "No PNG chosen";
      openModal("pngUploadModal");
    });
    c.querySelector(".del-btn").addEventListener("click", async () => {
      if (!window.confirm(`Delete PNG "${item.title}"?`)) return;
      await deleteDoc(doc(db, "uploads", item.id));
      await logAdminAction("PNG Deleted", item.title);
    });
    g.appendChild(c);
  });
  refreshIcons();
}

/* ==========================================================================
   15. COMMUNITY POSTS SECTION
   ========================================================================== */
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

  commThumbDataUrl = "";
  await logAdminAction("Community Post Published", title);
  closeModal("communityUploadModal", true);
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
    return `${u.title || ""} ${u.author || ""} ${u.hashtags || ""}`.toLowerCase().includes(term);
  });

  if (!list.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No community posts found.</p>`;
    return;
  }

  list.forEach((item) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${isSafeImgSrc(item.thumb) ? `<img src="${escapeHtml(item.thumb)}" alt="${escapeHtml(item.title)}" />` : `<i data-lucide="camera"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(item.title)}</div>
        <div class="item-sub">by ${escapeHtml(item.author || "User")} · ${(item.likes || []).length} likes · ${(item.comments || []).length} comments</div>
        <div class="item-actions"><button type="button" class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div>
      </div>
    `;
    c.querySelector(".del-btn").addEventListener("click", async () => {
      if (!window.confirm(`Delete post "${item.title}"?`)) return;
      await deleteDoc(doc(db, "uploads", item.id));
      await logAdminAction("Post Deleted", item.title);
    });
    g.appendChild(c);
  });
  refreshIcons();
}

/* ==========================================================================
   16. PRODUCTS MANAGER (CUT/MRP PRICE + ACTUAL PRICE + DESCRIPTION + EDIT)
   ========================================================================== */
bindImageFileInput("prodThumbFile", "prodThumbFileName", 700, (dataUrl) => {
  prodThumbDataUrl = dataUrl;
});

document.getElementById("productForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("prodTitle").value.trim();
  const url = document.getElementById("prodUrl").value.trim();
  if (!isSafeUrl(url)) return showToast("Please enter a valid affiliate URL.");

  const existing = editingProductId ? allProducts.find((x) => x.id === editingProductId) : null;
  const thumbUrl = document.getElementById("prodThumbUrl").value.trim();

  const payload = {
    type: "Product",
    title,
    description: document.getElementById("prodDesc").value.trim(),
    originalPrice: document.getElementById("prodOrigPrice").value.trim(),
    price: document.getElementById("prodPrice").value.trim(),
    url,
    thumb: prodThumbDataUrl || thumbUrl || (editingProductId ? (existing?.thumb || "") : "")
  };

  if (editingProductId) {
    await updateDoc(doc(db, "products", editingProductId), payload);
    await logAdminAction("Product Edited", title);
    showToast("Product updated live!");
  } else {
    await addDoc(collection(db, "products"), {
      ...payload,
      likes: [],
      clicks: 0,
      createdAt: new Date().toISOString()
    });
    await logAdminAction("Product Published", title);
    showToast("Product published live!");
  }

  editingProductId = null;
  prodThumbDataUrl = "";
  closeModal("productUploadModal", true);
});

document.getElementById("searchProductsAdmin")?.addEventListener("input", renderProductsGrid);

function renderProductsGrid() {
  const g = document.getElementById("productsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  const term = (document.getElementById("searchProductsAdmin")?.value || "").trim().toLowerCase();

  const list = allProducts.filter((p) => !term || `${p.title || ""} ${p.price || ""}`.toLowerCase().includes(term));
  if (!list.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No products found.</p>`;
    return;
  }

  list.forEach((p) => {
    const orig = p.originalPrice ? `<span style="text-decoration:line-through;opacity:0.65;margin-right:6px;">${escapeHtml(p.originalPrice)}</span>` : "";
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb" style="background:#fff;">${isSafeImgSrc(p.thumb) ? `<img src="${escapeHtml(p.thumb)}" alt="${escapeHtml(p.title)}" />` : `<i data-lucide="shopping-bag" style="color:#0f172a;"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${escapeHtml(p.title)}</div>
        <div class="item-sub">${orig}<strong style="color:var(--accent);">${escapeHtml(p.price || "")}</strong> · ${formatNumber(p.clicks || 0)} clicks</div>
        <div class="item-actions">
          <button type="button" class="btn-icon-sm edit-btn"><i data-lucide="pencil"></i> Edit</button>
          <button type="button" class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button>
        </div>
      </div>
    `;
    c.querySelector(".edit-btn").addEventListener("click", () => {
      editingProductId = p.id;
      prodThumbDataUrl = "";
      document.getElementById("prodModalHeading").textContent = "Edit Product";
      document.getElementById("prodSubmitBtn").textContent = "Update Product";
      document.getElementById("prodTitle").value = p.title || "";
      document.getElementById("prodDesc").value = p.description || "";
      document.getElementById("prodOrigPrice").value = p.originalPrice || "";
      document.getElementById("prodPrice").value = p.price || "";
      document.getElementById("prodUrl").value = p.url || "";
      document.getElementById("prodThumbUrl").value = (p.thumb || "").startsWith("http") ? p.thumb : "";
      document.getElementById("prodThumbFileName").textContent = p.thumb ? "Existing image" : "No file";
      openModal("productUploadModal");
    });
    c.querySelector(".del-btn").addEventListener("click", async () => {
      if (!window.confirm(`Delete product "${p.title}"?`)) return;
      await deleteDoc(doc(db, "products", p.id));
      await logAdminAction("Product Deleted", p.title);
    });
    g.appendChild(c);
  });
  refreshIcons();
}

/* ==========================================================================
   17. POLLS, USERS, SITE CONTROL, BACKUP & LOGS
   ========================================================================== */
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
  pollOpt1ImgUrl = "";
  pollOpt2ImgUrl = "";
  await logAdminAction("Poll Created", question);
  closeModal("pollUploadModal", true);
  showToast("Poll published!");
});

function renderPollsGrid() {
  const g = document.getElementById("pollsAdminGrid");
  if (!g) return;
  g.innerHTML = "";
  if (!allPolls.length) {
    g.innerHTML = `<p class="muted-text" style="grid-column:1/-1;text-align:center;padding:24px;">No polls yet.</p>`;
    return;
  }
  allPolls.forEach((p) => {
    const c = document.createElement("div");
    c.className = "item-card";
    c.innerHTML = `
      <div class="item-body">
        <div class="item-title">${escapeHtml(p.question)}</div>
        <div class="item-sub">${escapeHtml(p.option1Text)} (${p.option1Votes?.length || 0}) vs ${escapeHtml(p.option2Text)} (${p.option2Votes?.length || 0})</div>
        <div class="item-actions"><button type="button" class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div>
      </div>
    `;
    c.querySelector(".del-btn").addEventListener("click", async () => {
      if (!window.confirm("Delete poll?")) return;
      await deleteDoc(doc(db, "polls", p.id));
      await logAdminAction("Poll Deleted", p.question);
    });
    g.appendChild(c);
  });
  refreshIcons();
}

document.getElementById("searchUsers")?.addEventListener("input", renderUsersTable);

function renderUsersTable() {
  const tb = document.getElementById("usersTableBody");
  if (!tb) return;
  tb.innerHTML = "";
  const term = (document.getElementById("searchUsers")?.value || "").trim().toLowerCase();

  allUsers
    .filter((u) => `${u.displayName || ""} ${u.username || ""} ${u.email || ""}`.toLowerCase().includes(term))
    .forEach((u) => {
      const tr = document.createElement("tr");
      const isAdm = ADMIN_EMAILS.includes((u.email || "").toLowerCase());
      tr.innerHTML = `
        <td><strong>${escapeHtml(u.displayName || u.username)}</strong></td>
        <td>@${escapeHtml(u.username || "")}</td>
        <td>${escapeHtml(u.email || "")}</td>
        <td><span class="badge ${u.banned ? "danger" : "success"}">${u.banned ? "Banned" : "Active"}</span></td>
        <td>${isAdm ? `<span class="badge">Owner</span>` : `<button type="button" class="btn-icon-sm ban-btn">${u.banned ? "Unban" : "Ban"}</button>`}</td>
      `;
      const banBtn = tr.querySelector(".ban-btn");
      if (banBtn) {
        banBtn.addEventListener("click", async () => {
          await updateDoc(doc(db, "users", u.id), { banned: !u.banned });
          await logAdminAction(u.banned ? "User Unbanned" : "User Banned", u.email || u.username);
        });
      }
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
  await logAdminAction("Site Controls Updated", "Banner / Maintenance");
  showToast("Site controls saved!");
});

document.getElementById("quickBackupBtn")?.addEventListener("click", () => {
  const backup = {
    exportedAt: new Date().toISOString(),
    customizeConfig,
    socialProfile,
    socialLinks: allSocialLinks,
    subscribers: allSubscribers,
    mods: allMods,
    uploads: allUploads,
    products: allProducts,
    polls: allPolls,
    users: allUsers,
    siteConfig,
    siteTotals,
    socialTotals
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  a.download = `mh-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast("JSON backup exported!");
});

function renderLogs() {
  const tb = document.getElementById("logsTableBody");
  if (!tb) return;
  tb.innerHTML = allLogs.length
    ? allLogs.map((l) => `
        <tr>
          <td><span class="badge">${escapeHtml(l.action)}</span></td>
          <td>${escapeHtml(l.details || "")}</td>
          <td>${escapeHtml(l.admin || "")}</td>
          <td style="white-space:nowrap;">${formatRelativeTime(l.createdAt)}</td>
        </tr>
      `).join("")
    : `<tr><td colspan="4" class="muted-text">No logs yet.</td></tr>`;
}

document.getElementById("clearLogsBtn")?.addEventListener("click", async () => {
  if (!allLogs.length) return;
  if (!window.confirm("Clear all recent activity logs?")) return;
  for (const l of allLogs) {
    await deleteDoc(doc(db, "admin_logs", l.id));
  }
  showToast("Logs cleared.");
});
