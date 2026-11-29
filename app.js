import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const $ = id => document.getElementById(id);
const configured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("PROJECT_REF") &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_ANON_KEY.startsWith("ISI_");

let supabase = null;
let isAdmin = false;
let items = [];
let activeCategory = "Semua";
let currentMusic = null;
let engagementRows = [];
let authRevision = 0;

const reactions = ["🔥", "❤️", "👏", "😍", "🚀"];
const visitorId = (() => {
  let id = localStorage.getItem("yk-visitor-id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("yk-visitor-id", id);
  }
  return id;
})();

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3200);
}

function showModal(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function hideModal(id) {
  const el = $(id);
  if (!el) return;
  el.classList.add("hidden");

  const modalIds = ["login-modal", "guide-modal", "admin-modal"];
  if (!modalIds.some(name => $(name) && !$(name).classList.contains("hidden"))) {
    document.body.classList.remove("modal-open");
  }
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function msg(id, message, error = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error", error);
}

function safeName(name) {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
}

function publicUrl(path) {
  if (!path || !supabase) return "";
  return supabase.storage.from("portfolio-media").getPublicUrl(path).data.publicUrl;
}

function setAdmin(value) {
  isAdmin = value;
  $("admin-dock")?.classList.toggle("hidden", !isAdmin);
  $("owner-login-open")?.classList.toggle("hidden", isAdmin);

  if (isAdmin) {
    renderAdminList();
    renderMusicAdmin();
  }
}

/* Supabase dan pemeriksaan role akun */
if (!configured) {
  $("projects-grid").innerHTML =
    '<div class="empty-state"><strong>Supabase belum dihubungkan.</strong><p>Periksa supabase-config.js, lalu muat ulang website.</p></div>';
  $("project-count").textContent = "Belum terhubung";
  $("owner-login-open").addEventListener("click", () => toast("Hubungkan Supabase terlebih dahulu."));
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  async function syncAuthState(session) {
    const revision = ++authRevision;
    const user = session?.user;

    if (!user) {
      setAdmin(false);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (revision !== authRevision) return;

    if (error) {
      console.error("Gagal memeriksa role:", error);
      setAdmin(false);
      return;
    }

    setAdmin(data?.role === "admin");
    if (data?.role !== "admin") {
      await supabase.auth.signOut();
      toast("Akun ini tidak memiliki akses admin.");
    }
  }

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) console.error(error);
    syncAuthState(data?.session);
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    queueMicrotask(() => syncAuthState(session));
  });

  loadItems();
  loadMusic();
}

/* Galeri dan filter kategori */
async function loadItems() {
  if (!supabase) return;

  const { data, error } = await supabase
    .from("portfolio_items")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    $("projects-grid").innerHTML =
      '<div class="empty-state"><strong>Belum dapat memuat galeri.</strong><p>Periksa SQL setup dan kebijakan RLS Supabase.</p></div>';
    return;
  }

  items = data || [];
  renderGallery();

  if (isAdmin) renderAdminList();
}

function renderGallery() {
  const categories = ["Semua", ...new Set(items.map(item => item.category).filter(Boolean))];

  $("category-filter").innerHTML = categories.map(category => `
    <button class="filter-chip ${activeCategory === category ? "active" : ""}"
      data-category="${esc(category)}">${esc(category)}</button>
  `).join("");

  const shown = activeCategory === "Semua"
    ? items
    : items.filter(item => item.category === activeCategory);

  $("project-count").textContent = `${shown.length} dokumentasi`;

  $("projects-grid").innerHTML = shown.length
    ? shown.map(item => `
      <article class="project-card">
        <button class="project-open" data-open="${esc(item.id)}" aria-label="Buka ${esc(item.title)}">
          ${item.image_url
            ? `<img class="project-image" src="${esc(item.image_url)}" alt="${esc(item.title)}" loading="lazy">`
            : '<div class="project-image project-placeholder">✦</div>'}
          <div class="project-card-body">
            <span class="eyebrow">${esc(item.category || "PORTFOLIO")}</span>
            <h3>${esc(item.title)}</h3>
            <p>${esc(item.location || "")}${item.date ? " · " + esc(item.date) : ""}</p>
            <p>${esc(item.description || "").slice(0, 150)}</p>
          </div>
        </button>
        <div class="engagement" data-engagement="${esc(item.id)}">
          <button data-like="${esc(item.id)}">♡ Like</button>
          <span class="reaction-set">
            ${reactions.map(reaction => `
              <button data-react="${esc(item.id)}" data-emoji="${reaction}" title="${reaction}">${reaction}</button>
            `).join("")}
          </span>
          <label>★
            <select data-rate="${esc(item.id)}" aria-label="Beri rating">
              <option value="">Nilai</option>
              ${[1, 2, 3, 4, 5].map(number => `<option value="${number}">${number} ★</option>`).join("")}
            </select>
          </label>
        </div>
      </article>
    `).join("")
    : '<div class="empty-state"><strong>Belum ada dokumentasi.</strong><p>Pemilik website dapat menambahkan foto dan cerita melalui menu Admin.</p></div>';

  $("project-timeline").innerHTML = shown.length
    ? shown.map(item => `
      <div class="timeline-item">
        <span>${esc(item.date || "")}</span>
        <strong>${esc(item.title)}</strong>
        <small>${esc(item.category || "")}</small>
      </div>
    `).join("")
    : '<p class="muted">Timeline akan muncul setelah ada dokumentasi.</p>';
}

