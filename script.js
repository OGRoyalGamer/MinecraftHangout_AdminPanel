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
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  onSnapshot,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ==========================================
// FIREBASE CONFIG (SAME AS MAIN WEBSITE)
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
// STATE
// ==========================================
let currentAdmin = null;
let allMods = [];
let allUploads = [];
let allUsers = [];

let editingModId = null;
let modThumbDataUrl = "";

let editingUploadId = null;
let uploadThumbDataUrl = "";

// ==========================================
// HELPERS & THEME
// ==========================================
const toastEl = document.getElementById("toast");
let toastTimer;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("mh_theme", theme);
  const icon = document.getElementById("themeIcon");
  if (icon) {
    icon.setAttribute("data-lucide", theme === "dark" ? "sun" : "moon");
    lucide.createIcons();
  }
}

applyTheme(localStorage.getItem("mh_theme") || "dark");

document.getElementById("themeToggleBtn").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

document.getElementById("settingsThemeBtn").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
});

document.getElementById("authorizedEmailsList").textContent = ADMIN_EMAILS.join("  •  ");

// Live Clock
function updateClock() {
  const el = document.getElementById("liveClock");
  if (el) {
    el.textContent = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }
}
setInterval(updateClock, 1000);
updateClock();

// ==========================================
// SIDEBAR & NAVIGATION
// ==========================================
const tabTitles = {
  dashboard: "Dashboard",
  mods: "Mods Manager",
  uploads: "PNGs & Media",
  users: "Registered Users",
  settings: "Settings"
};

function switchTab(tabName) {
  document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `tab-${tabName}`);
  });
  document.getElementById("topbarTitle").textContent = tabTitles[tabName] || "Admin";
  document.body.classList.remove("sidebar-open");
}

document.querySelectorAll(".nav-item[data-tab]").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.querySelectorAll("[data-quick]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const action = btn.dataset.quick;
    if (action === "add-mod") switchTab("mods");
    if (action === "add-png") switchTab("uploads");
    if (action === "view-users") switchTab("users");
  });
});

document.getElementById("menuToggleBtn").addEventListener("click", () => {
  document.body.classList.toggle("sidebar-open");
});

document.getElementById("sidebarBackdrop").addEventListener("click", () => {
  document.body.classList.remove("sidebar-open");
});

// ==========================================
// ADMIN AUTHENTICATION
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

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    loginError.textContent = "Invalid email or password.";
    loginError.classList.remove("hidden");
  }
});

document.getElementById("adminLogoutBtn").addEventListener("click", async () => {
  await signOut(auth);
  showToast("Logged out from Admin Panel.");
});

let listenersStarted = false;

onAuthStateChanged(auth, (user) => {
  if (user && ADMIN_EMAILS.includes((user.email || "").toLowerCase())) {
    currentAdmin = user;
    loginGate.classList.add("hidden");
    adminApp.classList.remove("hidden");

    const name = user.email.split("@")[0];
    document.getElementById("sidebarAdminName").textContent = name;
    document.getElementById("sidebarAdminEmail").textContent = user.email;
    document.getElementById("sidebarAvatar").textContent = name.charAt(0).toUpperCase();

    if (!listenersStarted) {
      startRealtimeListeners();
      listenersStarted = true;
    }
    lucide.createIcons();
  } else {
    currentAdmin = null;
    if (user) signOut(auth);
    adminApp.classList.add("hidden");
    loginGate.classList.remove("hidden");
  }
});

// ==========================================
// REAL-TIME FIRESTORE LISTENERS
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

  onSnapshot(collection(db, "users"), (snap) => {
    allUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    updateDashboard();
    renderUsersTable();
  });
}

