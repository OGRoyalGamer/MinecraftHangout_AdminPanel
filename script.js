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

let currentAdmin = null, adminProfile = null;
let allMods = [], allUploads = [], allPolls = [], allUsers = [], allLogs = [], siteConfig = {};
let editingModId = null, modThumbDataUrl = "", uploadThumbDataUrl = "", pollOpt1ImgUrl = "", pollOpt2ImgUrl = "";

const toastEl = document.getElementById("toast");
let toastTimer;
function showToast(msg) { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3000); }
async function logAdminAction(action, details) { if (currentAdmin) try { await addDoc(collection(db, "admin_logs"), { action, details, admin: adminProfile?.displayName || currentAdmin.email, createdAt: new Date().toISOString() }); } catch {} }

setInterval(() => { const el = document.getElementById("liveClock"); if (el) el.textContent = new Date().toLocaleTimeString("en-IN"); }, 1000);

// Theme & Navigation
document.getElementById("themeToggleBtn").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("mh_theme", next);
});
function switchTab(t) {
  document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  document.querySelectorAll(".tab-section").forEach((s) => s.classList.toggle("active", s.id === `tab-${t}`));
  document.getElementById("topbarTitle").textContent = t.toUpperCase();
  document.body.classList.remove("sidebar-open");
}
document.querySelectorAll(".nav-item[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
document.querySelectorAll("[data-quick]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.quick)));
document.getElementById("sidebarProfileClick").addEventListener("click", () => switchTab("settings"));
document.getElementById("menuToggleBtn").addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
document.getElementById("sidebarBackdrop").addEventListener("click", () => document.body.classList.remove("sidebar-open"));

// Auth
document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const errEl = document.getElementById("loginError");
  if (!ADMIN_EMAILS.includes(email)) { errEl.textContent = "Not an authorized admin email."; return errEl.classList.remove("hidden"); }
  try { await signInWithEmailAndPassword(auth, email, document.getElementById("loginPassword").value); }
  catch (err) { errEl.textContent = err.message; errEl.classList.remove("hidden"); }
});
document.getElementById("adminLogoutBtn").addEventListener("click", () => signOut(auth));

let started = false;
onAuthStateChanged(auth, async (user) => {
  if (user && ADMIN_EMAILS.includes((user.email || "").toLowerCase())) {
    currentAdmin = user;
    document.getElementById("loginGate").classList.add("hidden");
    document.getElementById("adminApp").classList.remove("hidden");
    const snap = await getDoc(doc(db, "users", user.uid));
    adminProfile = snap.exists() ? snap.data() : { displayName: "Admin", username: "admin", email: user.email };
    document.getElementById("sidebarAdminName").textContent = adminProfile.displayName || "Admin";
    document.getElementById("sidebarAdminEmail").textContent = `@${adminProfile.username || "admin"}`;
    document.getElementById("profileDisplayName").value = adminProfile.displayName || "";
    document.getElementById("profileUsername").value = adminProfile.username || "";
    document.getElementById("profileBio").value = adminProfile.bio || "";
    if (!started) { startListeners(); started = true; }
    lucide.createIcons();
  } else {
    currentAdmin = null;
    document.getElementById("adminApp").classList.add("hidden");
    document.getElementById("loginGate").classList.remove("hidden");
  }
});

function startListeners() {
  onSnapshot(query(collection(db, "mods"), orderBy("createdAt", "desc")), (s) => { allMods = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderModsGrid(); });
  onSnapshot(query(collection(db, "uploads"), orderBy("createdAt", "desc")), (s) => { allUploads = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderUploadsGrid(); });
  onSnapshot(query(collection(db, "polls"), orderBy("createdAt", "desc")), (s) => { allPolls = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderPollsGrid(); });
  onSnapshot(collection(db, "users"), (s) => { allUsers = s.docs.map((d) => ({ id: d.id, ...d.data() })); updateStats(); renderUsersTable(); });
  onSnapshot(doc(db, "site_config", "main"), (s) => {
    if (!s.exists()) return;
    siteConfig = s.data();
    document.getElementById("bannerEnabledToggle").checked = Boolean(siteConfig.bannerEnabled);
    document.getElementById("bannerText").value = siteConfig.bannerText || "";
    document.getElementById("bannerLink").value = siteConfig.bannerLink || "";
    document.getElementById("maintenanceToggle").checked = Boolean(siteConfig.maintenanceMode);
    document.getElementById("maintenanceMsg").value = siteConfig.maintenanceMsg || "";
  });
  onSnapshot(query(collection(db, "admin_logs"), orderBy("createdAt", "desc"), limit(25)), (s) => { allLogs = s.docs.map((d) => ({ id: d.id, ...d.data() })); renderLogs(); });
}

