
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

function toast(m) {
  const e = $("toast");
  e.textContent = m;
  e.classList.add("show");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(
    () => e.classList.remove("show"),
    3200
  );
}

function showModal(id) {
  $(id).classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function hideModal(id) {
  $(id).classList.add("hidden");

  if (
    !["login-modal", "guide-modal", "admin-modal"]
      .some(x => !$(x).classList.contains("hidden"))
  ) {
    document.body.classList.remove("modal-open");
  }
}

function esc(v = "") {
  return String(v).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function msg(id, m, error = false) {
  $(id).textContent = m;
  $(id).classList.toggle("error", error);
}

function safeName(n) {
  return n.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
}

function publicUrl(path) {
  if (!path) return "";

  return supabase.storage
    .from("portfolio-media")
    .getPublicUrl(path).data.publicUrl;
}

// ======================================================
// AUTENTIKASI DAN PEMERIKSAAN ROLE ADMIN
// ======================================================

function resetAdminAccess() {
  isAdmin = false;

  $("admin-dock").classList.add("hidden");
  $("owner-login-open").classList.remove("hidden");
}

async function syncAuthState(session) {
  const revision = ++authRevision;
  const user = session?.user || null;

  // Default selalu tidak memiliki hak Admin.
  resetAdminAccess();

  // Pengguna belum login.
  if (!user) {
    console.log("Status autentikasi: Tamu");
    return;
  }

  try {
    // Ambil role berdasarkan ID pengguna yang sedang login.
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    // Abaikan hasil pemeriksaan yang sudah kedaluwarsa.
    if (revision !== authRevision) return;

    if (error) {
      console.error("Gagal memeriksa role pengguna:", error);
      resetAdminAccess();
      return;
    }

    // Hanya role admin yang mendapatkan akses Admin.
    isAdmin = data?.role === "admin";

    $("admin-dock").classList.toggle("hidden", !isAdmin);
    $("owner-login-open").classList.toggle("hidden", isAdmin);

    console.log("Pemeriksaan akun:", {
      email: user.email,
      role: data?.role || "tidak ditemukan",
      isAdmin
    });

    if (isAdmin) {
      renderAdminList();
      renderMusicAdmin();
    }

  } catch (err) {
    if (revision !== authRevision) return;

    console.error("Kesalahan pemeriksaan autentikasi:", err);
    resetAdminAccess();
  }
}

// ======================================================
// KONEKSI SUPABASE
// ======================================================

if (!configured) {
  $("projects-grid").innerHTML = `
    <div class="empty-state">
      <strong>Supabase belum dihubungkan.</strong>
      <p>Periksa supabase-config.js dan muat ulang website.</p>
    </div>
  `;

  $("project-count").textContent = "Belum terhubung";

  $("owner-login-open").addEventListener("click", () => {
    toast("Hubungkan Supabase terlebih dahulu.");
  });

} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // Dengarkan perubahan autentikasi.
  // Pemeriksaan role dijalankan setelah callback selesai.
  supabase.auth.onAuthStateChange((_event, session) => {
    queueMicrotask(() => {
      void syncAuthState(session);
    });
  });

  loadItems();
  loadMusic();
}

// ======================================================
// GALERI PORTOFOLIO
// ======================================================

async function loadItems() {
  if (!supabase) return;

  const { data, error } = await supabase
    .from("portfolio_items")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);

    $("projects-grid").innerHTML = `
      <div class="empty-state">
        <strong>Belum dapat memuat galeri.</strong>
        <p>Periksa SQL setup dan kebijakan RLS Supabase.</p>
      </div>
    `;

    return;
  }

  items = data || [];

  renderGallery();

  if (isAdmin) {
    renderAdminList();
  }
}

