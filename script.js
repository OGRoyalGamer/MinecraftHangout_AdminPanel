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
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
lucide.createIcons();

let currentAdmin = null, adminProfile = null, pendingAvatarDataUrl = "";
let allMods = [], allUploads = [], allProducts = [], allPolls = [], allUsers = [], allLogs = [], siteConfig = {};
let editingModId = null, modThumbDataUrl = "", uploadThumbDataUrl = "", prodThumbDataUrl = "", pollOpt1ImgUrl = "", pollOpt2ImgUrl = "";

const toastEl = document.getElementById("toast"); let toastTimer;
function showToast(m) { toastEl.textContent = m; toastEl.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000); }
function openModal(id) { document.getElementById(id).classList.add("open"); }
function closeModal(id) { document.getElementById(id).classList.remove("open"); }
document.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.closeModal)));
async function logAdminAction(action, details) { if (currentAdmin) try { await addDoc(collection(db, "admin_logs"), { action, details, admin: adminProfile?.displayName || currentAdmin.email, createdAt: new Date().toISOString() }); } catch {} }

setInterval(() => { const el = document.getElementById("liveClock"); if (el) el.textContent = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }); }, 1000);

// DROPDOWNS (TOPBAR PROFILE + UPLOAD)
const dropdowns = document.querySelectorAll(".dropdown");
document.getElementById("adminProfileMenuBtn").addEventListener("click", (e) => { e.stopPropagation(); document.getElementById("adminUploadDropdown").classList.remove("open"); document.getElementById("adminProfileDropdown").classList.toggle("open"); });
document.getElementById("adminUploadMenuBtn").addEventListener("click", (e) => { e.stopPropagation(); document.getElementById("adminProfileDropdown").classList.remove("open"); document.getElementById("adminUploadDropdown").classList.toggle("open"); });
document.addEventListener("click", () => dropdowns.forEach((d) => d.classList.remove("open")));

document.getElementById("adminOpenProfileBtn").addEventListener("click", () => switchTab("settings"));
document.getElementById("adminOpenLogoutBtn").addEventListener("click", () => openModal("adminLogoutModal"));
document.getElementById("confirmAdminLogoutBtn").addEventListener("click", async () => { closeModal("adminLogoutModal"); await signOut(auth); showToast("Logged out."); });

// OPEN UPLOAD MODALS FROM TOPBAR
document.querySelectorAll("[data-open-upload]").forEach((b) => b.addEventListener("click", () => {
  const t = b.dataset.openUpload;
  if (t === "mod") { editingModId = null; modThumbDataUrl = ""; document.getElementById("modForm").reset(); document.getElementById("modModalHeading").textContent = "Upload Mod"; openModal("modUploadModal"); }
  else if (t === "png" || t === "community") { uploadThumbDataUrl = ""; document.getElementById("uploadAdminForm").reset(); document.getElementById("uploadType").value = t === "png" ? "PNG" : "Community"; document.getElementById("mediaModalHeading").textContent = t === "png" ? "Upload PNG" : "Upload Community Post"; openModal("mediaUploadModal"); }
  else if (t === "product") { prodThumbDataUrl = ""; document.getElementById("productForm").reset(); openModal("productUploadModal"); }
  else if (t === "poll") { pollOpt1ImgUrl = ""; pollOpt2ImgUrl = ""; document.getElementById("pollForm").reset(); document.getElementById("pollImagesWrap").classList.add("hidden"); openModal("pollUploadModal"); }
}));

// NAVIGATION & SETTINGS TABS
const tabNames = { dashboard: "Dashboard", sociallinks: "Social Links", mods: "Mods Manager", uploads: "PNGs & Community", products: "Products", polls: "Polls Manager", users: "Users", sitecontrol: "Site Control", logs: "Activity Logs", settings: "Settings" };
function switchTab(t) {
  document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  document.querySelectorAll(".tab-section").forEach((s) => s.classList.toggle("active", s.id === `tab-${t}`));
  document.getElementById("topbarTitle").textContent = tabNames[t] || t;
  document.body.classList.remove("sidebar-open");
}
document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
document.getElementById("menuToggleBtn").addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
document.getElementById("sidebarBackdrop").addEventListener("click", () => document.body.classList.remove("sidebar-open"));

document.querySelectorAll(".settings-tab").forEach((t) => t.addEventListener("click", () => {
  document.querySelectorAll(".settings-tab").forEach((x) => x.classList.toggle("active", x === t));
  document.querySelectorAll(".settings-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${t.dataset.settingsTab}`));
}));
document.getElementById("setDarkBtn").addEventListener("click", () => { document.documentElement.setAttribute("data-theme", "dark"); localStorage.setItem("mh_theme", "dark"); });
document.getElementById("setLightBtn").addEventListener("click", () => { document.documentElement.setAttribute("data-theme", "light"); localStorage.setItem("mh_theme", "light"); });
document.documentElement.setAttribute("data-theme", localStorage.getItem("mh_theme") || "dark");

// AUTH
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
    adminProfile = snap.exists() ? snap.data() : { displayName: "Admin", username: "admin", email: user.email, bio: "", avatar: "" };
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
  const n = adminProfile.displayName || "Admin";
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

// REAL-TIME LISTENERS
function startListeners() {
  onSnapshot(query(collection(db, "mods"), orderBy("createdAt", "desc")), (s) => { allMods = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderModsGrid(); });
  onSnapshot(query(collection(db, "uploads"), orderBy("createdAt", "desc")), (s) => { allUploads = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderUploadsGrid(); });
  onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (s) => { allProducts = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderProductsGrid(); });
  onSnapshot(query(collection(db, "polls"), orderBy("createdAt", "desc")), (s) => { allPolls = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderPollsGrid(); });
  onSnapshot(collection(db, "users"), (s) => { allUsers = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderUsersTable(); });
  onSnapshot(doc(db, "site_config", "social_links"), (s) => {
    if (!s.exists()) return; const d = s.data();
    document.getElementById("socYoutube").value = d.youtube || ""; document.getElementById("socInstagram").value = d.instagram || "";
    document.getElementById("socDiscord").value = d.discord || ""; document.getElementById("socX").value = d.x || "";
    document.getElementById("socFacebook").value = d.facebook || ""; document.getElementById("socOther").value = d.other || "";
  });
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
  document.getElementById("statProducts").textContent = allProducts.length;
  document.getElementById("statUsers").textContent = allUsers.length;
  document.getElementById("statBannedUsers").textContent = `${allUsers.filter((u) => u.banned).length} banned`;
  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgeUploads").textContent = allUploads.length;
  document.getElementById("badgeProducts").textContent = allProducts.length;
  document.getElementById("badgePolls").textContent = allPolls.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;
}