function updateStats() {
  const totalViews = allMods.reduce((a, m) => a + (m.views || 0), 0);
  const totalLikes = allMods.reduce((a, m) => a + (m.likes?.length || 0), 0);
  document.getElementById("statMods").textContent = allMods.length;
  document.getElementById("statViewsLikes").textContent = `${totalViews} views · ${totalLikes} likes`;
  document.getElementById("statUploads").textContent = allUploads.length;
  document.getElementById("statPolls").textContent = allPolls.length;
  document.getElementById("statUsers").textContent = allUsers.length;
  document.getElementById("statBannedUsers").textContent = `${allUsers.filter((u) => u.banned).length} banned`;
  document.getElementById("badgeMods").textContent = allMods.length;
  document.getElementById("badgeUploads").textContent = allUploads.length;
  document.getElementById("badgePolls").textContent = allPolls.length;
  document.getElementById("badgeUsers").textContent = allUsers.length;
}

// Mods Manager (Bedrock / Java + Modrinth + CurseForge)
const modEditionSel = document.getElementById("modEdition");
modEditionSel.addEventListener("change", () => document.getElementById("javaModFields").classList.toggle("hidden", modEditionSel.value !== "Java"));

document.getElementById("modThumbFile").addEventListener("change", (e) => {
  const f = e.target.files[0]; if (!f || f.size > 700 * 1024) return showToast("Keep image under 700KB.");
  const r = new FileReader(); r.onload = (ev) => { modThumbDataUrl = ev.target.result; }; r.readAsDataURL(f);
});

function resetModForm() {
  editingModId = null; modThumbDataUrl = "";
  document.getElementById("modForm").reset();
  document.getElementById("javaModFields").classList.add("hidden");
  document.getElementById("modFormHeading").textContent = "Add New Mod";
  document.getElementById("modSubmitText").textContent = "Publish Mod Live";
  document.getElementById("cancelModEditBtn").classList.add("hidden");
}
document.getElementById("cancelModEditBtn").addEventListener("click", resetModForm);

document.getElementById("modForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const edition = modEditionSel.value;
  const payload = {
    type: "Mod",
    edition,
    title: document.getElementById("modTitle").value.trim(),
    subtitle: document.getElementById("modSubtitle").value.trim(),
    version: document.getElementById("modVersion").value.trim(),
    modrinthUrl: document.getElementById("modrinthUrl").value.trim(),
    curseforgeUrl: document.getElementById("curseforgeUrl").value.trim(),
    loader: edition === "Java" ? document.getElementById("modLoader").value : "",
    category: edition === "Java" ? document.getElementById("modCategory").value : "",
    environment: edition === "Java" ? document.getElementById("modEnvironment").value : "",
    thumb: modThumbDataUrl || document.getElementById("modThumbUrl").value.trim(),
    authorId: currentAdmin.uid,
    author: adminProfile?.displayName || "Admin"
  };

  if (editingModId) {
    await updateDoc(doc(db, "mods", editingModId), payload);
    await logAdminAction("Mod Updated", payload.title);
    showToast("Mod updated live!");
  } else {
    await addDoc(collection(db, "mods"), { ...payload, featured: false, views: 0, likes: [], comments: [], createdAt: new Date().toISOString() });
    await logAdminAction("Mod Published", payload.title);
    showToast("Mod published live!");
  }
  resetModForm();
});

document.getElementById("searchMods").addEventListener("input", renderModsGrid);
document.getElementById("filterModEdition").addEventListener("change", renderModsGrid);