function renderGallery() {
  const cats = [
    "Semua",
    ...new Set(items.map(x => x.category).filter(Boolean))
  ];

  $("category-filter").innerHTML = cats.map(c => `
    <button
      class="filter-chip ${activeCategory === c ? "active" : ""}"
      data-category="${esc(c)}"
    >${esc(c)}</button>
  `).join("");

  const shown = activeCategory === "Semua"
    ? items
    : items.filter(x => x.category === activeCategory);

  $("project-count").textContent =
    `${shown.length} dokumentasi`;

  $("projects-grid").innerHTML = shown.length
    ? shown.map(i => `
      <article class="project-card">
        <button
          class="project-open"
          data-open="${i.id}"
          aria-label="Buka ${esc(i.title)}"
        >
          ${
            i.image_url
              ? `<img class="project-image" src="${esc(i.image_url)}" alt="${esc(i.title)}" loading="lazy">`
              : '<div class="project-image project-placeholder">✦</div>'
          }

          <div class="project-card-body">
            <span class="eyebrow">
              ${esc(i.category || "PORTFOLIO")}
            </span>

            <h3>${esc(i.title)}</h3>

            <p>
              ${esc(i.location || "")}
              ${i.date ? " · " + esc(i.date) : ""}
            </p>

            <p>${esc(i.description || "").slice(0, 150)}</p>
          </div>
        </button>

        <div class="engagement" data-engagement="${i.id}">
          <button data-like="${i.id}">♡ Like</button>

          <span class="reaction-set">
            ${reactions.map(r => `
              <button
                data-react="${i.id}"
                data-emoji="${r}"
                title="${r}"
              >${r}</button>
            `).join("")}
          </span>

          <label>
            ★
            <select data-rate="${i.id}" aria-label="Beri rating">
              <option value="">Nilai</option>
              ${[1, 2, 3, 4, 5].map(n => `
                <option value="${n}">${n} ★</option>
              `).join("")}
            </select>
          </label>
        </div>
      </article>
    `).join("")
    : `
      <div class="empty-state">
        <strong>Belum ada dokumentasi.</strong>
        <p>Pemilik website dapat menambahkan foto dan cerita melalui menu Admin.</p>
      </div>
    `;

  $("project-timeline").innerHTML = shown.length
    ? shown.map(i => `
      <div class="timeline-item">
        <span>${esc(i.date || "")}</span>
        <strong>${esc(i.title)}</strong>
        <small>${esc(i.category || "")}</small>
      </div>
    `).join("")
    : '<p class="muted">Timeline akan muncul setelah ada dokumentasi.</p>';
}

$("category-filter").addEventListener("click", e => {
  const b = e.target.closest("[data-category]");

  if (b) {
    activeCategory = b.dataset.category;
    renderGallery();
  }
});

$("projects-grid").addEventListener("click", async e => {
  const like = e.target.closest("[data-like]");
  const react = e.target.closest("[data-react]");
  const open = e.target.closest("[data-open]");

  if (like) {
    await engage(like.dataset.like, { liked: true });
  }

  if (react) {
    await engage(react.dataset.react, {
      reaction: react.dataset.emoji
    });
  }

  if (open) {
    const i = items.find(x => x.id === open.dataset.open);

    if (i) openDetail(i);
  }
});

$("projects-grid").addEventListener("change", async e => {
  const s = e.target.closest("[data-rate]");

  if (s && s.value) {
    await engage(s.dataset.rate, {
      rating: Number(s.value)
    });
  }
});

// ======================================================
// INTERAKSI PENGUNJUNG
// ======================================================

async function engage(itemId, patch) {
  if (!supabase) return;

  const { data: old } = await supabase
    .from("item_engagement")
    .select("*")
    .eq("item_id", itemId)
    .eq("visitor_id", visitorId)
    .maybeSingle();

  const row = {
    item_id: itemId,
    visitor_id: visitorId,
    liked: patch.liked ?? old?.liked ?? false,
    reaction: patch.reaction ?? old?.reaction ?? null,
    rating: patch.rating ?? old?.rating ?? null
  };

  if (patch.liked !== undefined) {
    row.liked = old?.liked ? !old.liked : true;
  }

  const { error } = await supabase
    .from("item_engagement")
    .upsert(row, {
      onConflict: "item_id,visitor_id"
    });

  if (error) {
    console.error(error);
    toast("Interaksi belum tersimpan. Periksa SQL dan RLS.");
  } else {
    toast("Terima kasih atas apresiasinya!");
  }
}

// ======================================================
// DETAIL PROYEK
// ======================================================

function openDetail(i) {
  const modal = document.createElement("div");

  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal-card detail-modal">
      <div class="panel-head">
        <span class="eyebrow">
          ${esc(i.category || "PORTFOLIO")}
        </span>
        <button class="icon-close" aria-label="Tutup">×</button>
      </div>

      ${
        i.image_url
          ? `<img class="detail-image" src="${esc(i.image_url)}" alt="${esc(i.title)}">`
          : ""
      }

      <h2>${esc(i.title)}</h2>

      <p class="muted">
        ${esc(i.location || "")}
        ${i.date ? "· " + esc(i.date) : ""}
      </p>

      <p>${esc(i.description || "")}</p>

      ${(i.files || []).map(f => `
        <p>
          <a href="${esc(f.url)}" target="_blank" rel="noopener">
            Buka / unduh ${esc(f.name)}
          </a>
        </p>
      `).join("")}
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector(".icon-close").onclick = () => modal.remove();

  modal.addEventListener("click", e => {
    if (e.target === modal) modal.remove();
  });
}