$("category-filter").addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  renderGallery();
});

$("projects-grid").addEventListener("click", async event => {
  const like = event.target.closest("[data-like]");
  const react = event.target.closest("[data-react]");
  const open = event.target.closest("[data-open]");

  if (like) await engage(like.dataset.like, { liked: true });
  if (react) await engage(react.dataset.react, { reaction: react.dataset.emoji });

  if (open) {
    const item = items.find(entry => entry.id === open.dataset.open);
    if (item) openDetail(item);
  }
});

$("projects-grid").addEventListener("change", async event => {
  const select = event.target.closest("[data-rate]");
  if (select && select.value) {
    await engage(select.dataset.rate, { rating: Number(select.value) });
    select.value = "";
  }
});

/* Simpan like, emoji, dan rating pengunjung */
async function engage(itemId, patch) {
  if (!supabase) return;

  const { data: old, error: readError } = await supabase
    .from("item_engagement")
    .select("*")
    .eq("item_id", itemId)
    .eq("visitor_id", visitorId)
    .maybeSingle();

  if (readError) {
    console.error(readError);
    toast("Data interaksi belum dapat dibaca.");
    return;
  }

  const row = {
    item_id: itemId,
    visitor_id: visitorId,
    liked: patch.liked !== undefined ? !(old?.liked || false) : (old?.liked || false),
    reaction: patch.reaction !== undefined ? patch.reaction : (old?.reaction ?? null),
    rating: patch.rating !== undefined ? patch.rating : (old?.rating ?? null)
  };

  const { error } = await supabase
    .from("item_engagement")
    .upsert(row, { onConflict: "item_id,visitor_id" });

  if (error) {
    console.error(error);
    toast("Interaksi belum tersimpan. Periksa SQL dan RLS.");
  } else {
    toast("Terima kasih atas apresiasinya!");
  }
}

/* Detail proyek */
function openDetail(item) {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal-card detail-modal">
      <div class="panel-head">
        <span class="eyebrow">${esc(item.category || "PORTFOLIO")}</span>
        <button class="icon-close" aria-label="Tutup">×</button>
      </div>
      ${item.image_url ? `<img class="detail-image" src="${esc(item.image_url)}" alt="${esc(item.title)}">` : ""}
      <h2>${esc(item.title)}</h2>
      <p class="muted">${esc(item.location || "")} ${item.date ? "· " + esc(item.date) : ""}</p>
      <p>${esc(item.description || "")}</p>
      ${(item.files || []).map(file => `
        <p><a href="${esc(file.url)}" target="_blank" rel="noopener noreferrer">Buka / unduh ${esc(file.name)}</a></p>
      `).join("")}
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector(".icon-close").onclick = () => modal.remove();
  modal.addEventListener("click", event => {
    if (event.target === modal) modal.remove();
  });
}

/* Login dan logout admin */
$("owner-login-open").addEventListener("click", () => showModal("login-modal"));

$("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!supabase) return;

  msg("login-message", "Memeriksa akun...");
  const { error } = await supabase.auth.signInWithPassword({
    email: $("login-email").value.trim(),
    password: $("login-password").value
  });

  if (error) {
    msg("login-message", error.message, true);
  } else {
    hideModal("login-modal");
    toast("Login berhasil. Memeriksa akses admin...");
  }
});