function renderModsGrid() {
  const grid = document.getElementById("modsAdminGrid"); grid.innerHTML = "";
  const term = document.getElementById("searchMods").value.trim().toLowerCase();
  const edFilter = document.getElementById("filterModEdition").value;
  const list = allMods.filter((m) => (edFilter === "ALL" || (m.edition || "Java") === edFilter) && (m.title || "").toLowerCase().includes(term));

  list.forEach((mod) => {
    const c = document.createElement("div"); c.className = "item-card";
    c.innerHTML = `
      <div class="item-thumb">${mod.thumb ? `<img src="${mod.thumb}"/>` : `<i data-lucide="blocks"></i>`}</div>
      <div class="item-body">
        <div class="item-title">${mod.title} <span class="badge">${mod.edition || "Java"}</span></div>
        <div class="item-sub">${mod.version || ""} ${mod.loader ? "· " + mod.loader : ""} · ${mod.views || 0} views</div>
        <div class="item-actions">
          <button class="btn-icon-sm star-btn ${mod.featured ? "starred" : ""}" title="Feature"><i data-lucide="star"></i></button>
          <button class="btn-icon-sm edit-btn" title="Edit"><i data-lucide="pencil"></i></button>
          <button class="btn-icon-sm copy-btn" title="Copy URL"><i data-lucide="link"></i></button>
          <button class="btn-icon-sm danger del-btn" title="Delete"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `;
    c.querySelector(".star-btn").addEventListener("click", () => updateDoc(doc(db, "mods", mod.id), { featured: !mod.featured }));
    c.querySelector(".copy-btn").addEventListener("click", () => { navigator.clipboard?.writeText(mod.modrinthUrl || mod.curseforgeUrl || ""); showToast("URL copied!"); });
    c.querySelector(".edit-btn").addEventListener("click", () => {
      editingModId = mod.id;
      modEditionSel.value = mod.edition || "Java";
      document.getElementById("javaModFields").classList.toggle("hidden", modEditionSel.value !== "Java");
      document.getElementById("modTitle").value = mod.title || "";
      document.getElementById("modSubtitle").value = mod.subtitle || "";
      document.getElementById("modVersion").value = mod.version || "";
      document.getElementById("modrinthUrl").value = mod.modrinthUrl || "";
      document.getElementById("curseforgeUrl").value = mod.curseforgeUrl || "";
      if (mod.loader) document.getElementById("modLoader").value = mod.loader;
      if (mod.category) document.getElementById("modCategory").value = mod.category;
      if (mod.environment) document.getElementById("modEnvironment").value = mod.environment;
      document.getElementById("modThumbUrl").value = mod.thumb?.startsWith("http") ? mod.thumb : "";
      modThumbDataUrl = mod.thumb?.startsWith("data:") ? mod.thumb : "";
      document.getElementById("modFormHeading").textContent = "Edit Mod";
      document.getElementById("modSubmitText").textContent = "Update Mod Live";
      document.getElementById("cancelModEditBtn").classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    c.querySelector(".del-btn").addEventListener("click", async () => { if (confirm(`Delete "${mod.title}"?`)) { await deleteDoc(doc(db, "mods", mod.id)); showToast("Deleted."); } });
    grid.appendChild(c);
  });
  lucide.createIcons();
}

// Uploads, Polls, Users, Site Control, Logs, Settings
document.getElementById("uploadThumbFile").addEventListener("change", (e) => {
  const f = e.target.files[0]; if (!f || f.size > 700 * 1024) return showToast("Keep under 700KB.");
  const r = new FileReader(); r.onload = (ev) => { uploadThumbDataUrl = ev.target.result; }; r.readAsDataURL(f);
});
document.getElementById("uploadAdminForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await addDoc(collection(db, "uploads"), { type: document.getElementById("uploadType").value, title: document.getElementById("uploadTitle").value.trim(), thumb: uploadThumbDataUrl || document.getElementById("uploadThumbUrl").value.trim(), authorId: currentAdmin.uid, author: adminProfile?.displayName || "Admin", likes: [], comments: [], createdAt: new Date().toISOString() });
  e.target.reset(); uploadThumbDataUrl = ""; showToast("Published!");
});
document.getElementById("filterUploadType").addEventListener("change", renderUploadsGrid);
function renderUploadsGrid() {
  const g = document.getElementById("uploadsAdminGrid"); g.innerHTML = "";
  const f = document.getElementById("filterUploadType").value;
  allUploads.filter((u) => f === "ALL" || u.type === f).forEach((item) => {
    const c = document.createElement("div"); c.className = "item-card";
    c.innerHTML = `<div class="item-thumb">${item.thumb ? `<img src="${item.thumb}"/>` : `<i data-lucide="image"></i>`}</div><div class="item-body"><div class="item-title">${item.title}</div><div class="item-sub">${item.type} · by ${item.author || "User"}</div><div class="item-actions"><button class="btn-icon-sm danger del-btn"><i data-lucide="trash-2"></i> Delete</button></div></div>`;
    c.querySelector(".del-btn").addEventListener("click", () => confirm(`Delete "${item.title}"?`) && deleteDoc(doc(db, "uploads", item.id)));
    g.appendChild(c);
  });
  lucide.createIcons();
}

document.getElementById("pollType").addEventListener("change", (e) => document.getElementById("pollImagesWrap").classList.toggle("hidden", e.target.value !== "image"));
document.getElementById("pollOpt1File").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { pollOpt1ImgUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("pollOpt2File").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { pollOpt2ImgUrl = ev.target.result; }; r.readAsDataURL(f); });
document.getElementById("pollForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pollType = document.getElementById("pollType").value;
  await addDoc(collection(db, "polls"), { pollType, question: document.getElementById("pollQuestion").value.trim(), option1Text: document.getElementById("pollOpt1Text").value.trim(), option2Text: document.getElementById("pollOpt2Text").value.trim(), option1Img: pollType === "image" ? pollOpt1ImgUrl : "", option2Img: pollType === "image" ? pollOpt2ImgUrl : "", option1Votes: [], option2Votes: [], createdAt: new Date().toISOString() });
  e.target.reset(); pollOpt1ImgUrl = ""; pollOpt2ImgUrl = ""; showToast("Poll published!");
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
    const tr = document.createElement("tr");
    const isAdm = ADMIN_EMAILS.includes((u.email || "").toLowerCase());
    tr.innerHTML = `<td><strong>${u.displayName || u.username}</strong></td><td>@${u.username || ""}</td><td>${u.email || ""}</td><td><span class="badge ${u.banned ? "danger" : "success"}">${u.banned ? "Banned" : "Active"}</span></td><td>${isAdm ? `<span class="badge">Admin</span>` : `<button class="btn-icon-sm ban-btn">${u.banned ? "Unban" : "Ban"}</button>`}</td>`;
    const b = tr.querySelector(".ban-btn"); if (b) b.addEventListener("click", () => updateDoc(doc(db, "users", u.id), { banned: !u.banned }));
    tb.appendChild(tr);
  });
}

