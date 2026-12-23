import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

// === KONFIGURASI ===
const WA_NUMBER = "6285258736839";
const CART_KEY = "mst_cart_v1";
const LOCAL_ORDERS_KEY = "mst_orders_v1";

const STATUS_CLASS_MAP = {
  Menunggu: "status-menunggu",
  Negosiasi: "status-negosiasi",
  Diproses: "status-diproses",
  Dikirim: "status-dikirim",
  Selesai: "status-selesai",
  Ditolak: "status-ditolak",
} as const;

type FeedbackType = "info" | "error" | "success";
type OrderSource = "supabase" | "local";
type PrintDocType = "sp" | "bast";

interface OrderItem {
  nama: string;
  kategori: string;
  foto_url: string;
  satuan: string;
  harga_satuan: number;
  jumlah: number;
  harga_nego: number | null;
  harga_tawar_admin: number | null;
  status_nego: string;
  catatan_nego: string;
  balasan_admin: string;
}

interface Order {
  key: string;
  source: OrderSource;
  id: string | null;
  user_id: string | null;
  kode_referensi: string;
  instansi: string;
  alamat: string;
  kurir: string;
  lama_pekerjaan: string;
  sumber_dana: string;
  catatan: string;
  status: string;
  total_harga: number;
  has_agreed_price: boolean;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

// === STATE ===
let currentUser: User | null = null;
let allOrders: Order[] = [];
let activeStatus = "Semua";
let toastTimer: number | undefined;

// === HELPER AMBIL ELEMEN ===
function getInput(id: string): HTMLInputElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

// === ELEMEN ===
const ordersListEl = document.getElementById("ordersList");
const loadingStateEl = document.getElementById("loadingState");
const emptyStateEl = document.getElementById("emptyState");
const emptyTitleEl = document.getElementById("emptyTitle");
const emptyDescEl = document.getElementById("emptyDesc");
const emptyPrimaryCtaEl = document.getElementById("emptyPrimaryCta");
const btnResetStatusEl = document.getElementById("btnResetStatus");
const pageFeedbackEl = document.getElementById("pageFeedback");
const cartBadgeEl = document.getElementById("cartBadge");
const statusTabsEl = document.getElementById("statusTabs");

// === HELPER ===
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof err.message === "string"
  ) {
    return err.message;
  }
  return String(err ?? "");
}