// ==========================================
// DASHBOARD STATS & RECENT ACTIVITY
// ==========================================
function updateDashboard() {
  const pngCount = allUploads.filter((u) => u.type === "PNG").length;

  document.getElementById("statMods").textContent = allMods.length;
  document.getElementById("statPngs").textContent = pngCount;
  document.getElementById("statUploads").textContent = allUploads.length;
  document.getElementById("statUsers").textContent = allUsers.length;

  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgeUploads").textContent = allUploads.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;

  const combined = [...allMods, ...allUploads]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 6);

  const tbody = document.getElementById("recentActivityBody");
  if (combined.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">No activity yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = combined
    .map((item) => {
      const dateStr = item.createdAt
        ? new Date(item.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
        : "—";
      return `
        <tr>
          <td><strong>${item.title || "Untitled"}</strong></td>
          <td><span class="badge">${item.type || "Item"}</span></td>
          <td>${item.author || "Admin"}</td>
          <td>${dateStr}</td>
        </tr>
      `;
    })
    .join("");
}

// ==========================================
// MODS CRUD
// ==========================================
document.getElementById("modThumbFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => (modThumbDataUrl = ev.target.result);
  reader.readAsDataURL(file);
});

function resetModForm() {
  editingModId = null;
  modThumbDataUrl = "";
  document.getElementById("modForm").reset();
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
    url: document.getElementById("modUrl").value.trim() || "#",
    thumb: modThumbDataUrl || document.getElementById("modThumbUrl").value.trim(),
    authorId: currentAdmin.uid,
    author: currentAdmin.email.split("@")[0]
  };

  try {
    if (editingModId) {
      await updateDoc(doc(db, "mods", editingModId), payload);
      showToast(`Mod "${payload.title}" updated live!`);
    } else {
      await addDoc(collection(db, "mods"), { ...payload, createdAt: new Date().toISOString() });
      showToast(`Mod "${payload.title}" published live!`);
    }
    resetModForm();
  } catch {
    showToast("Error saving mod (keep image under 700KB).");
  }
});

document.getElementById("searchMods").addEventListener("input", renderModsGrid);

function renderModsGrid() {
  const grid = document.getElementById("modsAdminGrid");
  const term = document.getElementById("searchMods").value.trim().toLowerCase();
  const filtered = allMods.filter((m) => (m.title || "").toLowerCase().includes(term));

  grid.innerHTML = "";
  if (filtered.length === 0) {
    grid.innerHTML = `<p class="muted-text">No mods found.</p>`;
    return;
  }

  filtered.forEach((mod) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `
      <div class="item-thumb">
        ${mod.thumb ? `<img src="${mod.thumb}" alt="${mod.title}" />` : `<i data-lucide="blocks"></i>`}
      </div>
      <div class="item-body">
        <div class="item-title">${mod.title}</div>
        <div class="item-sub">${mod.subtitle || "No description"}</div>
        <div class="item-actions">
          <button class="btn-icon-sm edit-btn"><i data-lucide="pencil"></i> Edit</button>
          <button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button>
        </div>
      </div>
    `;

    card.querySelector(".edit-btn").addEventListener("click", () => {
      editingModId = mod.id;
      document.getElementById("modTitle").value = mod.title || "";
      document.getElementById("modSubtitle").value = mod.subtitle || "";
      document.getElementById("modUrl").value = mod.url || "";
      document.getElementById("modThumbUrl").value = mod.thumb && mod.thumb.startsWith("http") ? mod.thumb : "";
      modThumbDataUrl = mod.thumb && mod.thumb.startsWith("data:") ? mod.thumb : "";
      document.getElementById("modFormHeading").textContent = "Edit Mod";
      document.getElementById("modSubmitText").textContent = "Update Mod Live";
      document.getElementById("cancelModEditBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    card.querySelector(".del-btn").addEventListener("click", async () => {
      if (!confirm(`Delete mod "${mod.title}"?`)) return;
      await deleteDoc(doc(db, "mods", mod.id));
      showToast(`Deleted "${mod.title}".`);
    });

    grid.appendChild(card);
  });
  lucide.createIcons();
}

// ==========================================
// UPLOADS (PNG / WALLPAPER / MEDIA) CRUD
// ==========================================
document.getElementById("uploadThumbFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => (uploadThumbDataUrl = ev.target.result);
  reader.readAsDataURL(file);
});