$("admin-logout").addEventListener("click", async () => {
  if (!supabase) return;
  await supabase.auth.signOut();
  setAdmin(false);
  toast("Kamu sudah keluar dari Owner Mode.");
});

$("admin-open").addEventListener("click", () => {
  if (!isAdmin) return toast("Login admin diperlukan.");
  showModal("admin-modal");
  renderAdminList();
  renderMusicAdmin();
});

/* Upload file ke Storage */
async function upload(file, path) {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error(`${file.name} lebih dari 15 MB.`);
  }

  const { error } = await supabase.storage
    .from("portfolio-media")
    .upload(path, file, {
      upsert: false,
      contentType: file.type || "application/octet-stream"
    });

  if (error) throw error;

  return {
    name: file.name,
    path,
    url: publicUrl(path),
    type: file.type,
    size: file.size
  };
}

/* Tambah dan edit konten portfolio */
$("content-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin) return msg("content-message", "Login admin diperlukan.", true);

  const button = event.submitter;
  button.disabled = true;
  msg("content-message", "Menyimpan konten dan mengunggah file...");

  try {
    const id = $("edit-id").value || crypto.randomUUID();
    const old = items.find(item => item.id === id) || {};

    let imagePath = old.image_path || "";
    let imageUrl = old.image_url || "";

    const imageFile = $("content-image").files[0];
    if (imageFile) {
      const newPath = `${id}/cover-${Date.now()}-${safeName(imageFile.name)}`;
      const uploaded = await upload(imageFile, newPath);
      if (imagePath) await supabase.storage.from("portfolio-media").remove([imagePath]);
      imagePath = newPath;
      imageUrl = uploaded.url;
    }

    const files = [...(old.files || [])];
    for (const file of $("content-files").files) {
      const path = `${id}/attachments/${Date.now()}-${safeName(file.name)}`;
      files.push(await upload(file, path));
    }

    const record = {
      id,
      category: $("content-category").value,
      title: $("content-title").value.trim(),
      date: $("content-date").value || null,
      location: $("content-location").value.trim(),
      description: $("content-description").value.trim(),
      image_path: imagePath || null,
      image_url: imageUrl || null,
      files
    };

    const { error } = await supabase
      .from("portfolio_items")
      .upsert(record, { onConflict: "id" });

    if (error) throw error;

    $("content-form").reset();
    $("edit-id").value = "";
    msg("content-message", "Berhasil disimpan. Galeri publik diperbarui.");
    await loadItems();
    toast("Konten berhasil disimpan.");
  } catch (error) {
    console.error(error);
    msg("content-message", error.message || "Gagal menyimpan. Periksa Storage dan RLS.", true);
  } finally {
    button.disabled = false;
  }
});

$("content-reset").addEventListener("click", () => {
  $("content-form").reset();
  $("edit-id").value = "";
  msg("content-message", "Form siap untuk konten baru.");
});

function renderAdminList() {
  if (!$("admin-content-list")) return;

  $("admin-content-list").innerHTML = items.length
    ? items.map(item => `
      <div class="admin-list-row">
        <div>
          <strong>${esc(item.title)}</strong>
          <small>${esc(item.category || "")}</small>
        </div>
        <button data-edit="${esc(item.id)}" class="button-quiet">Edit</button>
        <button data-delete="${esc(item.id)}" class="button-danger">Hapus</button>
      </div>
    `).join("")
    : '<p class="muted">Belum ada konten tersimpan.</p>';
}

$("admin-content-list").addEventListener("click", async event => {
  if (!isAdmin) return;

  const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete]");

  if (edit) {
    const item = items.find(entry => entry.id === edit.dataset.edit);
    if (!item) return;

    $("edit-id").value = item.id;
    $("content-category").value = item.category || "Dokumentasi Lainnya";
    $("content-date").value = item.date || "";
    $("content-title").value = item.title || "";
    $("content-location").value = item.location || "";
    $("content-description").value = item.description || "";
    $("content-image").value = "";
    $("content-files").value = "";
    msg("content-message", "Mode edit aktif. Pilih foto baru jika ingin mengganti foto utama.");
    $("admin-modal").querySelector(".admin-card").scrollTo({ top: 0, behavior: "smooth" });
  }

  if (remove) {
    const item = items.find(entry => entry.id === remove.dataset.delete);
    if (!item || !confirm(`Hapus konten “${item.title}”?`)) return;

    const paths = [item.image_path, ...(item.files || []).map(file => file.path)].filter(Boolean);
    if (paths.length) {
      await supabase.storage.from("portfolio-media").remove(paths);
    }

    const { error } = await supabase.from("portfolio_items").delete().eq("id", item.id);
    if (error) {
      toast(error.message);
    } else {
      toast("Konten dihapus.");
      await loadItems();
    }
  }
});

