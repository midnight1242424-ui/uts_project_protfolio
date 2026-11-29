<CodeBlock language="javascript" editable>
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";


const $ = id => document.getElementById(id);

const configured =
typeof SUPABASE_URL === "string" &&
SUPABASE_URL.startsWith("https://") &&
!SUPABASE_URL.includes("PROJECT_REF") &&
typeof SUPABASE_ANON_KEY === "string" &&
SUPABASE_ANON_KEY.length > 0 &&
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

/* =========================================

1. FUNGSI UMUM
========================================= */

function toast(message) {
const el = $("toast");
if (!el) return;

el.textContent = message;
el.classList.add("show");

clearTimeout(toast.timer);

toast.timer = setTimeout(() => {
el.classList.remove("show");
}, 3200);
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

const modalIds = [
"login-modal",
"guide-modal",
"admin-modal"
];

const anotherModalOpen = modalIds.some(name => {
const modal = $(name);
return modal && !modal.classList.contains("hidden");
});

if (!anotherModalOpen) {
document.body.classList.remove("modal-open");
}
}

function esc(value = "") {
return String(value).replace(/[&<>"']/g, char => ({
"&": "&",
"<": "<",
">": ">",
'"': """,
"'": "'"
})[char]);
}

function msg(id, message, error = false) {
const el = $(id);
if (!el) return;

el.textContent = message;
el.classList.toggle("error", error);
}

function safeName(name) {
return String(name)
.replace(/[^a-zA-Z0-9.-]/g, "")
.slice(0, 100);
}

function publicUrl(path) {
if (!path || !supabase) return "";

return supabase.storage
.from("portfolio-media")
.getPublicUrl(path).data.publicUrl;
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

/* =========================================
2. SUPABASE DAN PEMERIKSAAN ADMIN
========================================= */

if (!configured) {
const projectsGrid = $("projects-grid");

if (projectsGrid) {
projectsGrid.innerHTML =       DIL1    ;
}

if ($("project-count")) {
    $("project-count").textContent = "Belum terhubung";
  }

$("owner-login-open")?.addEventListener("click", () => {
    toast("Hubungkan Supabase terlebih dahulu.");
  });

} else {
  supabase = createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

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
    queueMicrotask(() => {
      syncAuthState(session);
    });
  });

loadItems();
  loadMusic();
}

/* =========================================
3. GALERI DAN FILTER KATEGORI
========================================= */

async function loadItems() {
  if (!supabase) return;

const { data, error } = await supabase
    .from("portfolio_items")
    .select("*")
    .order("created_at", { ascending: false });

if (error) {
    console.error(error);

$("projects-grid").innerHTML = `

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
  const categories = [
    "Semua",
    ...new Set(items.map(item => item.category).filter(Boolean))
  ];

$("category-filter").innerHTML = categories.map(category => `

$

`).join("");

const shown = activeCategory === "Semua"
    ? items
    : items.filter(item => item.category === activeCategory);

$("project-count").textContent =
$DIL0 dokumentasi;

$("projects-grid").innerHTML = shown.length
    ? shown.map(item => `

`).join("")

: `

`;

$("project-timeline").innerHTML = shown.length
    ? shown.map(item => `

`).join("")

: `

`;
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

if (like) {
    await engage(like.dataset.like, {
      liked: true
    });
  }

if (react) {
    await engage(react.dataset.react, {
      reaction: react.dataset.emoji
    });
  }

if (open) {
    const item = items.find(entry => {
      return entry.id === open.dataset.open;
    });

if (item) openDetail(item);
  }
});

$("projects-grid").addEventListener("change", async event => {
  const select = event.target.closest("[data-rate]");

if (select && select.value) {
    await engage(select.dataset.rate, {
      rating: Number(select.value)
    });

select.value = "";
  }
});

/* =========================================
4. LIKE, REAKSI, DAN RATING
========================================= */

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

liked: patch.liked !== undefined
      ? !(old?.liked || false)
      : (old?.liked || false),

reaction: patch.reaction !== undefined
      ? patch.reaction
      : (old?.reaction ?? null),

rating: patch.rating !== undefined
      ? patch.rating
      : (old?.rating ?? null)
  };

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

/* =========================================
5. DETAIL PROYEK
========================================= */

function openDetail(item) {
  const modal = document.createElement("div");

  modal.className = "modal-backdrop";

modal.innerHTML = `

`;

document.body.appendChild(modal);
  document.body.classList.add("modal-open");

modal.querySelector(".icon-close").onclick = () => {
    modal.remove();
    document.body.classList.remove("modal-open");
  };

modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.remove();
      document.body.classList.remove("modal-open");
    }
  });
}

/* =========================================
6. LOGIN DAN LOGOUT ADMIN
========================================= */

$("owner-login-open").addEventListener("click", () => {
  showModal("login-modal");
});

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
  if (!isAdmin) {
    return toast("Login admin diperlukan.");
  }

showModal("admin-modal");
  renderAdminList();
  renderMusicAdmin();
});

/* =========================================
7. UPLOAD FILE KE SUPABASE STORAGE
========================================= */

async function upload(file, path) {
if (file.size > 15 * 1024 * 1024) {
throw new Error(
$DIL0 lebih dari 15 MB.
);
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

/* =========================================
8. TAMBAH DAN EDIT KONTEN PORTFOLIO
========================================= */

$("content-form").addEventListener("submit", async event => {
  event.preventDefault();

if (!isAdmin) {
    return msg(
      "content-message",
      "Login admin diperlukan.",
      true
    );
  }

  const button = event.submitter;

  if (button) button.disabled = true;

msg(
    "content-message",
    "Menyimpan konten dan mengunggah file..."
  );

try {
    const id = $("edit-id").value || crypto.randomUUID();
    const old = items.find(item => item.id === id) || {};

let imagePath = old.image_path || "";
    let imageUrl = old.image_url || "";

    let oldImageToRemove = "";

    const imageFile = $("content-image").files[0];

if (imageFile) {
const newPath =
$DIL0/cover-$DIL1-$DIL2;

      const uploaded = await upload(imageFile, newPath);

oldImageToRemove = imagePath;
      imagePath = newPath;
      imageUrl = uploaded.url;
    }

    const files = [...(old.files || [])];

for (const file of $("content-files").files) {
const path =
$DIL0/attachments/$DIL1-$DIL2;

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
      .upsert(record, {
        onConflict: "id"
      });

    if (error) throw error;

if (oldImageToRemove) {
      await supabase.storage
        .from("portfolio-media")
        .remove([oldImageToRemove]);
    }

$("content-form").reset();
    $("edit-id").value = "";

msg(
      "content-message",
      "Berhasil disimpan. Galeri publik diperbarui."
    );

    await loadItems();

    toast("Konten berhasil disimpan.");

} catch (error) {
    console.error(error);

msg(
      "content-message",
      error.message || "Gagal menyimpan. Periksa Storage dan RLS.",
      true
    );

} finally {
    if (button) button.disabled = false;
  }
});

$("content-reset").addEventListener("click", () => {
  $("content-form").reset();
  $("edit-id").value = "";

msg(
    "content-message",
    "Form siap untuk konten baru."
  );
});

/* =========================================
9. DAFTAR KONTEN ADMIN
========================================= */

function renderAdminList() {
  if (!$("admin-content-list")) return;

$("admin-content-list").innerHTML = items.length
    ? items.map(item => `

`).join("")

: `

`;
}

$("admin-content-list").addEventListener("click", async event => {
  if (!isAdmin) return;

const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete]");

if (edit) {
    const item = items.find(entry => {
      return entry.id === edit.dataset.edit;
    });

    if (!item) return;

$("edit-id").value = item.id;
    $("content-category").value =
      item.category || "Dokumentasi Lainnya";

$("content-date").value = item.date || "";
    $("content-title").value = item.title || "";
    $("content-location").value = item.location || "";
    $("content-description").value = item.description || "";

$("content-image").value = "";
    $("content-files").value = "";

msg(
      "content-message",
      "Mode edit aktif. Pilih foto baru jika ingin mengganti foto utama."
    );

$("admin-modal")
      .querySelector(".admin-card")
      .scrollTo({
        top: 0,
        behavior: "smooth"
      });
  }

if (remove) {
    const item = items.find(entry => {
      return entry.id === remove.dataset.delete;
    });

    if (!item) return;

if (!confirm(Hapus konten "$DIL0"?)) {
return;
}

const paths = [
      item.image_path,
      ...(item.files || []).map(file => file.path)
    ].filter(Boolean);

if (paths.length) {
      const { error: storageError } = await supabase.storage
        .from("portfolio-media")
        .remove(paths);

if (storageError) {
        console.error(storageError);
        toast("Sebagian file gagal dihapus dari Storage.");
      }
    }

const { error } = await supabase
      .from("portfolio_items")
      .delete()
      .eq("id", item.id);

if (error) {
      toast(error.message);
    } else {
      toast("Konten dihapus.");
      await loadItems();
    }
  }
});

/* =========================================
10. STATISTIK DAN RIWAYAT PENGUNJUNG
========================================= */

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

if (Number.isNaN(date.getTime())) {
    return "-";
  }

return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function renderEngagementStats(rows) {
  const totalLikes = rows.filter(row => row.liked).length;

const ratedRows = rows.filter(row => {
    return row.rating !== null && row.rating !== undefined;
  });

const ratingTotal = ratedRows.reduce((sum, row) => {
    return sum + Number(row.rating || 0);
  }, 0);

const averageRating = ratedRows.length
    ? (ratingTotal / ratedRows.length).toFixed(1)
    : "0.0";

  const reactionTotal = rows.filter(row => row.reaction).length;

const stats = [
["Total Like", totalLikes, "♡"],
["Reaksi Emoji", reactionTotal, "🔥"],
["Jumlah Rating", ratedRows.length, "★"],
["Rata-rata Bintang", $DIL0 / 5, "⭐"],
["Total Interaksi", rows.length, "✦"]
];

$("engagement-stats").innerHTML = stats.map(
    ([label, value, symbol]) => `

`
  ).join("");
}

function renderProjectEngagement(rows) {
  const container = $("engagement-projects");
  if (!container) return;

if (!items.length) {
    container.innerHTML = `

`;

return;
  }

container.innerHTML = `
    
`;
}

function renderEngagementFilter() {
  const select = $("engagement-project-filter");
  if (!select) return;

  const oldValue = select.value || "all";

select.innerHTML =   DIL0 + items.map(item =>   DIL1).join("");

if ([...select.options].some(option => {
    return option.value === oldValue;
  })) {
    select.value = oldValue;
  }
}

function renderEngagementHistory() {
  const body = $("engagement-history");
  if (!body) return;

const filterValue =
    $("engagement-project-filter")?.value || "all";

const filtered = filterValue === "all"
    ? engagementRows
    : engagementRows.filter(row => {
        return row.item_id === filterValue;
      });

if (!filtered.length) {
    body.innerHTML = `

`;

return;
  }

body.innerHTML = filtered.map(row => {
    const item = items.find(entry => {
      return entry.id === row.item_id;
    });

    const actions = [];

if (row.liked) {
      actions.push("♡ Like");
    }

if (row.reaction) {
actions.push($DIL0 Reaksi);
}

if (row.rating !== null && row.rating !== undefined) {
actions.push(★ $DIL0/5);
}

return `

`;
  }).join("");
}

async function loadEngagement() {
  if (!supabase || !isAdmin) return;

msg(
    "engagement-message",
    "Mengambil data aktivitas dari Supabase..."
  );

  $("engagement-refresh").disabled = true;

try {
    const { data, error } = await supabase
      .from("item_engagement")
      .select("*")
      .order("created_at", {
        ascending: false
      });

    if (error) throw error;

    engagementRows = data || [];

renderEngagementStats(engagementRows);
    renderProjectEngagement(engagementRows);
    renderEngagementFilter();
    renderEngagementHistory();

msg(
"engagement-message",
Data berhasil dimuat. $DIL0 catatan interaksi ditemukan.
);

} catch (error) {
    console.error("Gagal memuat aktivitas:", error);

msg(
      "engagement-message",
      error.message ||
        "Gagal mengambil data aktivitas. Periksa kebijakan RLS tabel item_engagement.",
      true
    );

$("engagement-stats").innerHTML = "";
    $("engagement-projects").innerHTML = "";

$("engagement-history").innerHTML = `

`;

} finally {
    $("engagement-refresh").disabled = false;
  }
}

$("engagement-refresh").addEventListener("click", loadEngagement);

$("engagement-project-filter").addEventListener(
  "change",
  renderEngagementHistory
);

/* =========================================
11. MUSIK WEBSITE
========================================= */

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

if (isAdmin) {
    renderMusicAdmin();
  }
}

function renderMusic() {
  const audio = $("site-audio");
  if (!audio) return;

if (currentMusic?.url) {
    if (audio.src !== currentMusic.url) {
      audio.src = currentMusic.url;
      audio.load();
    }

$("music-toggle").textContent =
      audio.paused ? "▶ Musik" : "Ⅱ Musik";

} else {
    $("music-toggle").textContent = "♫ Musik";
    audio.removeAttribute("src");
  }
}

function renderMusicAdmin() {
  if (!$("music-current")) return;

$("music-current").innerHTML = currentMusic?.url
    ? `
      
`

: `

`;
}

$("music-toggle").addEventListener("click", async () => {
  const audio = $("site-audio");

if (!currentMusic?.url) {
    return toast("Pemilik belum mengunggah musik.");
  }

try {
    if (audio.paused) {
      await audio.play();
    } else {
      audio.pause();
    }

    renderMusic();

} catch {
    toast(
      "Tekan tombol Musik sekali lagi untuk memulai pemutaran."
    );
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
const newPath =
site/music-$DIL0-$DIL1;

      const uploaded = await upload(file, newPath);

if (path) {
        await supabase.storage
          .from("portfolio-media")
          .remove([path]);
      }

path = newPath;
      url = uploaded.url;
    }

if (!url) {
      throw new Error("Pilih file audio terlebih dahulu.");
    }

const value = {
      title: $("music-title").value.trim(),
      artist: $("music-artist").value.trim(),
      path,
      url
    };

const { error } = await supabase
      .from("site_settings")
      .upsert({
        key: "music",
        value
      }, {
        onConflict: "key"
      });

    if (error) throw error;

    currentMusic = value;

renderMusic();
    renderMusicAdmin();

msg(
      "music-message",
      "Musik berhasil diperbarui untuk semua pengunjung."
    );

    toast("Musik diperbarui.");

} catch (error) {
    msg(
      "music-message",
      error.message,
      true
    );
  }
});

$("music-remove").addEventListener("click", async () => {
  if (
    !isAdmin ||
    !currentMusic ||
    !confirm("Hapus musik website?")
  ) {
    return;
  }

if (currentMusic.path) {
    await supabase.storage
      .from("portfolio-media")
      .remove([currentMusic.path]);
  }

const { error } = await supabase
    .from("site_settings")
    .delete()
    .eq("key", "music");

if (error) {
    return toast(error.message);
  }

  currentMusic = null;

renderMusic();
  renderMusicAdmin();

toast("Musik dihapus.");
});

/* =========================================
12. TEMA TAMPILAN
========================================= */

$("theme-toggle").addEventListener("click", () => {
  $("theme-menu").classList.toggle("hidden");
});

document.querySelectorAll("[data-theme]").forEach(button => {
  button.addEventListener("click", () => {
    document.body.dataset.theme = button.dataset.theme;

localStorage.setItem(
      "portfolio-theme",
      button.dataset.theme
    );

    $("theme-menu").classList.add("hidden");

toast(
Suasana $DIL0 diaktifkan.
);
});
});

const savedTheme = localStorage.getItem("portfolio-theme");

if (savedTheme) {
  document.body.dataset.theme = savedTheme;
}

/* =========================================
13. EFEK SAKURA
========================================= */

(function createPetals() {
  const layer = $("sakura-layer");
  if (!layer) return;

for (let index = 0; index < 20; index++) {
    const petal = document.createElement("span");

petal.className = "sakura-petal";
    petal.textContent = "✿";

petal.style.left = $DIL0%;
petal.style.animationDelay = $DIL1s;
petal.style.animationDuration =
$DIL2s;

petal.style.fontSize =
$DIL0px;

layer.appendChild(petal);
  }
})();

/* =========================================
14. PANDUAN PENGUNJUNG
========================================= */

const slides = [
  {
    title: "Selamat datang!",
    description:
      "Saya Kevin. Jelajahi profil, keahlian, proyek, dan perjalanan saya."
  },
  {
    title: "Proyek & galeri",
    description:
      "Pilih kategori, buka dokumentasi, dan baca cerita di balik foto serta file pendukung."
  },
  {
    title: "Berikan apresiasi",
    description:
      "Kamu bisa memberi like, reaksi emoji, dan rating untuk setiap dokumentasi."
  },
  {
    title: "Atur suasana",
    description:
      "Pilih Purple Cosmic, Crimson Galaxy, atau Sakura Night. Putar musik jika tersedia."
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

$("guide-step").textContent =
LANGKAH $DIL0 DARI $DIL1;

$("guide-progress-bar").style.width =
$DIL0%;

$("guide-next").textContent =
    guideIndex === slides.length - 1
      ? "Selesai"
      : "Lanjut";
}

$("guide-open").addEventListener("click", openGuide);

$("guide-next").addEventListener("click", () => {
  if (guideIndex < slides.length - 1) {
    guideIndex++;
    drawGuide();

} else {
    hideModal("guide-modal");

localStorage.setItem(
      "portfolio-guide-seen",
      "yes"
    );
  }
});

$("guide-skip").addEventListener("click", () => {
  hideModal("guide-modal");

localStorage.setItem(
    "portfolio-guide-seen",
    "yes"
  );
});

if (!localStorage.getItem("portfolio-guide-seen")) {
  setTimeout(openGuide, 700);
}

/* =========================================
15. MODAL UMUM DAN TAB ADMIN
========================================= */

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    hideModal(button.dataset.close);
  });
});

document.querySelectorAll(".modal-backdrop").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      hideModal(modal.id);
    }
  });
});

document.querySelectorAll(".admin-tab").forEach(button => {
  button.addEventListener("click", () => {
    if (!isAdmin) {
      return toast("Login admin diperlukan.");
    }

document.querySelectorAll(".admin-tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

$("admin-tab-content").classList.toggle(
      "hidden",
      button.dataset.tab !== "content"
    );

$("admin-tab-music").classList.toggle(
      "hidden",
      button.dataset.tab !== "music"
    );

$("admin-tab-engagement").classList.toggle(
      "hidden",
      button.dataset.tab !== "engagement"
    );

if (button.dataset.tab === "music") {
      renderMusicAdmin();
    }

if (button.dataset.tab === "engagement") {
      loadEngagement();
    }
  });
});

/* =========================================
16. CONTOH DATA AWAL
========================================= */

$("seed-content").addEventListener("click", async () => {
  if (!isAdmin) return;

const starters = [
    {
      category: "IoT & Electronics",
      title: "IoT Bluetooth Lamp",
      location: "Eksperimen IoT",
      description:
        "Eksperimen perangkat keras dan IoT dengan kontrol lampu melalui Bluetooth."
    },
    {
      category: "Game Development",
      title: "Sky-Fighting / Game Godot",
      location: "Game Development",
      description:
        "Eksperimen pembuatan game menggunakan engine Godot."
    },
    {
      category: "Kegiatan Mendaki",
      title: "Kegiatan Mendaki",
      location: "Dokumentasi kegiatan",
      description:
        "Aktivitas luar ruang untuk menjaga kesehatan mental dan stamina."
    }
  ];

if (
    items.length &&
    !confirm(
      "Galeri sudah memiliki data. Tetap tambahkan contoh proyek?"
    )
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
</CodeBlock>