// ======================================================
// LOGIN DAN LOGOUT
// ======================================================

$("owner-login-open").addEventListener("click", () => {
  showModal("login-modal");
});

$("login-form").addEventListener("submit", async e => {
  e.preventDefault();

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
    toast("Login berhasil. Memeriksa hak akses akun...");
  }
});

$("admin-logout").addEventListener("click", async () => {
  if (!isAdmin || !supabase) return;

  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error(error);
    toast("Gagal logout: " + error.message);
    return;
  }

  toast("Kamu sudah keluar dari Owner Mode.");
});

// STORAGE DAN UPLOAD FILE
// Kompres foto otomatis sebelum diunggah.
async function compressImage(file) {
  // GIF dan SVG tidak dikompres agar animasi/formatnya tidak rusak.
  if (
    !file.type.startsWith("image/") ||
    ["image/gif", "image/svg+xml"].includes(file.type)
  ) {
    return file;
  }

  const bitmap = await createImageBitmap(file);

  // Batasi dimensi foto maksimal 1600 piksel.
  const maxSize = 1600;
  const scale = Math.min(
    1,
    maxSize / Math.max(bitmap.width, bitmap.height)
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");

  ctx.drawImage(
    bitmap,
    0,
    0,
    canvas.width,
    canvas.height
  );

  bitmap.close();

  // Ubah ke WebP agar ukuran file lebih kecil.
  const blob = await new Promise(resolve => {
    canvas.toBlob(resolve, "image/webp", 0.82);
  });

  if (!blob) {
    throw Error("Foto gagal diproses. Coba gunakan foto lain.");
  }

  // Jika hasil kompresi justru lebih besar, gunakan file asli.
  if (blob.size >= file.size) {
    return file;
  }

  const originalName = file.name.replace(/\.[^.]+$/, "");

  return new File(
    [blob],
    `${originalName}.webp`,
    {
      type: "image/webp",
      lastModified: Date.now()
    }
  );
}

async function upload(file, path) {
  if (!isAdmin) {
    throw Error("Akses upload khusus Admin.");
  }

  if (file.size > 15 * 1024 * 1024) {
    throw Error(`${file.name} lebih dari 15 MB.`);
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


// ======================================================
// CRUD PORTOFOLIO
// ======================================================

$("content-form").addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin) {
    return msg("content-message", "Login admin diperlukan.", true);
  }

  const btn = e.submitter;
  btn.disabled = true;

  msg("content-message", "Menyimpan konten dan mengunggah file...");

  try {
    const id = $("edit-id").value || crypto.randomUUID();
    const old = items.find(x => x.id === id) || {};

    let imagePath = old.image_path || "";
    let imageUrl = old.image_url || "";

  const selectedImage = $("content-image").files[0];

const imageFile = selectedImage
  ? await compressImage(selectedImage)
  : null;
  
    if (imageFile) {
      const newImagePath =
        `${id}/cover-${Date.now()}-${safeName(imageFile.name)}`;

      const up = await upload(imageFile, newImagePath);

      if (imagePath) {
        const { error: removeError } = await supabase.storage
          .from("portfolio-media")
          .remove([imagePath]);

        if (removeError) throw removeError;
      }

      imagePath = newImagePath;
      imageUrl = up.url;
    }

    const files = [...(old.files || [])];

    for (const f of $("content-files").files) {
      const path =
        `${id}/attachments/${Date.now()}-${safeName(f.name)}`;

      files.push(await upload(f, path));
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

    const result = await supabase
      .from("portfolio_items")
      .upsert(record, { onConflict: "id" });

    if (result.error) throw result.error;

    $("content-form").reset();
    $("edit-id").value = "";

    msg(
      "content-message",
      "Berhasil disimpan. Galeri publik diperbarui."
    );

    await loadItems();

    toast("Konten berhasil disimpan.");

  } catch (err) {
    console.error(err);

    msg(
      "content-message",
      err.message || "Gagal menyimpan. Periksa Storage dan RLS.",
      true
    );

  } finally {
    btn.disabled = false;
  }
});

$("content-reset").addEventListener("click", () => {
  $("content-form").reset();
  $("edit-id").value = "";

  msg("content-message", "Form siap untuk konten baru.");
});

function renderAdminList() {
  if (!isAdmin) return;

  $("admin-content-list").innerHTML = items.length
    ? items.map(i => `
      <div class="admin-list-row">
        <div>
          <strong>${esc(i.title)}</strong>
          <small>${esc(i.category || "")}</small>
        </div>

        <button data-edit="${i.id}" class="button-quiet">
          Edit
        </button>

        <button data-delete="${i.id}" class="button-danger">
          Hapus
        </button>
      </div>
    `).join("")
    : '<p class="muted">Belum ada konten tersimpan.</p>';
}

$("admin-content-list").addEventListener("click", async e => {
  if (!isAdmin) {
    toast("Akses khusus Admin.");
    return;
  }

  const edit = e.target.closest("[data-edit]");
  const del = e.target.closest("[data-delete]");

  if (edit) {
    const i = items.find(x => x.id === edit.dataset.edit);

    if (!i) return;

    $("edit-id").value = i.id;
    $("content-category").value =
      i.category || "Dokumentasi Lainnya";
    $("content-date").value = i.date || "";
    $("content-title").value = i.title || "";
    $("content-location").value = i.location || "";
    $("content-description").value = i.description || "";
    $("content-image").value = "";
    $("content-files").value = "";

    msg(
      "content-message",
      "Mode edit aktif. Pilih foto baru jika ingin mengganti foto utama."
    );

    $("admin-modal")
      .querySelector(".admin-card")
      .scrollTo({ top: 0, behavior: "smooth" });
  }

  if (del) {
    const i = items.find(x => x.id === del.dataset.delete);

    if (!i || !confirm(`Hapus konten “${i.title}”?`)) return;

    const paths = [
      i.image_path,
      ...(i.files || []).map(f => f.path)
    ].filter(Boolean);

    if (paths.length) {
      const { error: storageError } = await supabase.storage
        .from("portfolio-media")
        .remove(paths);

      if (storageError) {
        toast("Gagal menghapus file: " + storageError.message);
        return;
      }
    }

    const { error } = await supabase
      .from("portfolio_items")
      .delete()
      .eq("id", i.id);

    if (error) {
      toast(error.message);
    } else {
      toast("Konten dihapus.");
      await loadItems();
    }
  }
});

// ======================================================
// MUSIK WEBSITE
// ======================================================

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
  const a = $("site-audio");

  if (currentMusic?.url) {
    if (a.src !== currentMusic.url) {
      a.src = currentMusic.url;
      a.load();
    }

    $("music-toggle").textContent =
      a.paused ? "▶ Musik" : "Ⅱ Musik";

  } else {
    $("music-toggle").textContent = "♫ Musik";
    a.removeAttribute("src");
  }
}