/* Statistik dan riwayat aktivitas pengunjung */
function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function renderEngagementStats(rows) {
  const totalLikes = rows.filter(row => row.liked).length;
  const ratedRows = rows.filter(row => row.rating !== null && row.rating !== undefined);
  const ratingTotal = ratedRows.reduce((sum, row) => sum + Number(row.rating || 0), 0);
  const averageRating = ratedRows.length ? (ratingTotal / ratedRows.length).toFixed(1) : "0.0";
  const reactionTotal = rows.filter(row => row.reaction).length;

  const stats = [
    ["Total Like", totalLikes, "♡"],
    ["Reaksi Emoji", reactionTotal, "🔥"],
    ["Jumlah Rating", ratedRows.length, "★"],
    ["Rata-rata Bintang", `${averageRating} / 5`, "⭐"],
    ["Total Interaksi", rows.length, "✦"]
  ];

  $("engagement-stats").innerHTML = stats.map(([label, value, symbol]) => `
    <div class="engagement-stat-card">
      <span>${symbol}</span>
      <strong>${esc(value)}</strong>
      <small>${esc(label)}</small>
    </div>
  `).join("");
}

function renderProjectEngagement(rows) {
  const container = $("engagement-projects");
  if (!container) return;

  if (!items.length) {
    container.innerHTML = '<p class="muted">Belum ada proyek untuk ditampilkan.</p>';
    return;
  }

  container.innerHTML = `
    <h3 class="subheading">Aktivitas per Proyek</h3>
    <div class="engagement-project-grid">
      ${items.map(item => {
        const projectRows = rows.filter(row => row.item_id === item.id);
        const likes = projectRows.filter(row => row.liked).length;
        const emojiCount = projectRows.filter(row => row.reaction).length;
        const ratings = projectRows.filter(row => row.rating !== null && row.rating !== undefined);
        const average = ratings.length
          ? (ratings.reduce((sum, row) => sum + Number(row.rating), 0) / ratings.length).toFixed(1)
          : "-";

        return `
          <div class="engagement-project-card">
            <strong>${esc(item.title)}</strong>
            <span>♡ ${likes} like</span>
            <span>🔥 ${emojiCount} reaksi</span>
            <span>★ ${average} (${ratings.length} rating)</span>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderEngagementFilter() {
  const select = $("engagement-project-filter");
  if (!select) return;

  const oldValue = select.value || "all";
  select.innerHTML = '<option value="all">Semua proyek</option>' +
    items.map(item => `<option value="${esc(item.id)}">${esc(item.title)}</option>`).join("");

  if ([...select.options].some(option => option.value === oldValue)) {
    select.value = oldValue;
  }
}

function renderEngagementHistory() {
  const body = $("engagement-history");
  if (!body) return;

  const filterValue = $("engagement-project-filter")?.value || "all";
  const filtered = filterValue === "all"
    ? engagementRows
    : engagementRows.filter(row => row.item_id === filterValue);

  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="4">Belum ada data aktivitas.</td></tr>';
    return;
  }

  body.innerHTML = filtered.map(row => {
    const item = items.find(entry => entry.id === row.item_id);
    const actions = [];

    if (row.liked) actions.push("♡ Like");
    if (row.reaction) actions.push(`${row.reaction} Reaksi`);
    if (row.rating !== null && row.rating !== undefined) actions.push(`★ ${row.rating}/5`);

    return `
      <tr>
        <td>${esc(formatDate(row.created_at))}</td>
        <td>${esc(item?.title || "Proyek tidak ditemukan")}</td>
        <td>${esc(actions.join(" · ") || "Interaksi tersimpan")}</td>
        <td><code>${esc(String(row.visitor_id || "").slice(0, 8))}…</code></td>
      </tr>
    `;
  }).join("");
}