document.getElementById("siteControlForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await setDoc(doc(db, "site_config", "main"), { bannerEnabled: document.getElementById("bannerEnabledToggle").checked, bannerText: document.getElementById("bannerText").value.trim(), bannerLink: document.getElementById("bannerLink").value.trim(), maintenanceMode: document.getElementById("maintenanceToggle").checked, maintenanceMsg: document.getElementById("maintenanceMsg").value.trim() }, { merge: true });
  showToast("Site controls updated!");
});

document.getElementById("quickBackupBtn").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ mods: allMods, uploads: allUploads, polls: allPolls, users: allUsers, siteConfig }, null, 2)], { type: "application/json" }));
  a.download = `mh-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
});

function renderLogs() {
  document.getElementById("logsTableBody").innerHTML = allLogs.map((l) => `<tr><td><span class="badge">${l.action}</span></td><td>${l.details || ""}</td><td>${l.admin || ""}</td><td>${new Date(l.createdAt).toLocaleTimeString("en-IN")}</td></tr>`).join("");
}
document.getElementById("clearLogsBtn").addEventListener("click", async () => { for (const l of allLogs) await deleteDoc(doc(db, "admin_logs", l.id)); showToast("Logs cleared."); });

document.getElementById("adminProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await setDoc(doc(db, "users", currentAdmin.uid), { displayName: document.getElementById("profileDisplayName").value.trim(), username: document.getElementById("profileUsername").value.trim(), bio: document.getElementById("profileBio").value.trim() }, { merge: true });
  showToast("Profile synced!");
});