function renderMusicAdmin() {
  if (!isAdmin) return;

  $("music-current").innerHTML = currentMusic?.url
    ? `
      <p>
        <strong>Saat ini:</strong>
        ${esc(currentMusic.title || "Musik latar")}
        ${esc(currentMusic.artist || "")}
      </p>

      <audio controls src="${esc(currentMusic.url)}"></audio>
    `
    : '<p class="muted">Belum ada musik yang diunggah.</p>';
}

$("music-toggle").addEventListener("click", async () => {
  const a = $("site-audio");

  if (!currentMusic?.url) {
    return toast("Pemilik belum mengunggah musik.");
  }

  try {
    if (a.paused) {
      await a.play();
    } else {
      a.pause();
    }

    renderMusic();

  } catch {
    toast("Tekan tombol Musik sekali lagi untuk memulai pemutaran.");
  }
});

$("music-form").addEventListener("submit", async e => {
  e.preventDefault();

  if (!isAdmin) {
    toast("Akses khusus Admin.");
    return;
  }

  try {
    msg("music-message", "Mengunggah audio...");

    let path = currentMusic?.path || "";
    let url = currentMusic?.url || "";

    const f = $("music-file").files[0];

    if (f) {
      const newPath = `site/music-${Date.now()}-${safeName(f.name)}`;
      const uploaded = await upload(f, newPath);

      if (path) {
        const { error: removeError } = await supabase.storage
          .from("portfolio-media")
          .remove([path]);

        if (removeError) throw removeError;
      }

      path = newPath;
      url = uploaded.url;
    }

    if (!url) {
      throw Error("Pilih file audio terlebih dahulu.");
    }

    const value = {
      title: $("music-title").value.trim(),
      artist: $("music-artist").value.trim(),
      path,
      url
    };

    const { error } = await supabase
      .from("site_settings")
      .upsert(
        { key: "music", value },
        { onConflict: "key" }
      );

    if (error) throw error;

    currentMusic = value;

    renderMusic();
    renderMusicAdmin();

    msg(
      "music-message",
      "Musik berhasil diperbarui untuk semua pengunjung."
    );

    toast("Musik diperbarui.");

  } catch (err) {
    console.error(err);
    msg("music-message", err.message, true);
  }
});