async function loadEngagement() {
  if (!supabase || !isAdmin) return;

  msg("engagement-message", "Mengambil data aktivitas dari Supabase...");
  $("engagement-refresh").disabled = true;

  try {
    const { data, error } = await supabase
      .from("item_engagement")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    engagementRows = data || [];
    renderEngagementStats(engagementRows);
    renderProjectEngagement(engagementRows);
    renderEngagementFilter();
    renderEngagementHistory();

    msg("engagement-message", `Data berhasil dimuat. ${engagementRows.length} catatan interaksi ditemukan.`);
  } catch (error) {
    console.error("Gagal memuat aktivitas:", error);
    msg("engagement-message", error.message || "Gagal mengambil data aktivitas. Periksa kebijakan RLS tabel item_engagement.", true);
    $("engagement-stats").innerHTML = "";
    $("engagement-projects").innerHTML = "";
    $("engagement-history").innerHTML = '<tr><td colspan="4">Data belum dapat dimuat.</td></tr>';
  } finally {
    $("engagement-refresh").disabled = false;
  }
}

$("engagement-refresh").addEventListener("click", loadEngagement);
$("engagement-project-filter").addEventListener("change", renderEngagementHistory);

/* Musik website */
async function loadMusic() {
  if (!supabase) return;

  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "music")
    .maybeSingle();

  if (error) {
    console.warn(error);
    return;
  }

  currentMusic = data?.value || null;
  renderMusic();
  if (isAdmin) renderMusicAdmin();
}

function renderMusic() {
  const audio = $("site-audio");

  if (currentMusic?.url) {
    if (audio.src !== currentMusic.url) {
      audio.src = currentMusic.url;
      audio.load();
    }
    $("music-toggle").textContent = audio.paused ? "▶ Musik" : "Ⅱ Musik";
  } else {
    $("music-toggle").textContent = "♫ Musik";
    audio.removeAttribute("src");
  }
}

function renderMusicAdmin() {
  if (!$("music-current")) return;

  $("music-current").innerHTML = currentMusic?.url
    ? `<p><strong>Saat ini:</strong> ${esc(currentMusic.title || "Musik latar")} ${esc(currentMusic.artist || "")}</p>
       <audio controls src="${esc(currentMusic.url)}"></audio>`
    : '<p class="muted">Belum ada musik yang diunggah.</p>';
}

$("music-toggle").addEventListener("click", async () => {
  const audio = $("site-audio");
  if (!currentMusic?.url) return toast("Pemilik belum mengunggah musik.");

  try {
    if (audio.paused) await audio.play();
    else audio.pause();
    renderMusic();
  } catch {
    toast("Tekan tombol Musik sekali lagi untuk memulai pemutaran.");
  }
});

$("music-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (!isAdmin) return;

  try {
    msg("music-message", "Mengunggah audio...");
    let path = currentMusic?.path || "";
    let url = currentMusic?.url || "";
    const file = $("music-file").files[0];

    if (file) {
      const newPath = `site/music-${Date.now()}-${safeName(file.name)}`;
      const uploaded = await upload(file, newPath);
      if (path) await supabase.storage.from("portfolio-media").remove([path]);
      path = newPath;
      url = uploaded.url;
    }

    if (!url) throw new Error("Pilih file audio terlebih dahulu.");

    const value = {
      title: $("music-title").value.trim(),
      artist: $("music-artist").value.trim(),
      path,
      url
    };

    const { error } = await supabase
      .from("site_settings")
      .upsert({ key: "music", value }, { onConflict: "key" });

    if (error) throw error;

    currentMusic = value;
    renderMusic();
    renderMusicAdmin();
    msg("music-message", "Musik berhasil diperbarui untuk semua pengunjung.");
    toast("Musik diperbarui.");
  } catch (error) {
    msg("music-message", error.message, true);
  }
});

$("music-remove").addEventListener("click", async () => {
  if (!isAdmin || !currentMusic || !confirm("Hapus musik website?")) return;

  if (currentMusic.path) {
    await supabase.storage.from("portfolio-media").remove([currentMusic.path]);
  }

  const { error } = await supabase.from("site_settings").delete().eq("key", "music");
  if (error) return toast(error.message);

  currentMusic = null;
  renderMusic();
  renderMusicAdmin();
  toast("Musik dihapus.");
});