function resetUploadForm() {
  editingUploadId = null;
  uploadThumbDataUrl = "";
  document.getElementById("uploadAdminForm").reset();
  document.getElementById("uploadFormHeading").textContent = "Add PNG / Wallpaper / Media";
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
    author: currentAdmin.email.split("@")[0]
  };

  try {
    if (editingUploadId) {
      await updateDoc(doc(db, "uploads", editingUploadId), payload);
      showToast(`Updated "${payload.title}" live!`);
    } else {
      await addDoc(collection(db, "uploads"), { ...payload, createdAt: new Date().toISOString() });
      showToast(`Published "${payload.title}" live!`);
    }
    resetUploadForm();
  } catch {
    showToast("Error saving upload (keep image under 700KB).");
  }
});

document.getElementById("filterUploadType").addEventListener("change", renderUploadsGrid);
document.getElementById("searchUploads").addEventListener("input", renderUploadsGrid);

function renderUploadsGrid() {
  const grid = document.getElementById("uploadsAdminGrid");
  const filter = document.getElementById("filterUploadType").value;
  const term = document.getElementById("searchUploads").value.trim().toLowerCase();

  const filtered = allUploads.filter((u) => {
    const matchesType = filter === "ALL" || u.type === filter;
    const matchesSearch = (u.title || "").toLowerCase().includes(term);
    return matchesType && matchesSearch;
  });

  grid.innerHTML = "";
  if (filtered.length === 0) {
    grid.innerHTML = `<p class="muted-text">No uploads found.</p>`;
    return;
  }

  filtered.forEach((item) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `
      <div class="item-thumb">
        ${item.thumb ? `<img src="${item.thumb}" alt="${item.title}" />` : `<i data-lucide="image"></i>`}
      </div>
      <div class="item-body">
        <div class="item-title">${item.title}</div>
        <div class="item-sub"><span class="badge">${item.type}</span> · by ${item.author || "User"}</div>
        <div class="item-actions">
          <button class="btn-icon-sm edit-btn"><i data-lucide="pencil"></i> Edit</button>
          <button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button>
        </div>
      </div>
    `;

    card.querySelector(".edit-btn").addEventListener("click", () => {
      editingUploadId = item.id;
      document.getElementById("uploadType").value = item.type || "PNG";
      document.getElementById("uploadTitle").value = item.title || "";
      document.getElementById("uploadThumbUrl").value = item.thumb && item.thumb.startsWith("http") ? item.thumb : "";
      uploadThumbDataUrl = item.thumb && item.thumb.startsWith("data:") ? item.thumb : "";
      document.getElementById("uploadFormHeading").textContent = "Edit Upload";
      document.getElementById("uploadSubmitText").textContent = "Update Live";
      document.getElementById("cancelUploadEditBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    card.querySelector(".del-btn").addEventListener("click", async () => {
      if (!confirm(`Delete "${item.title}"?`)) return;
      await deleteDoc(doc(db, "uploads", item.id));
      showToast(`Deleted "${item.title}".`);
    });

    grid.appendChild(card);
  });
  lucide.createIcons();
}

// ==========================================
// USERS TABLE
// ==========================================
document.getElementById("searchUsers").addEventListener("input", renderUsersTable);

function renderUsersTable() {
  const tbody = document.getElementById("usersTableBody");
  const term = document.getElementById("searchUsers").value.trim().toLowerCase();

  const filtered = allUsers.filter(
    (u) =>
      (u.displayName || "").toLowerCase().includes(term) ||
      (u.username || "").toLowerCase().includes(term) ||
      (u.email || "").toLowerCase().includes(term)
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-cell">No users found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((u) => {
      const joined = u.createdAt
        ? new Date(u.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
        : "—";
      const colCount = Array.isArray(u.collections) ? u.collections.length : 0;
      return `
        <tr>
          <td><strong>${u.displayName || u.username || "User"}</strong></td>
          <td>@${u.username || "—"}</td>
          <td>${u.email || "—"}</td>
          <td>${colCount}</td>
          <td>${joined}</td>
        </tr>
      `;
    })
    .join("");
}