$("music-remove").addEventListener("click", async () => {
  if (!isAdmin) {
    toast("Akses khusus Admin.");
    return;
  }

  if (!currentMusic || !confirm("Hapus musik website?")) return;

  try {
    if (currentMusic.path) {
      const { error: storageError } = await supabase.storage
        .from("portfolio-media")
        .remove([currentMusic.path]);

      if (storageError) throw storageError;
    }

    const { error } = await supabase
      .from("site_settings")
      .delete()
      .eq("key", "music");

    if (error) throw error;

    currentMusic = null;

    renderMusic();
    renderMusicAdmin();

    toast("Musik dihapus.");

  } catch (err) {
    console.error(err);
    toast("Gagal menghapus musik: " + err.message);
  }
});

// ======================================================
// PENGATURAN TEMA
// ======================================================

$("theme-toggle").addEventListener("click", () => {
  $("theme-menu").classList.toggle("hidden");
});

document.querySelectorAll("[data-theme]").forEach(b => {
  b.addEventListener("click", () => {
    document.body.dataset.theme = b.dataset.theme;

    localStorage.setItem("portfolio-theme", b.dataset.theme);

    $("theme-menu").classList.add("hidden");

    toast(`Suasana ${b.textContent.trim()} diaktifkan.`);
  });
});

const saved = localStorage.getItem("portfolio-theme");

if (saved) {
  document.body.dataset.theme = saved;
}

// ======================================================
// EFEK SAKURA
// ======================================================

(function petals() {
  const l = $("sakura-layer");

  if (!l) return;

  for (let i = 0; i < 20; i++) {
    const p = document.createElement("span");

    p.className = "sakura-petal";
    p.textContent = "✿";
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDelay = `${Math.random() * 18}s`;
    p.style.animationDuration = `${14 + Math.random() * 15}s`;
    p.style.fontSize = `${10 + Math.random() * 13}px`;

    l.appendChild(p);
  }
})();

// ======================================================
// PANDUAN PENGUNJUNG
// ======================================================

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
  const s = slides[guideIndex];

  $("guide-title").textContent = s.title;
  $("guide-description").textContent = s.description;
  $("guide-step").textContent =
    `LANGKAH ${guideIndex + 1} DARI ${slides.length}`;

  $("guide-progress-bar").style.width =
    `${(guideIndex + 1) / slides.length * 100}%`;

  $("guide-next").textContent =
    guideIndex === slides.length - 1 ? "Selesai" : "Lanjut";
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

// ======================================================
// MODAL DAN NAVIGASI ADMIN
// ======================================================

document.querySelectorAll("[data-close]").forEach(b => {
  b.addEventListener("click", () => {
    hideModal(b.dataset.close);
  });
});

document.querySelectorAll(".modal-backdrop").forEach(m => {
  m.addEventListener("click", e => {
    if (e.target === m) hideModal(m.id);
  });
});

document.querySelectorAll(".admin-tab").forEach(b => {
  b.addEventListener("click", () => {
    if (!isAdmin) {
      toast("Akses khusus Admin.");
      return;
    }

    document.querySelectorAll(".admin-tab").forEach(x => {
      x.classList.toggle("active", x === b);
    });

    $("admin-tab-content").classList.toggle(
      "hidden",
      b.dataset.tab !== "content"
    );

    $("admin-tab-music").classList.toggle(
      "hidden",
      b.dataset.tab !== "music"
    );

    if (b.dataset.tab === "music") {
      renderMusicAdmin();
    }
  });
});

$("admin-open").addEventListener("click", () => {
  if (!isAdmin) {
    toast("Akses khusus Admin.");
    return;
  }

  showModal("admin-modal");

  renderAdminList();
  renderMusicAdmin();
});

// ======================================================
// CONTOH KONTEN
// ======================================================

$("seed-content").addEventListener("click", async () => {
  if (!isAdmin) {
    toast("Akses khusus Admin.");
    return;
  }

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

  if (
    items.length &&
    !confirm("Galeri sudah memiliki data. Tetap tambahkan contoh proyek?")
  ) {
    return;
  }

  const { error } = await supabase
    .from("portfolio_items")
    .insert(starters);

  if (error) {
    toast(error.message);
  } else {
    toast("Contoh proyek ditambahkan. Edit untuk mengisi foto.");
    await loadItems();
  }
});