/* Tema tampilan */
$("theme-toggle").addEventListener("click", () => {
  $("theme-menu").classList.toggle("hidden");
});

document.querySelectorAll("[data-theme]").forEach(button => {
  button.addEventListener("click", () => {
    document.body.dataset.theme = button.dataset.theme;
    localStorage.setItem("portfolio-theme", button.dataset.theme);
    $("theme-menu").classList.add("hidden");
    toast(`Suasana ${button.textContent.trim()} diaktifkan.`);
  });
});

const savedTheme = localStorage.getItem("portfolio-theme");
if (savedTheme) document.body.dataset.theme = savedTheme;

/* Efek Sakura */
(function createPetals() {
  const layer = $("sakura-layer");
  if (!layer) return;

  for (let index = 0; index < 20; index++) {
    const petal = document.createElement("span");
    petal.className = "sakura-petal";
    petal.textContent = "✿";
    petal.style.left = `${Math.random() * 100}%`;
    petal.style.animationDelay = `${Math.random() * 18}s`;
    petal.style.animationDuration = `${14 + Math.random() * 15}s`;
    petal.style.fontSize = `${10 + Math.random() * 13}px`;
    layer.appendChild(petal);
  }
})();

/* Panduan pengunjung */
const slides = [
  {
    title: "Selamat datang!",
    description: "Saya Kevin. Jelajahi profil, keahlian, proyek, dan perjalanan saya."
  },
  {
    title: "Proyek & galeri",
    description: "Pilih kategori, buka dokumentasi, dan baca cerita di balik foto serta file pendukung."
  },
  {
    title: "Berikan apresiasi",
    description: "Kamu bisa memberi like, reaksi emoji, dan rating untuk setiap dokumentasi."
  },
  {
    title: "Atur suasana",
    description: "Pilih Purple Cosmic, Crimson Galaxy, atau Sakura Night. Putar musik jika tersedia."
  }
];

let guideIndex = 0;

function openGuide() {
  guideIndex = 0;
  showModal("guide-modal");
  drawGuide();
}

function drawGuide() {
  const slide = slides[guideIndex];
  $("guide-title").textContent = slide.title;
  $("guide-description").textContent = slide.description;
  $("guide-step").textContent = `LANGKAH ${guideIndex + 1} DARI ${slides.length}`;
  $("guide-progress-bar").style.width = `${(guideIndex + 1) / slides.length * 100}%`;
  $("guide-next").textContent = guideIndex === slides.length - 1 ? "Selesai" : "Lanjut";
}

$("guide-open").addEventListener("click", openGuide);

$("guide-next").addEventListener("click", () => {
  if (guideIndex < slides.length - 1) {
    guideIndex++;
    drawGuide();
  } else {
    hideModal("guide-modal");
    localStorage.setItem("portfolio-guide-seen", "yes");
  }
});

$("guide-skip").addEventListener("click", () => {
  hideModal("guide-modal");
  localStorage.setItem("portfolio-guide-seen", "yes");
});

if (!localStorage.getItem("portfolio-guide-seen")) {
  setTimeout(openGuide, 700);
}

/* Modal umum dan tab dashboard admin */
document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => hideModal(button.dataset.close));
});

document.querySelectorAll(".modal-backdrop").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) hideModal(modal.id);
  });
});