// SOCIAL LINKS SAVE
document.getElementById("socialLinksForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await setDoc(doc(db, "site_config", "social_links"), {
    youtube: document.getElementById("socYoutube").value.trim(), instagram: document.getElementById("socInstagram").value.trim(),
    discord: document.getElementById("socDiscord").value.trim(), x: document.getElementById("socX").value.trim(),
    facebook: document.getElementById("socFacebook").value.trim(), other: document.getElementById("socOther").value.trim()
  }, { merge: true });
  await logAdminAction("Social Links Updated", "Saved social URLs"); showToast("Social Links saved!");
});

// MODS MODAL SUBMIT & GRID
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
    c.innerHTML = `<div class="item-thumb">${m.thumb ? `<img src="${m.thumb}"/>` : `<i data-lucide="blocks"></i>`}</div><div class="item-body"><div class="item-title">${m.title} <span class="badge">${m.edition || "Java"}</span></div><div class="item-sub">${m.version || ""} · ${m.views || 0} views</div><div class="item-actions"><button class="btn-icon-sm star-btn ${m.featured ? "starred" : ""}"><i data-lucide="star"></i></button><button class="btn-icon-sm edit-btn"><i data-lucide="pencil"></i></button><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i></button></div></div>`;
    c.querySelector(".star-btn").addEventListener("click", () => updateDoc(doc(db, "mods", m.id), { featured: !m.featured }));
    c.querySelector(".edit-btn").addEventListener("click", () => { editingModId = m.id; modEd.value = m.edition || "Java"; document.getElementById("javaModFields").classList.toggle("hidden", modEd.value !== "Java"); document.getElementById("modTitle").value = m.title || ""; document.getElementById("modSubtitle").value = m.subtitle || ""; document.getElementById("modVersion").value = m.version || ""; document.getElementById("modrinthUrl").value = m.modrinthUrl || ""; document.getElementById("curseforgeUrl").value = m.curseforgeUrl || ""; document.getElementById("modModalHeading").textContent = "Edit Mod"; openModal("modUploadModal"); });
    c.querySelector(".del-btn").addEventListener("click", () => confirm(`Delete "${m.title}"?`) && deleteDoc(doc(db, "mods", m.id)));
    g.appendChild(c);
  }); lucide.createIcons();
}

// PNG / COMMUNITY, PRODUCTS, POLLS, USERS, SITE CONTROL, LOGS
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
    c.innerHTML = `<div class="item-thumb">${item.thumb ? `<img src="${item.thumb}"/>` : `<i data-lucide="image"></i>`}</div><div class="item-body"><div class="item-title">${item.title}</div><div class="item-sub">${item.type} · by ${item.author || "User"}</div><div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div></div>`;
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
    c.innerHTML = `<div class="item-thumb">${p.thumb ? `<img src="${p.thumb}"/>` : `<i data-lucide="shopping-bag"></i>`}</div><div class="item-body"><div class="item-title">${p.title}</div><div class="item-sub">${p.price || ""}</div><div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div></div>`;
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
    c.innerHTML = `<div class="item-body"><div class="item-title">${p.question}</div><div class="item-sub">${p.option1Text} (${p.option1Votes?.length || 0}) vs ${p.option2Text} (${p.option2Votes?.length || 0})</div><div class="item-actions"><button class="btn-icon-sm danger del-btn">Delete</button></div></div>`;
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
    tr.innerHTML = `<td><strong>${u.displayName || u.username}</strong></td><td>@${u.username || ""}</td><td>${u.email || ""}</td><td><span class="badge ${u.banned ? "danger" : "success"}">${u.banned ? "Banned" : "Active"}</span></td><td>${isAdm ? `<span class="badge">Owner</span>` : `<button class="btn-icon-sm ban-btn">${u.banned ? "Unban" : "Ban"}</button>`}</td>`;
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
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ mods: allMods, uploads: allUploads, products: allProducts, polls: allPolls, users: allUsers, siteConfig }, null, 2)], { type: "application/json" }));
  a.download = `mh-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
});
function renderLogs() { document.getElementById("logsTableBody").innerHTML = allLogs.map((l) => `<tr><td><span class="badge">${l.action}</span></td><td>${l.details || ""}</td><td>${l.admin || ""}</td><td>${new Date(l.createdAt).toLocaleTimeString("en-IN")}</td></tr>`).join(""); }
document.getElementById("clearLogsBtn").addEventListener("click", async () => { for (const l of allLogs) await deleteDoc(doc(db, "admin_logs", l.id)); showToast("Logs cleared."); });