function isKnownStatus(
  status: string
): status is keyof typeof STATUS_CLASS_MAP {
  return Object.hasOwn(STATUS_CLASS_MAP, status);
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRupiah(amount: number | string | null | undefined): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function formatTanggal(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function formatTanggalPanjang(isoDate: string | null | undefined): string {
  const d = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

function showToast(message: string): void {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 2800);
}

function showFeedback(htmlMessage: string, type: FeedbackType = "info"): void {
  if (!pageFeedbackEl) return;
  pageFeedbackEl.innerHTML = htmlMessage;
  pageFeedbackEl.className = `status-banner is-${type}`;
  pageFeedbackEl.hidden = false;
}

function clearFeedback(): void {
  if (!pageFeedbackEl) return;
  pageFeedbackEl.innerHTML = "";
  pageFeedbackEl.hidden = true;
}

function getInitials(nameOrEmail: string): string {
  const clean = nameOrEmail.trim() || "U";
  const parts = clean.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0];
  const second = parts[1]?.[0];
  if (first && second) {
    return (first + second).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function getStatusClass(status: string): string {
  return isKnownStatus(status) ? STATUS_CLASS_MAP[status] : "status-menunggu";
}

function updateCartBadge(): void {
  if (!cartBadgeEl) return;
  let total = 0;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (Array.isArray(raw)) {
      total = raw.reduce(
        (sum: number, item: unknown) =>
          sum + (isRecord(item) ? Number(item.qty) || 0 : 0),
        0
      );
    }
  } catch {
    total = 0;
  }
  cartBadgeEl.textContent = total > 99 ? "99+" : String(total);
}

function getCategorySvg(label: string): string {
  const k = label.toLowerCase();
  if (k.includes("meja") || k.includes("kursi")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><rect x="12" y="24" width="38" height="6" rx="2" fill="#D4A373"/><path d="M16 30v20M46 30v20M16 40h30" stroke="#334155" stroke-width="3" stroke-linecap="round"/><rect x="54" y="30" width="16" height="5" rx="2" fill="#D4A373"/><path d="M56 35v15M68 35v15M68 30V18" stroke="#334155" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
  if (k.includes("seragam")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><path d="M24 12l16 7 16-7 12 10-7 8-5-4v22H24V26l-5 4-7-8 12-10z" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 14l8 8 8-8" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }
  if (k.includes("atk") || k.includes("tulis")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><rect x="16" y="12" width="26" height="36" rx="3" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="2.5"/><path d="M22 22h14M22 30h14M22 38h10" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/><rect x="48" y="16" width="16" height="32" rx="3" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/></svg>`;
  }
  if (
    k.includes("printer") ||
    k.includes("proyektor") ||
    k.includes("elektronik")
  ) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><rect x="16" y="20" width="48" height="22" rx="4" fill="#334155"/><rect x="24" y="10" width="32" height="12" rx="2" fill="#CBD5E1"/><rect x="24" y="34" width="32" height="16" rx="2" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><circle cx="56" cy="28" r="2.5" fill="#22C55E"/></svg>`;
  }
  return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><path d="M28 12h18l8 14-8 20H20l8-34z" fill="#BAE6FD" stroke="#0F5C7E" stroke-width="2"/><rect x="18" y="44" width="30" height="8" rx="2" fill="#7C2D12"/></svg>`;
}

function buildWaLink(order: Order): string {
  const firstItem = order.items[0]?.nama || "Produk Pengadaan";
  const text = [
    `Halo Admin CV. Mentari Sinar Terang, saya ingin menanyakan pesanan:`,
    `Kode Referensi: ${order.kode_referensi}`,
    `Instansi: ${order.instansi}`,
    `Produk: ${firstItem}${order.items.length > 1 ? ` (+${order.items.length - 1} lainnya)` : ""}`,
    `Status: ${order.status}`,
  ].join("\n");
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}

// === AUTENTIKASI ===
async function ensureAuthenticated(): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      window.location.replace("login.html?next=riwayat");
      return false;
    }

    currentUser = data.user;
    document.body.classList.add("is-logged-in");

    const meta = currentUser.user_metadata ?? {};
    const displayName = String(
      meta.full_name || meta.name || currentUser.email || "Pengguna"
    );

    const navNameEl = document.getElementById("navUserName");
    const navAvatarEl = document.getElementById("navUserAvatar");
    if (navNameEl && !navNameEl.textContent?.trim()) {
      navNameEl.textContent = displayName;
    }
    if (navAvatarEl) {
      navAvatarEl.textContent = getInitials(displayName);
    }

    return true;
  } catch {
    showFeedback(
      'Gagal memeriksa sesi login. Silakan <a href="login.html?next=riwayat">masuk ulang</a>.',
      "error"
    );
    return false;
  }
}

// === NORMALISASI & AMBIL DATA PESANAN ===
function normalizeItem(raw: Record<string, unknown>): OrderItem {
  const hargaSatuan = Math.max(
    0,
    Number(raw.harga_satuan ?? raw.harga ?? 0) || 0
  );
  const jumlah = Math.max(1, Number(raw.jumlah ?? raw.qty ?? 1) || 1);
  const hargaNego = raw.harga_nego ? Number(raw.harga_nego) || null : null;
  const hargaTawarAdmin = raw.harga_tawar_admin
    ? Number(raw.harga_tawar_admin) || null
    : null;
  const statusNego = String(
    raw.status_nego || (hargaNego ? "Diajukan" : "Tidak Ada")
  );

  return {
    nama: String(raw.nama_produk_snapshot || raw.nama || "Produk Pengadaan"),
    kategori: String(raw.kategori || ""),
    foto_url: String(raw.foto_url || ""),
    satuan: String(raw.satuan || "unit"),
    harga_satuan: hargaSatuan,
    jumlah,
    harga_nego: hargaNego,
    harga_tawar_admin: hargaTawarAdmin,
    status_nego: statusNego,
    catatan_nego: String(raw.catatan_nego || ""),
    balasan_admin: String(raw.balasan_admin || ""),
  };
}

function getEffectiveUnitPrice(item: OrderItem): number {
  const statusLower = item.status_nego.toLowerCase();
  if (statusLower === "disetujui") {
    return item.harga_tawar_admin || item.harga_nego || item.harga_satuan;
  }
  return item.harga_satuan;
}

function normalizeOrder(
  raw: Record<string, unknown>,
  source: OrderSource
): Order {
  const rawItems: unknown[] = Array.isArray(raw.pesanan_item)
    ? raw.pesanan_item
    : Array.isArray(raw.items)
      ? raw.items
      : [];
  const items = rawItems.filter(isRecord).map(normalizeItem);

  const hasAgreedPrice = items.some(
    (it) => it.status_nego.toLowerCase() === "disetujui"
  );
  const computedTotal = items.reduce(
    (sum, it) => sum + getEffectiveUnitPrice(it) * it.jumlah,
    0
  );
  const totalHarga = hasAgreedPrice
    ? computedTotal
    : Number(raw.total_harga) || computedTotal;

  const kodeReferensi = String(raw.kode_referensi || `MST-${Date.now()}`);
  const createdAt =
    typeof raw.created_at === "string" && raw.created_at
      ? raw.created_at
      : new Date().toISOString();
  const updatedAt =
    typeof raw.updated_at === "string" && raw.updated_at
      ? raw.updated_at
      : createdAt;

  return {
    key: source === "supabase" ? `sb:${String(raw.id)}` : `local:${kodeReferensi}`,
    source,
    id:
      typeof raw.id === "string" || typeof raw.id === "number"
        ? String(raw.id)
        : null,
    user_id: typeof raw.user_id === "string" ? raw.user_id : null,
    kode_referensi: kodeReferensi,
    instansi: String(raw.instansi || "—"),
    alamat: String(raw.alamat || "—"),
    kurir: String(raw.kurir || "Kurir Toko"),
    lama_pekerjaan: String(raw.lama_pekerjaan || "—"),
    sumber_dana: String(raw.sumber_dana || "Dana Mandiri / Swasta"),
    catatan: String(raw.catatan || ""),
    status: String(raw.status || "Menunggu"),
    total_harga: totalHarga,
    has_agreed_price: hasAgreedPrice,
    created_at: createdAt,
    updated_at: updatedAt,
    items,
  };
}

function readLocalOrders(): Order[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(LOCAL_ORDERS_KEY) || "[]"
    );
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isRecord)
      .filter(
        (row) => !row.user_id || !currentUser || row.user_id === currentUser.id
      )
      .map((row) => normalizeOrder(row, "local"));
  } catch {
    return [];
  }
}

async function loadOrders(): Promise<void> {
  if (!currentUser) return;

  if (loadingStateEl) loadingStateEl.hidden = false;
  if (emptyStateEl) emptyStateEl.hidden = true;
  if (ordersListEl) ordersListEl.innerHTML = "";
  clearFeedback();

  let supabaseOrders: Order[] = [];
  let supabaseErrorMsg = "";

  try {
    const { data, error } = await supabase
      .from("pesanan")
      .select("*, pesanan_item(*)")
      .eq("user_id", currentUser.id)
      .order("created_at", { ascending: false });

    if (error) {
      supabaseErrorMsg = error.message;
    } else if (Array.isArray(data)) {
      supabaseOrders = data.map((row) => normalizeOrder(row, "supabase"));
    }
  } catch (err: unknown) {
    supabaseErrorMsg = getErrorMessage(err) || "Koneksi database gagal.";
  }

  // Gabungkan fallback lokal jika belum tersinkron ke Supabase (tanpa duplikasi kode_referensi)
  const supabaseRefs = new Set(supabaseOrders.map((o) => o.kode_referensi));
  const localOnly = readLocalOrders().filter(
    (o) => !supabaseRefs.has(o.kode_referensi)
  );

  allOrders = [...supabaseOrders, ...localOnly].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  if (loadingStateEl) loadingStateEl.hidden = true;

  if (supabaseErrorMsg && localOnly.length > 0) {
    showFeedback(
      `Tabel Supabase belum terbaca (${escapeHtml(supabaseErrorMsg)}). Menampilkan pesanan yang tersimpan sementara di browser.`,
      "info"
    );
  } else if (supabaseErrorMsg && allOrders.length === 0) {
    showFeedback(
      `Belum dapat memuat data dari Supabase (${escapeHtml(supabaseErrorMsg)}). Pastikan <code>schema.sql</code> sudah dijalankan.`,
      "info"
    );
  }

  updateTabCounts();
  renderOrders();
}

// === RENDER TAB & KARTU PESANAN ===
function updateTabCounts(): void {
  if (!statusTabsEl) return;
  statusTabsEl.querySelectorAll<HTMLElement>(".tab-pill").forEach((btn) => {
    const status = btn.dataset.status ?? "";
    if (!status) return;
    const count =
      status === "Semua"
        ? allOrders.length
        : allOrders.filter((o) => o.status === status).length;

    btn.innerHTML =
      count > 0
        ? `${escapeHtml(status)} <span class="tab-count">(${count})</span>`
        : escapeHtml(status);
  });
}

function buildNegoBoxHtml(order: Order): string {
  const negoItem = order.items.find(
    (it) => it.balasan_admin || it.harga_tawar_admin || it.harga_nego
  );
  if (!negoItem) return "";

  let content = "";
  const statusLower = negoItem.status_nego.toLowerCase();

  if (negoItem.harga_tawar_admin || negoItem.balasan_admin) {
    const pricePart = negoItem.harga_tawar_admin
      ? `<strong>Tawaran admin:</strong> ${escapeHtml(formatRupiah(negoItem.harga_tawar_admin))}/${escapeHtml(negoItem.satuan)}`
      : `<strong>Tanggapan admin:</strong>`;
    const notePart = negoItem.balasan_admin
      ? ` &mdash; ${escapeHtml(negoItem.balasan_admin)}`
      : "";
    content = `${pricePart}${notePart}`;
  } else if (statusLower === "disetujui" && negoItem.harga_nego) {
    content = `<strong>Negosiasi disetujui:</strong> ${escapeHtml(formatRupiah(negoItem.harga_nego))}/${escapeHtml(negoItem.satuan)}${negoItem.catatan_nego ? ` &mdash; ${escapeHtml(negoItem.catatan_nego)}` : ""}`;
  } else if (statusLower === "ditolak") {
    content = `<strong>Negosiasi ditolak</strong>${negoItem.catatan_nego ? ` (${escapeHtml(negoItem.catatan_nego)})` : ""}. Harga mengikuti tarif katalog.`;
  } else if (negoItem.harga_nego) {
    content = `<strong>Usulan nego Anda:</strong> ${escapeHtml(formatRupiah(negoItem.harga_nego))}/${escapeHtml(negoItem.satuan)}${negoItem.catatan_nego ? ` &mdash; ${escapeHtml(negoItem.catatan_nego)}` : " (menunggu tanggapan admin)"}`;
  }

  if (!content) return "";

  return `
    <div class="nego-reply-box">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
        <line x1="7" y1="7" x2="7.01" y2="7"></line>
      </svg>
      <span>${content}</span>
    </div>
  `;
}

function attachImgFallbacks(container: ParentNode): void {
  container
    .querySelectorAll<HTMLImageElement>("img[data-fallback-cat]")
    .forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          const wrap = document.createElement("div");
          wrap.className = "order-svg-wrap";
          wrap.setAttribute("aria-hidden", "true");
          wrap.innerHTML = getCategorySvg(img.dataset.fallbackCat || "");
          img.replaceWith(wrap);
        },
        { once: true }
      );
    });
}

function renderOrders(): void {
  if (!ordersListEl || !emptyStateEl) return;

  const filtered =
    activeStatus === "Semua"
      ? allOrders
      : allOrders.filter((o) => o.status === activeStatus);

  if (filtered.length === 0) {
    ordersListEl.innerHTML = "";
    emptyStateEl.hidden = false;

    if (allOrders.length === 0) {
      if (emptyTitleEl) emptyTitleEl.textContent = "Belum ada pesanan";
      if (emptyDescEl) {
        emptyDescEl.textContent =
          "Pesanan atau pengajuan negosiasi yang Anda kirim dari halaman troli akan otomatis tampil di sini.";
      }
      if (emptyPrimaryCtaEl) emptyPrimaryCtaEl.hidden = false;
      if (btnResetStatusEl) btnResetStatusEl.hidden = true;
    } else {
      if (emptyTitleEl) {
        emptyTitleEl.textContent = `Tidak ada pesanan berstatus "${activeStatus}"`;
      }
      if (emptyDescEl) {
        emptyDescEl.textContent =
          "Pilih tab status lain atau tampilkan semua pesanan Anda.";
      }
      if (emptyPrimaryCtaEl) emptyPrimaryCtaEl.hidden = true;
      if (btnResetStatusEl) btnResetStatusEl.hidden = false;
    }
    return;
  }

  emptyStateEl.hidden = true;
  ordersListEl.innerHTML = filtered
    .map((order) => {
      const first: OrderItem = order.items[0] ?? {
        nama: "Pesanan Pengadaan",
        kategori: "",
        foto_url: "",
        satuan: "item",
        harga_satuan: 0,
        jumlah: 1,
        harga_nego: null,
        harga_tawar_admin: null,
        status_nego: "Tidak Ada",
        catatan_nego: "",
        balasan_admin: "",
      };
      const extraCount =
        order.items.length > 1
          ? ` (+${order.items.length - 1} produk lain)`
          : "";
      const thumbHtml = first.foto_url
        ? `<img src="${escapeHtml(first.foto_url)}" alt="${escapeHtml(first.nama)}" data-fallback-cat="${escapeHtml(first.kategori || first.nama)}" loading="lazy">`
        : `<div class="order-svg-wrap" aria-hidden="true">${getCategorySvg(first.kategori || first.nama)}</div>`;

      const sourceBadge =
        order.source === "local"
          ? `<span class="source-tag" title="Belum tersimpan ke Supabase">Draft Lokal</span>`
          : "";

      const priceLabel = order.has_agreed_price
        ? "Total Harga Disepakati"
        : "Total Pesanan";

      const confirmBtn =
        order.status === "Dikirim"
          ? `<button type="button" class="btn-amber" data-action="confirm">Konfirmasi Diterima</button>`
          : "";

      return `
        <article class="order-card" data-order-key="${escapeHtml(order.key)}">
          <div class="order-card-head">
            <div class="order-meta-group">
              <span class="order-code">${escapeHtml(order.kode_referensi)}</span>
              <span class="meta-dot" aria-hidden="true">&bull;</span>
              <span>${escapeHtml(formatTanggal(order.created_at))}</span>
              <span class="fund-tag">${escapeHtml(order.sumber_dana)}</span>
              ${sourceBadge}
            </div>
            <span class="status-pill ${escapeHtml(getStatusClass(order.status))}">${escapeHtml(order.status)}</span>
          </div>

          <div class="order-card-body">
            <div class="order-item-preview">
              <div class="order-thumb">${thumbHtml}</div>
              <div>
                <h2 class="order-item-title">${escapeHtml(first.nama)}${escapeHtml(extraCount)}</h2>
                <p class="order-item-sub">
                  Jumlah: ${escapeHtml(first.jumlah)} ${escapeHtml(first.satuan)} &bull; Instansi: ${escapeHtml(order.instansi)}
                </p>
              </div>
            </div>

            <div class="order-price-box">
              <span class="order-price-label">${escapeHtml(priceLabel)}</span>
              <strong class="order-price-value">${escapeHtml(formatRupiah(order.total_harga))}</strong>
            </div>
          </div>

          ${buildNegoBoxHtml(order)}

          <div class="order-card-foot">
            <div class="order-actions-left">
              <button type="button" class="btn-neutral" data-action="detail">Lihat Detail</button>
              <button type="button" class="btn-outline-blue" data-action="print-sp">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="8" y1="13" x2="16" y2="13"></line>
                </svg>
                <span>Cetak Surat Pesanan</span>
              </button>
              <button type="button" class="btn-outline-blue" data-action="print-bast">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <path d="M9 15l2 2 4-4"></path>
                </svg>
                <span>Cetak BAST</span>
              </button>
              ${confirmBtn}
            </div>

            <a href="${escapeHtml(buildWaLink(order))}" target="_blank" rel="noopener noreferrer" class="btn-wa-inline">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
              </svg>
              <span>Hubungi Admin</span>
            </a>
          </div>
        </article>
      `;
    })
    .join("");

  attachImgFallbacks(ordersListEl);
}

// === MODAL DETAIL & CETAK DOKUMEN ===
function openModal(id: string): void {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(id: string): void {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (!document.querySelector(".modal-backdrop:not([hidden])")) {
    document.body.style.overflow = "";
  }
}

function openDetailModal(order: Order): void {
  const titleEl = document.getElementById("detailModalTitle");
  const badge = document.getElementById("detailStatusBadge");
  const bodyEl = document.getElementById("detailModalBody");

  if (titleEl) titleEl.textContent = order.kode_referensi;
  if (badge) {
    badge.textContent = order.status;
    badge.className = `status-pill ${getStatusClass(order.status)}`;
  }

  const rowsHtml = order.items
    .map((it) => {
      const unitPrice = getEffectiveUnitPrice(it);
      const sub = unitPrice * it.jumlah;
      const negoNote = it.harga_nego
        ? `<br><small style="color:#854d0e">Nego: ${escapeHtml(formatRupiah(it.harga_nego))} (${escapeHtml(it.status_nego)})</small>`
        : "";
      return `
        <tr>
          <td><strong>${escapeHtml(it.nama)}</strong>${negoNote}</td>
          <td>${escapeHtml(it.jumlah)} ${escapeHtml(it.satuan)}</td>
          <td class="text-right">${escapeHtml(formatRupiah(unitPrice))}</td>
          <td class="text-right"><strong>${escapeHtml(formatRupiah(sub))}</strong></td>
        </tr>
      `;
    })
    .join("");

  if (bodyEl) {
    bodyEl.innerHTML = `
      <dl class="detail-info-grid">
        <div><dt>Tanggal Pesanan</dt><dd>${escapeHtml(formatTanggalPanjang(order.created_at))}</dd></div>
        <div><dt>Sumber Dana</dt><dd>${escapeHtml(order.sumber_dana)}</dd></div>
        <div><dt>Instansi / Sekolah</dt><dd>${escapeHtml(order.instansi)}</dd></div>
        <div><dt>Pengiriman &amp; Estimasi</dt><dd>${escapeHtml(order.kurir)} &bull; ${escapeHtml(order.lama_pekerjaan)}</dd></div>
        <div><dt>Alamat Pengiriman</dt><dd>${escapeHtml(order.alamat)}</dd></div>
        <div><dt>Catatan</dt><dd>${escapeHtml(order.catatan || "—")}</dd></div>
      </dl>

      <table class="detail-table">
        <thead>
          <tr>
            <th>Produk</th>
            <th>Qty</th>
            <th class="text-right">Harga Satuan</th>
            <th class="text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="detail-total-bar">
        <span>${order.has_agreed_price ? "Total Harga Disepakati" : "Total Pesanan"}</span>
        <span>${escapeHtml(formatRupiah(order.total_harga))}</span>
      </div>
    `;
  }

  openModal("detailModal");
}

function openPrintModal(order: Order, docType: PrintDocType): void {
  const isBast = docType === "bast";
  const docTitle = isBast ? "BERITA ACARA SERAH TERIMA (BAST)" : "SURAT PESANAN";
  const docNumber = isBast
    ? `BAST/${order.kode_referensi}`
    : `SP/${order.kode_referensi}`;

  const printTitleEl = document.getElementById("printModalTitle");
  const printContentEl = document.getElementById("printDocContent");

  if (printTitleEl) {
    printTitleEl.textContent = isBast
      ? `Pratinjau BAST — ${order.kode_referensi}`
      : `Pratinjau Surat Pesanan — ${order.kode_referensi}`;
  }

  const draftNotice =
    isBast && order.status !== "Dikirim" && order.status !== "Selesai"
      ? `<div class="doc-draft-note">Catatan: Pesanan ini berstatus "${escapeHtml(order.status)}". Dokumen BAST di bawah ini bersifat draf hingga barang dikirim dan diterima.</div>`
      : "";

  const itemsRows = order.items
    .map((it, idx) => {
      const unitPrice = getEffectiveUnitPrice(it);
      const sub = unitPrice * it.jumlah;
      return `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td>${escapeHtml(it.nama)}</td>
          <td class="text-center">${escapeHtml(it.jumlah)} ${escapeHtml(it.satuan)}</td>
          <td class="text-right">${escapeHtml(formatRupiah(unitPrice))}</td>
          <td class="text-right">${escapeHtml(formatRupiah(sub))}</td>
        </tr>
      `;
    })
    .join("");

  const introParagraph = isBast
    ? `<p>Pada tanggal <strong>${escapeHtml(formatTanggalPanjang(order.updated_at))}</strong>, telah dilakukan serah terima barang pengadaan dalam kondisi baik dan sesuai pesanan dengan rincian sebagai berikut:</p>`
    : `<p>Dengan hormat, bersama ini kami mengajukan pemesanan barang pengadaan kepada <strong>CV. Mentari Sinar Terang</strong> dengan rincian sebagai berikut:</p>`;

  const closingParagraph = isBast
    ? `<p>Demikian Berita Acara Serah Terima (BAST) ini dibuat untuk digunakan sebagaimana mestinya sebagai kelengkapan administrasi pengadaan.</p>`
    : `<p>Catatan tambahan: ${escapeHtml(order.catatan || "—")}</p>`;

  if (printContentEl) {
    printContentEl.innerHTML = `
      <div class="doc-letterhead">
        <div>
          <h3>CV. Mentari Sinar Terang</h3>
          <p>Penyedia Pengadaan Barang Custom, Mebel, Seragam, ATK &amp; Elektronik</p>
          <p>[Ganti dengan alamat lengkap CV. Mentari Sinar Terang] &bull; Telp/WA: 085258736839</p>
        </div>
        <div style="text-align:right;font-size:0.78rem;color:#475569">
          <strong>Kode Ref:</strong> ${escapeHtml(order.kode_referensi)}<br>
          <strong>Tanggal:</strong> ${escapeHtml(formatTanggalPanjang(order.created_at))}
        </div>
      </div>

      ${draftNotice}

      <div class="doc-title-block">
        <h4>${docTitle}</h4>
        <p>Nomor: ${escapeHtml(docNumber)}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td>Instansi / Sekolah</td><td>: <strong>${escapeHtml(order.instansi)}</strong></td></tr>
        <tr><td>Alamat Pengiriman</td><td>: ${escapeHtml(order.alamat)}</td></tr>
        <tr><td>Sumber Dana</td><td>: ${escapeHtml(order.sumber_dana)}</td></tr>
        <tr><td>Pengiriman</td><td>: ${escapeHtml(order.kurir)}</td></tr>
        <tr><td>Estimasi Lama Pekerjaan</td><td>: ${escapeHtml(order.lama_pekerjaan)}</td></tr>
      </table>

      ${introParagraph}

      <table class="doc-items-table">
        <thead>
          <tr>
            <th class="text-center" style="width:42px">No</th>
            <th>Uraian Barang</th>
            <th class="text-center" style="width:110px">Volume</th>
            <th class="text-right" style="width:140px">Harga Satuan</th>
            <th class="text-right" style="width:150px">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
          <tr>
            <th colspan="4" class="text-right">${order.has_agreed_price ? "TOTAL HARGA DISEPAKATI" : "TOTAL PESANAN"}</th>
            <th class="text-right">${escapeHtml(formatRupiah(order.total_harga))}</th>
          </tr>
        </tbody>
      </table>

      ${closingParagraph}

      <div class="doc-sign-grid">
        <div>
          <p>${isBast ? "PIHAK KEDUA (Penerima)," : "Pemesan / Instansi,"}</p>
          <div class="doc-sign-space"></div>
          <p class="doc-sign-name">( .............................. )</p>
          <p>${escapeHtml(order.instansi)}</p>
        </div>
        <div>
          <p>${isBast ? "PIHAK PERTAMA (Penyedia)," : "Penyedia,"}</p>
          <div class="doc-sign-space"></div>
          <p class="doc-sign-name">CV. Mentari Sinar Terang</p>
          <p>Telp/WA: 085258736839</p>
        </div>
      </div>
    `;
  }

  openModal("printModal");
}

// === KONFIRMASI PESANAN DITERIMA ===
async function confirmOrderReceived(
  order: Order,
  triggerBtn: HTMLButtonElement | null
): Promise<void> {
  const ok = window.confirm(
    `Konfirmasi bahwa pesanan ${order.kode_referensi} sudah diterima dengan baik? Status akan berubah menjadi "Selesai".`
  );
  if (!ok) return;

  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = "Memproses...";
  }

  if (order.source === "local") {
    try {
      const parsed: unknown = JSON.parse(
        localStorage.getItem(LOCAL_ORDERS_KEY) || "[]"
      );
      const updated = Array.isArray(parsed)
        ? parsed.map((row: unknown) =>
            isRecord(row) && row.kode_referensi === order.kode_referensi
              ? {
                  ...row,
                  status: "Selesai",
                  updated_at: new Date().toISOString(),
                }
              : row
          )
        : [];
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(updated));
      order.status = "Selesai";
      order.updated_at = new Date().toISOString();
      updateTabCounts();
      renderOrders();
      showToast(`Pesanan ${order.kode_referensi} ditandai Selesai.`);
    } catch {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = "Konfirmasi Diterima";
      }
      showFeedback("Gagal memperbarui pesanan lokal.", "error");
    }
    return;
  }

  if (!currentUser || !order.id) {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = "Konfirmasi Diterima";
    }
    showFeedback("ID pesanan atau sesi login tidak valid.", "error");
    return;
  }

  try {
    const { data, error } = await supabase
      .from("pesanan")
      .update({ status: "Selesai", updated_at: new Date().toISOString() })
      .eq("id", order.id)
      .eq("user_id", currentUser.id)
      .select("id, status, updated_at")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Akses update ditolak oleh aturan RLS.");
    }

    order.status = data.status;
    order.updated_at =
      typeof data.updated_at === "string" && data.updated_at
        ? data.updated_at
        : new Date().toISOString();
    updateTabCounts();
    renderOrders();
    showToast(`Pesanan ${order.kode_referensi} berhasil ditandai Selesai.`);
  } catch (err: unknown) {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = "Konfirmasi Diterima";
    }
    showFeedback(
      `Gagal memperbarui status pesanan: ${escapeHtml(getErrorMessage(err) || "Terjadi kesalahan")}. Pastikan policy RLS mengizinkan pelanggan mengubah pesanan berstatus <strong>Dikirim</strong> menjadi <strong>Selesai</strong>.`,
      "error"
    );
  }
}

// === EVENT LISTENERS ===
function bindEvents(): void {
  // Pencarian kembali ke katalog
  document
    .getElementById("navSearchForm")
    ?.addEventListener("submit", (e: SubmitEvent) => {
      e.preventDefault();
      const q = getInput("navSearchInput")?.value.trim() || "";
      window.location.href = q
        ? `index.html?q=${encodeURIComponent(q)}#katalog`
        : "index.html#katalog";
    });

  // Tab filter status
  statusTabsEl?.addEventListener("click", (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const tab = e.target.closest<HTMLElement>(".tab-pill");
    if (!tab) return;
    activeStatus = tab.dataset.status || "Semua";
    statusTabsEl.querySelectorAll<HTMLElement>(".tab-pill").forEach((el) => {
      const isActive = el === tab;
      el.classList.toggle("is-active", isActive);
      el.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    renderOrders();
  });

  // Reset filter dari empty state
  btnResetStatusEl?.addEventListener("click", () => {
    activeStatus = "Semua";
    statusTabsEl?.querySelectorAll<HTMLElement>(".tab-pill").forEach((el) => {
      const isActive = el.dataset.status === "Semua";
      el.classList.toggle("is-active", isActive);
      el.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    renderOrders();
  });

  // Delegasi tombol pada kartu pesanan
  ordersListEl?.addEventListener("click", (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const actionBtn = e.target.closest<HTMLElement>("[data-action]");
    if (!actionBtn) return;
    const card = actionBtn.closest<HTMLElement>("[data-order-key]");
    if (!card) return;
    const order = allOrders.find((o) => o.key === card.dataset.orderKey);
    if (!order) return;

    const action = actionBtn.dataset.action;
    if (action === "detail") {
      openDetailModal(order);
    } else if (action === "print-sp") {
      openPrintModal(order, "sp");
    } else if (action === "print-bast") {
      openPrintModal(order, "bast");
    } else if (action === "confirm") {
      confirmOrderReceived(
        order,
        actionBtn instanceof HTMLButtonElement ? actionBtn : null
      );
    }
  });

  // Tombol cetak di dalam modal
  document.getElementById("btnTriggerPrint")?.addEventListener("click", () => {
    document.body.classList.add("is-printing-doc");
    const cleanup = (): void => {
      document.body.classList.remove("is-printing-doc");
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 1000);
  });

  // Tutup modal
  document
    .querySelectorAll<HTMLElement>("[data-close-modal]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.closeModal;
        if (targetId) closeModal(targetId);
      });
    });

  document
    .querySelectorAll<HTMLElement>(".modal-backdrop")
    .forEach((backdrop) => {
      backdrop.addEventListener("click", (e: MouseEvent) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

  document.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    document
      .querySelectorAll<HTMLElement>(".modal-backdrop:not([hidden])")
      .forEach((m) => closeModal(m.id));
  });
}

// === INISIALISASI ===
document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  updateCartBadge();
  const ok = await ensureAuthenticated();
  if (!ok) return;
  await loadOrders();
});