document.querySelectorAll(".admin-tab").forEach(button => {
  button.addEventListener("click", () => {
    if (!isAdmin) return toast("Login admin diperlukan.");

    document.querySelectorAll(".admin-tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    $("admin-tab-content").classList.toggle("hidden", button.dataset.tab !== "content");
    $("admin-tab-music").classList.toggle("hidden", button.dataset.tab !== "music");
    $("admin-tab-engagement").classList.toggle("hidden", button.dataset.tab !== "engagement");

    if (button.dataset.tab === "music") renderMusicAdmin();
    if (button.dataset.tab === "engagement") loadEngagement();
  });
});

/* Contoh data awal */
$("seed-content").addEventListener("click", async () => {
  if (!isAdmin) return;

  const starters = [
    {
      category: "IoT & Electronics",
      title: "IoT Bluetooth Lamp",
      location: "Eksperimen IoT",
      description: "Eksperimen perangkat keras dan IoT dengan kontrol lampu melalui Bluetooth."
    },
    {
      category: "Game Development",
      title: "Sky-Fighting / Game Godot",
      location: "Game Development",
      description: "Eksperimen pembuatan game menggunakan engine Godot."
    },
    {
      category: "Kegiatan Mendaki",
      title: "Kegiatan Mendaki",
      location: "Dokumentasi kegiatan",
      description: "Aktivitas luar ruang untuk menjaga kesehatan mental dan stamina."
    }
  ];

  if (items.length && !confirm("Galeri sudah memiliki data. Tetap tambahkan contoh proyek?")) return;

  const { error } = await supabase.from("portfolio_items").insert(starters);
  if (error) {
    toast(error.message);
  } else {
    toast("Contoh proyek ditambahkan. Edit untuk mengisi foto.");
    await loadItems();
  }
});


/* =========================================
   21. LEFT SIDEBAR NAVIGATION
========================================= */

body {
  padding-left: 250px;
}

.site-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 250px;
  z-index: 20;

  display: flex;
  flex-direction: column;

  padding: 28px 18px;

  background: rgba(8, 4, 19, 0.97);
  border-right: 1px solid rgba(192, 132, 252, 0.28);

  backdrop-filter: blur(18px);
  box-shadow: 8px 0 30px rgba(0, 0, 0, 0.3);
}

.sidebar-brand {
  text-align: center;
  padding: 15px 5px 25px;
  border-bottom: 1px solid var(--line);
}

.sidebar-logo {
  width: 65px;
  height: 65px;
  margin: 0 auto 14px;

  display: grid;
  place-items: center;

  border-radius: 20px;
  background: linear-gradient(135deg, #7c3aed, #c084fc);
  color: white;

  font-size: 23px;
  font-weight: 800;

  box-shadow: 0 0 25px rgba(168, 85, 247, 0.35);
}

.sidebar-brand h2 {
  color: #e9d5ff;
  font-size: 17px;
  line-height: 1.4;
  margin: 0;
  overflow-wrap: anywhere;
}

.sidebar-brand p {
  color: #a99eb7;
  font-size: 10px;
  letter-spacing: 2px;
  margin-top: 8px;
}

.site-sidebar .nav-links {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 9px;

  margin-top: 28px;
  padding: 0;

  background: transparent;
  border: 0;
}

.site-sidebar .nav-links a {
  display: flex;
  align-items: center;
  gap: 13px;

  padding: 13px 15px;

  color: #cfc1df;
  font-size: 14px;
  text-decoration: none;

  border-radius: 12px;
  transition: 0.25s ease;
}

.site-sidebar .nav-links a span {
  width: 23px;
  color: var(--accent);
  font-size: 19px;
  text-align: center;
}

.site-sidebar .nav-links a:hover {
  color: white;
  background: rgba(168, 85, 247, 0.16);
  transform: translateX(5px);
}

.site-sidebar .nav-links a::after {
  display: none;
}

.sidebar-footer {
  margin-top: auto;
  padding-top: 20px;
  border-top: 1px solid var(--line);
  text-align: center;
}

.sidebar-footer span {
  display: block;
  color: var(--accent);
  font-size: 11px;
}

.sidebar-footer small {
  color: #8f829f;
  font-size: 10px;
}

#main-content {
  max-width: 1250px;
}

.site-header {
  width: 100%;
}

.owner-login-trigger,
.admin-dock {
  left: 265px;
}

/* Tablet dan HP */
@media (max-width: 700px) {
  body {
    padding-left: 68px;
  }

  .site-sidebar {
    width: 68px;
    padding: 15px 7px;
  }

  .sidebar-brand {
    padding: 8px 0 18px;
  }

  .sidebar-logo {
    width: 45px;
    height: 45px;
    font-size: 16px;
    border-radius: 13px;
  }

  .sidebar-brand h2,
  .sidebar-brand p,
  .sidebar-footer {
    display: none;
  }

  .site-sidebar .nav-links {
    margin-top: 20px;
    gap: 12px;
  }

  .site-sidebar .nav-links a {
    justify-content: center;
    padding: 12px 5px;
    font-size: 0;
  }

  .site-sidebar .nav-links a span {
    font-size: 21px;
  }

  .owner-login-trigger,
  .admin-dock {
    left: 78px;
  }

  #main-content {
    padding: 0 12px;
  }
}
