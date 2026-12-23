import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

// === KONFIGURASI ===
const LOCAL_ORDERS_KEY = "mst_orders_v1";
const ALL_STATUSES = [
  "Menunggu",
  "Negosiasi",
  "Diproses",
  "Dikirim",
  "Selesai",
  "Ditolak",
] as const;

const STATUS_CLASS_MAP = {
  Menunggu: "status-menunggu",
  Negosiasi: "status-negosiasi",
  Diproses: "status-diproses",
  Dikirim: "status-dikirim",
  Selesai: "status-selesai",
  Ditolak: "status-ditolak",
} as const;

const VIEW_META = {
  overview: {
    title: "Ringkasan Dashboard",
    searchPlaceholder: "Cari kode ref atau instansi...",
  },
  orders: {
    title: "Kelola Pesanan & Negosiasi",
    searchPlaceholder: "Cari kode ref atau instansi...",
  },
  catalog: {
    title: "Kelola Katalog Produk",
    searchPlaceholder: "Cari nama produk atau kategori...",
  },
  customers: {
    title: "Data Pelanggan",
    searchPlaceholder: "Cari nama atau email pelanggan...",
  },
} as const;

type ViewName = keyof typeof VIEW_META;
type FeedbackType = "info" | "error" | "success";
type OrderSource = "supabase" | "local";
type FieldElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

interface Profile {
  id: string;
  email?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  updated_at?: string | null;
}

interface OrderItem {
  id: string | null;
  nama: string;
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
  buyer_name: string;
  buyer_email: string;
  alamat: string;
  kurir: string;
  lama_pekerjaan: string;
  sumber_dana: string;
  catatan: string;
  status: string;
  total_harga: number;
  has_nego_item: boolean;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

// === STATE ===
let currentAdmin: User | null = null;
let activeView: ViewName = "orders";
let activeOrderStatus = "Semua";
let activeFundFilter = "Semua";
let activeCatalogCategory = "Semua";
let searchQuery = "";

let orders: Order[] = [];
let catalogItems: Record<string, unknown>[] = [];
let customers: Profile[] = [];
let profilesById = new Map<string, Profile>();

let activeOrderForModal: Order | null = null;
let toastTimer: number | undefined;

// === HELPER AMBIL ELEMEN ===
function isFieldElement(el: Element | null): el is FieldElement {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement
  );
}

function getInput(id: string): HTMLInputElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

function getButton(id: string): HTMLButtonElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLButtonElement ? el : null;
}

function getFieldValue(id: string): string {
  const el = document.getElementById(id);
  return isFieldElement(el) ? el.value : "";
}

function setFieldValue(id: string, value: string): void {
  const el = document.getElementById(id);
  if (isFieldElement(el)) {
    el.value = value;
  }
}

// === ELEMEN ===
const authCheckingView = document.getElementById("authCheckingView");
const accessDeniedView = document.getElementById("accessDeniedView");
const deniedMessage = document.getElementById("deniedMessage");
const adminShell = document.getElementById("adminShell");
const pageFeedback = document.getElementById("pageFeedback");
const pageTitleEl = document.getElementById("pageTitle");
const globalSearchInput = getInput("globalSearchInput");

const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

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

function isViewName(value: string): value is ViewName {
  return Object.hasOwn(VIEW_META, value);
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

function getSafeImageUrl(url: unknown): string {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("assets/")
  ) {
    return trimmed;
  }
  return "";
}

function formatRupiah(amount: unknown): string {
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
  if (!pageFeedback) return;
  pageFeedback.innerHTML = htmlMessage;
  pageFeedback.className = `feedback-banner is-${type}`;
  pageFeedback.hidden = false;
}

function clearFeedback(): void {
  if (!pageFeedback) return;
  pageFeedback.innerHTML = "";
  pageFeedback.hidden = true;
}

function getStatusClass(status: string): string {
  return isKnownStatus(status) ? STATUS_CLASS_MAP[status] : "status-menunggu";
}

function matchesFundFilter(orderFund: string, filterValue: string): boolean {
  if (filterValue === "Semua") return true;
  const f = orderFund.toLowerCase();
  const target = filterValue.toLowerCase();
  if (f === target) return true;
  if (target.includes("apbd") && f.includes("apbd")) return true;
  if (
    target.includes("mandiri") &&
    (f.includes("mandiri") || f.includes("swasta"))
  ) {
    return true;
  }
  return false;
}

function getEffectiveUnitPrice(item: OrderItem): number {
  const s = item.status_nego.toLowerCase();
  if (s === "disetujui") {
    return item.harga_tawar_admin || item.harga_nego || item.harga_satuan;
  }
  return item.harga_satuan;
}

function openModal(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = true;
  if (!document.querySelector(".modal-backdrop:not([hidden])")) {
    document.body.style.overflow = "";
  }
}

function closeMobileSidebar(): void {
  sidebar?.classList.remove("is-open");
  if (sidebarBackdrop) sidebarBackdrop.hidden = true;
}

// === AUTENTIKASI & ROLE ADMIN ===
async function ensureAdminAccess(): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      window.location.replace("login.html?next=admin");
      return false;
    }

    const user = data.user;
    if (user.app_metadata?.role !== "admin") {
      if (authCheckingView) authCheckingView.hidden = true;
      if (accessDeniedView) accessDeniedView.hidden = false;
      if (deniedMessage) {
        deniedMessage.textContent = `Akun ${user.email || ""} belum memiliki peran admin (app_metadata.role = 'admin').`;
      }
      return false;
    }

    currentAdmin = user;
    if (authCheckingView) authCheckingView.hidden = true;
    if (accessDeniedView) accessDeniedView.hidden = true;
    if (adminShell) adminShell.hidden = false;

    const badgeName = document.getElementById("adminBadgeName");
    if (badgeName) {
      badgeName.textContent = "Admin CV. MST";
      badgeName.title = user.email || "Admin";
    }
    return true;
  } catch {
    if (authCheckingView) authCheckingView.hidden = true;
    if (accessDeniedView) accessDeniedView.hidden = false;
    if (deniedMessage) {
      deniedMessage.textContent =
        "Gagal memverifikasi sesi login. Coba muat ulang halaman.";
    }
    return false;
  }
}

async function handleSignOut(): Promise<void> {
  await supabase.auth.signOut();
  window.location.replace("login.html");
}

// === NORMALISASI DATA ===
function normalizeItem(raw: Record<string, unknown>): OrderItem {
  return {
    id:
      typeof raw.id === "string" || typeof raw.id === "number"
        ? String(raw.id)
        : null,
    nama: String(raw.nama_produk_snapshot || raw.nama || "Produk Pengadaan"),
    satuan: String(raw.satuan || "unit"),
    harga_satuan: Math.max(
      0,
      Number(raw.harga_satuan ?? raw.harga ?? 0) || 0
    ),
    jumlah: Math.max(1, Number(raw.jumlah ?? raw.qty ?? 1) || 1),
    harga_nego: raw.harga_nego ? Number(raw.harga_nego) || null : null,
    harga_tawar_admin: raw.harga_tawar_admin
      ? Number(raw.harga_tawar_admin) || null
      : null,
    status_nego: String(
      raw.status_nego || (raw.harga_nego ? "Diajukan" : "Tidak Ada")
    ),
    catatan_nego: String(raw.catatan_nego || ""),
    balasan_admin: String(raw.balasan_admin || ""),
  };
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

  const hasAgreed = items.some(
    (it) => it.status_nego.toLowerCase() === "disetujui"
  );
  const computedTotal = items.reduce(
    (sum, it) => sum + getEffectiveUnitPrice(it) * it.jumlah,
    0
  );
  const totalHarga = hasAgreed
    ? computedTotal
    : Number(raw.total_harga) || computedTotal;

  const profile =
    typeof raw.user_id === "string" ? profilesById.get(raw.user_id) : undefined;
  const buyerName = profile?.full_name || profile?.email || "Pelanggan";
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
    buyer_name: buyerName,
    buyer_email: profile?.email || "",
    alamat: String(raw.alamat || "—"),
    kurir: String(raw.kurir || "Kurir Toko"),
    lama_pekerjaan: String(raw.lama_pekerjaan || "—"),
    sumber_dana: String(raw.sumber_dana || "Dana Mandiri / Swasta"),
    catatan: String(raw.catatan || ""),
    status: String(raw.status || "Menunggu"),
    total_harga: totalHarga,
    has_nego_item: items.some((it) => Number(it.harga_nego) > 0),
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
    return parsed.filter(isRecord).map((row) => normalizeOrder(row, "local"));
  } catch {
    return [];
  }
}

function readLocalOrdersRaw(): unknown[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(LOCAL_ORDERS_KEY) || "[]"
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalOrdersRaw(list: unknown[]): void {
  localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(list));
}

// === AMBIL DATA DARI SUPABASE ===
async function loadAllData(): Promise<void> {
  clearFeedback();
  const warnings: string[] = [];

  // 1. Muat profiles dulu agar nama pemesan bisa dipasang ke tabel pesanan
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url, updated_at")
      .order("updated_at", { ascending: false });

    if (error) {
      warnings.push(`profiles (${error.message})`);
      customers = [];
      profilesById = new Map();
    } else {
      customers = Array.isArray(data) ? data : [];
      profilesById = new Map(customers.map((p) => [p.id, p]));
    }
  } catch (err: unknown) {
    warnings.push(`profiles (${getErrorMessage(err)})`);
  }

  // 2. Muat pesanan + pesanan_item
  let sbOrders: Order[] = [];
  try {
    const { data, error } = await supabase
      .from("pesanan")
      .select("*, pesanan_item(*)")
      .order("created_at", { ascending: false });

    if (error) {
      warnings.push(`pesanan (${error.message})`);
    } else if (Array.isArray(data)) {
      sbOrders = data.map((row) => normalizeOrder(row, "supabase"));
    }
  } catch (err: unknown) {
    warnings.push(`pesanan (${getErrorMessage(err)})`);
  }

  // Gabungkan fallback lokal bila ada pesanan yang belum masuk ke Supabase
  const sbRefs = new Set(sbOrders.map((o) => o.kode_referensi));
  const localOnly = readLocalOrders().filter(
    (o) => !sbRefs.has(o.kode_referensi)
  );
  orders = [...sbOrders, ...localOnly].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  // 3. Muat katalog
  try {
    const { data, error } = await supabase
      .from("katalog")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      warnings.push(`katalog (${error.message})`);
      catalogItems = [];
    } else {
      catalogItems = Array.isArray(data) ? data : [];
    }
  } catch (err: unknown) {
    warnings.push(`katalog (${getErrorMessage(err)})`);
  }

  if (warnings.length > 0) {
    showFeedback(
      `Beberapa tabel Supabase belum terbaca: ${escapeHtml(warnings.join("; "))}. Pastikan <code>schema.sql</code> sudah dijalankan dan kebijakan RLS admin aktif.`,
      "info"
    );
  }

  renderAll();
}

// === RENDER KPI & SEMUA VIEW ===
function renderAll(): void {
  renderKpis();
  renderOrdersTable();
  renderOverview();
  renderCatalogTable();
  renderCustomersTable();
}

function renderKpis(): void {
  const totalOrders = orders.length;
  const needAction = orders.filter(
    (o) => o.status === "Menunggu" || o.status === "Negosiasi"
  ).length;
  const completed = orders.filter((o) => o.status === "Selesai").length;
  const totalProducts = catalogItems.length;

  const kpiTotalOrders = document.getElementById("kpiTotalOrders");
  const kpiNeedAction = document.getElementById("kpiNeedAction");
  const kpiCompletedOrders = document.getElementById("kpiCompletedOrders");
  const kpiTotalProducts = document.getElementById("kpiTotalProducts");

  if (kpiTotalOrders) kpiTotalOrders.textContent = String(totalOrders);
  if (kpiNeedAction) kpiNeedAction.textContent = String(needAction);
  if (kpiCompletedOrders) kpiCompletedOrders.textContent = String(completed);
  if (kpiTotalProducts) kpiTotalProducts.textContent = String(totalProducts);
}

function getFilteredOrders(): Order[] {
  const q =
    activeView === "orders" || activeView === "overview"
      ? searchQuery.trim().toLowerCase()
      : "";
  return orders.filter((o) => {
    const matchStatus =
      activeOrderStatus === "Semua" || o.status === activeOrderStatus;
    const matchFund = matchesFundFilter(o.sumber_dana, activeFundFilter);
    const matchSearch =
      !q ||
      o.kode_referensi.toLowerCase().includes(q) ||
      o.instansi.toLowerCase().includes(q) ||
      o.buyer_name.toLowerCase().includes(q) ||
      o.items.some((it) => it.nama.toLowerCase().includes(q));
    return matchStatus && matchFund && matchSearch;
  });
}

function renderOrdersTable(): void {
  const tbody = document.getElementById("ordersTableBody");
  const empty = document.getElementById("ordersEmpty");
  const countLabel = document.getElementById("ordersCountLabel");
  if (!tbody || !empty || !countLabel) return;

  const list = getFilteredOrders();
  countLabel.textContent = `${list.length} pesanan ditampilkan`;

  if (list.length === 0) {
    tbody.innerHTML = "";
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  tbody.innerHTML = list
    .map((o) => {
      const first = o.items[0];
      const productText = first
        ? `${first.nama} (${first.jumlah} ${first.satuan})${o.items.length > 1 ? ` +${o.items.length - 1}` : ""}`
        : "—";
      const localBadge =
        o.source === "local" ? `<span class="source-tag">Lokal</span>` : "";
      const negoBtn =
        o.status === "Negosiasi" || o.has_nego_item
          ? `<button type="button" class="btn-amber btn-sm" data-action="nego">Tanggapi Nego</button>`
          : "";

      return `
        <tr data-order-key="${escapeHtml(o.key)}">
          <td>
            <button type="button" class="btn-ref-link" data-action="detail">${escapeHtml(o.kode_referensi)}</button>
            ${localBadge}
          </td>
          <td>
            <div class="cell-primary">${escapeHtml(o.instansi)}</div>
            <div class="cell-sub">${escapeHtml(o.buyer_name)}</div>
          </td>
          <td>${escapeHtml(productText)}</td>
          <td class="cell-primary">${escapeHtml(formatRupiah(o.total_harga))}</td>
          <td>${escapeHtml(o.sumber_dana)}</td>
          <td><span class="status-pill ${escapeHtml(getStatusClass(o.status))}">${escapeHtml(o.status)}</span></td>
          <td class="col-actions">
            <div class="row-actions">
              ${negoBtn}
              <button type="button" class="btn-outline btn-sm" data-action="status">Ubah Status</button>
              <button type="button" class="btn-icon-danger" data-action="delete" aria-label="Hapus ${escapeHtml(o.kode_referensi)}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderOverview(): void {
  const barsEl = document.getElementById("overviewStatusBars");
  const recentBody = document.getElementById("overviewRecentBody");
  const recentEmpty = document.getElementById("overviewRecentEmpty");
  if (!barsEl || !recentBody || !recentEmpty) return;

  const total = Math.max(1, orders.length);
  barsEl.innerHTML = ALL_STATUSES.map((st) => {
    const count = orders.filter((o) => o.status === st).length;
    const pct = orders.length === 0 ? 0 : Math.round((count / total) * 100);
    return `
      <div class="breakdown-row">
        <span>${escapeHtml(st)}</span>
        <div class="breakdown-track"><div class="breakdown-fill" style="width:${pct}%"></div></div>
        <span class="breakdown-count">${count}</span>
      </div>
    `;
  }).join("");

  const recent = orders.slice(0, 5);
  if (recent.length === 0) {
    recentBody.innerHTML = "";
    recentEmpty.hidden = false;
    return;
  }

  recentEmpty.hidden = true;
  recentBody.innerHTML = recent
    .map(
      (o) => `
      <tr data-order-key="${escapeHtml(o.key)}">
        <td><button type="button" class="btn-ref-link" data-action="detail">${escapeHtml(o.kode_referensi)}</button></td>
        <td>
          <div class="cell-primary">${escapeHtml(o.instansi)}</div>
          <div class="cell-sub">${escapeHtml(o.buyer_name)}</div>
        </td>
        <td class="cell-primary">${escapeHtml(formatRupiah(o.total_harga))}</td>
        <td>${escapeHtml(o.sumber_dana)}</td>
        <td><span class="status-pill ${escapeHtml(getStatusClass(o.status))}">${escapeHtml(o.status)}</span></td>
      </tr>
    `
    )
    .join("");
}

function renderCatalogTable(): void {
  const tbody = document.getElementById("catalogTableBody");
  const empty = document.getElementById("catalogEmpty");
  const countLabel = document.getElementById("catalogCountLabel");
  if (!tbody || !empty || !countLabel) return;

  const q = activeView === "catalog" ? searchQuery.trim().toLowerCase() : "";
  const list = catalogItems.filter((p) => {
    const matchCat =
      activeCatalogCategory === "Semua" || p.kategori === activeCatalogCategory;
    const matchSearch =
      !q ||
      String(p.nama ?? "").toLowerCase().includes(q) ||
      String(p.kategori ?? "").toLowerCase().includes(q) ||
      String(p.deskripsi ?? "").toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  countLabel.textContent = `${list.length} produk terdaftar`;

  if (list.length === 0) {
    tbody.innerHTML = "";
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  tbody.innerHTML = list
    .map((p) => {
      const safeFoto = getSafeImageUrl(p.foto_url || p.gambar_url);
      const thumbHtml = safeFoto
        ? `<img src="${escapeHtml(safeFoto)}" alt="${escapeHtml(p.nama)}">`
        : `<span>IMG</span>`;
      const isPreorder = String(p.status ?? "").toLowerCase().includes("pre");
      const statusBadge = isPreorder
        ? `<span class="status-pill status-negosiasi">Preorder</span>`
        : `<span class="status-pill status-selesai">Tersedia</span>`;
      const umkmBadge = Boolean(p.umkm)
        ? `<span class="badge-umkm">UMKM</span>`
        : "";
      const oldPrice =
        p.harga_diskon && Number(p.harga_diskon) > Number(p.harga)
          ? `<div class="cell-sub"><del>${escapeHtml(formatRupiah(p.harga_diskon))}</del></div>`
          : "";

      return `
        <tr data-product-id="${escapeHtml(p.id)}">
          <td>
            <div class="prod-cell">
              <div class="prod-thumb">${thumbHtml}</div>
              <div>
                <div class="cell-primary">${escapeHtml(p.nama)}</div>
                <div class="cell-sub">${escapeHtml(p.kondisi || "Baru")} &bull; ${escapeHtml(p.pajak || "PPN Opsional")}</div>
              </div>
            </div>
          </td>
          <td>${escapeHtml(p.kategori)}</td>
          <td>
            <div class="cell-primary">${escapeHtml(formatRupiah(p.harga))}</div>
            ${oldPrice}
          </td>
          <td>
            <div class="cell-primary">Stok: ${escapeHtml(p.stok ?? 0)}</div>
            <div class="cell-sub">Min. order: ${escapeHtml(p.min_order ?? 1)} ${escapeHtml(p.satuan || "unit")}</div>
          </td>
          <td>${statusBadge}${umkmBadge}</td>
          <td class="col-actions">
            <div class="row-actions">
              <button type="button" class="btn-outline btn-sm" data-prod-action="edit">Edit</button>
              <button type="button" class="btn-icon-danger" data-prod-action="delete" aria-label="Hapus ${escapeHtml(p.nama)}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderCustomersTable(): void {
  const tbody = document.getElementById("customersTableBody");
  const empty = document.getElementById("customersEmpty");
  const countLabel = document.getElementById("customersCountLabel");
  if (!tbody || !empty || !countLabel) return;

  const q = activeView === "customers" ? searchQuery.trim().toLowerCase() : "";
  const list = customers.filter((c) => {
    if (!q) return true;
    return (
      String(c.full_name || "").toLowerCase().includes(q) ||
      String(c.email || "").toLowerCase().includes(q) ||
      String(c.id || "").toLowerCase().includes(q)
    );
  });

  countLabel.textContent = `${list.length} pelanggan`;

  if (list.length === 0) {
    tbody.innerHTML = "";
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  tbody.innerHTML = list
    .map(
      (c) => `
      <tr>
        <td class="cell-primary">${escapeHtml(c.full_name || "—")}</td>
        <td>${escapeHtml(c.email || "—")}</td>
        <td>${escapeHtml(formatTanggal(c.updated_at))}</td>
        <td class="cell-sub"><code>${escapeHtml(String(c.id || "").slice(0, 8))}...</code></td>
      </tr>
    `
    )
    .join("");
}

// === PERPINDAHAN VIEW ===
function switchView(viewName: string): void {
  if (!isViewName(viewName)) return;
  activeView = viewName;

  const viewOverview = document.getElementById("viewOverview");
  const viewOrders = document.getElementById("viewOrders");
  const viewCatalog = document.getElementById("viewCatalog");
  const viewCustomers = document.getElementById("viewCustomers");

  if (viewOverview) viewOverview.hidden = viewName !== "overview";
  if (viewOrders) viewOrders.hidden = viewName !== "orders";
  if (viewCatalog) viewCatalog.hidden = viewName !== "catalog";
  if (viewCustomers) viewCustomers.hidden = viewName !== "customers";

  document.querySelectorAll<HTMLElement>("#sidebarNav .nav-item").forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  if (pageTitleEl) pageTitleEl.textContent = VIEW_META[viewName].title;
  if (globalSearchInput) {
    globalSearchInput.placeholder = VIEW_META[viewName].searchPlaceholder;
  }
  closeMobileSidebar();
  renderAll();
}

// === MODAL DETAIL, STATUS, NEGOSIASI ===
function openOrderDetail(order: Order): void {
  const titleEl = document.getElementById("detailModalTitle");
  const badge = document.getElementById("detailStatusBadge");
  const bodyEl = document.getElementById("detailModalBody");

  if (titleEl) titleEl.textContent = order.kode_referensi;
  if (badge) {
    badge.textContent = order.status;
    badge.className = `status-pill ${getStatusClass(order.status)}`;
  }

  const rows = order.items
    .map((it) => {
      const unit = getEffectiveUnitPrice(it);
      const sub = unit * it.jumlah;
      const negoInfo = it.harga_nego
        ? `<div class="cell-sub">Usulan nego: ${escapeHtml(formatRupiah(it.harga_nego))} (${escapeHtml(it.status_nego)})</div>`
        : "";
      const adminReply =
        it.balasan_admin || it.harga_tawar_admin
          ? `<div class="cell-sub">Admin: ${it.harga_tawar_admin ? `${escapeHtml(formatRupiah(it.harga_tawar_admin))} — ` : ""}${escapeHtml(it.balasan_admin || "")}</div>`
          : "";
      return `
        <tr>
          <td><div class="cell-primary">${escapeHtml(it.nama)}</div>${negoInfo}${adminReply}</td>
          <td>${escapeHtml(it.jumlah)} ${escapeHtml(it.satuan)}</td>
          <td>${escapeHtml(formatRupiah(unit))}</td>
          <td class="col-actions cell-primary">${escapeHtml(formatRupiah(sub))}</td>
        </tr>
      `;
    })
    .join("");

  if (bodyEl) {
    bodyEl.innerHTML = `
      <dl class="detail-info-grid">
        <div><dt>Instansi / Sekolah</dt><dd>${escapeHtml(order.instansi)}</dd></div>
        <div><dt>Pemesan</dt><dd>${escapeHtml(order.buyer_name)}${order.buyer_email ? ` (${escapeHtml(order.buyer_email)})` : ""}</dd></div>
        <div><dt>Sumber Dana</dt><dd>${escapeHtml(order.sumber_dana)}</dd></div>
        <div><dt>Pengiriman &amp; Estimasi</dt><dd>${escapeHtml(order.kurir)} &bull; ${escapeHtml(order.lama_pekerjaan)}</dd></div>
        <div><dt>Alamat Pengiriman</dt><dd>${escapeHtml(order.alamat)}</dd></div>
        <div><dt>Catatan</dt><dd>${escapeHtml(order.catatan || "—")}</dd></div>
      </dl>
      <div class="table-scroll">
        <table class="data-table" style="min-width:0">
          <thead><tr><th>Produk</th><th>Qty</th><th>Harga</th><th class="col-actions">Subtotal</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="detail-total-bar">
        <span>Total Pesanan</span>
        <span>${escapeHtml(formatRupiah(order.total_harga))}</span>
      </div>
    `;
  }

  openModal("detailModal");
}

function openStatusModal(order: Order): void {
  activeOrderForModal = order;
  const refEl = document.getElementById("statusOrderRef");
  if (refEl) {
    refEl.textContent = `${order.kode_referensi} — ${order.instansi}`;
  }
  setFieldValue("statusSelect", order.status);
  openModal("statusModal");
}

async function handleSaveStatus(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  const targetOrder = activeOrderForModal;
  if (!targetOrder) return;

  const newStatus = getFieldValue("statusSelect");
  const saveBtn = getButton("statusSaveBtn");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Menyimpan...";
  }

  try {
    if (targetOrder.source === "local") {
      const localList = readLocalOrdersRaw();
      const updated = localList.map((row) =>
        isRecord(row) && row.kode_referensi === targetOrder.kode_referensi
          ? { ...row, status: newStatus, updated_at: new Date().toISOString() }
          : row
      );
      saveLocalOrdersRaw(updated);
    } else {
      if (!targetOrder.id) throw new Error("ID pesanan tidak valid.");
      const { error } = await supabase
        .from("pesanan")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", targetOrder.id);
      if (error) throw error;
    }

    targetOrder.status = newStatus;
    closeModal("statusModal");
    renderAll();
    showToast(`Status ${targetOrder.kode_referensi} diubah ke "${newStatus}".`);
  } catch (err: unknown) {
    showFeedback(
      `Gagal mengubah status: ${escapeHtml(getErrorMessage(err) || "Periksa RLS admin.")}`,
      "error"
    );
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Simpan Status";
    }
  }
}

function openNegoModal(order: Order): void {
  activeOrderForModal = order;
  const refEl = document.getElementById("negoOrderRef");
  if (refEl) {
    refEl.textContent = `${order.kode_referensi} — ${order.instansi}`;
  }
  setFieldValue(
    "negoOrderStatusSelect",
    order.status === "Negosiasi" ? "Negosiasi" : "Diproses"
  );

  const targetItems = order.items.filter((it) => Number(it.harga_nego) > 0);
  const displayItems = targetItems.length > 0 ? targetItems : order.items;
  const container = document.getElementById("negoItemsContainer");

  if (container) {
    container.innerHTML = displayItems
      .map((it, idx) => {
        const buyerNote = it.catatan_nego
          ? `<div class="buyer-note">Catatan pembeli: ${escapeHtml(it.catatan_nego)}</div>`
          : "";
        const defaultCounter =
          it.harga_tawar_admin || it.harga_nego || it.harga_satuan;
        return `
          <div class="nego-item-card" data-item-index="${order.items.indexOf(it)}" data-item-id="${escapeHtml(it.id || "")}">
            <div class="nego-item-head">
              <strong>${idx + 1}. ${escapeHtml(it.nama)}</strong>
              <span>Harga katalog: ${escapeHtml(formatRupiah(it.harga_satuan))} &bull; Qty: ${escapeHtml(it.jumlah)} ${escapeHtml(it.satuan)}${it.harga_nego ? ` &bull; Tawaran pembeli: ${escapeHtml(formatRupiah(it.harga_nego))}` : ""}</span>
            </div>
            ${buyerNote}
            <div class="form-row-2">
              <div class="form-field">
                <label>Keputusan Negosiasi</label>
                <select data-nego-field="status_nego">
                  <option value="Disetujui" ${it.status_nego === "Disetujui" ? "selected" : ""}>Setujui Nego</option>
                  <option value="Tawar Balik" ${it.status_nego === "Tawar Balik" || it.status_nego === "Diajukan" ? "selected" : ""}>Tawar Balik</option>
                  <option value="Ditolak" ${it.status_nego === "Ditolak" ? "selected" : ""}>Tolak Nego</option>
                </select>
              </div>
              <div class="form-field">
                <label>Harga Disepakati / Tawaran Admin (Rp)</label>
                <input type="number" min="1" step="500" data-nego-field="harga_tawar_admin" value="${escapeHtml(defaultCounter)}">
              </div>
            </div>
            <div class="form-field">
              <label>Pesan / Balasan ke Pembeli</label>
              <input type="text" data-nego-field="balasan_admin" value="${escapeHtml(it.balasan_admin)}" placeholder="Contoh: Harga khusus siap diproses termasuk pengiriman.">
            </div>
          </div>
        `;
      })
      .join("");
  }

  openModal("negoModal");
}

async function handleSaveNego(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  const targetOrder = activeOrderForModal;
  if (!targetOrder) return;

  const saveBtn = getButton("negoSaveBtn");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Menyimpan...";
  }

  const nextOrderStatus = getFieldValue("negoOrderStatusSelect");
  const itemCards = Array.from(
    document.querySelectorAll<HTMLElement>("#negoItemsContainer .nego-item-card")
  );

  try {
    // Terapkan hasil tanggapan ke item pesanan
    itemCards.forEach((card) => {
      const rawIdx = card.dataset.itemIndex;
      if (rawIdx === undefined || rawIdx === "") return;
      const idx = Number(rawIdx);
      const item = targetOrder.items[idx];
      if (!item) return;

      const decisionEl = card.querySelector<HTMLSelectElement>(
        '[data-nego-field="status_nego"]'
      );
      const offerPriceEl = card.querySelector<HTMLInputElement>(
        '[data-nego-field="harga_tawar_admin"]'
      );
      const replyTextEl = card.querySelector<
        HTMLInputElement | HTMLTextAreaElement
      >('[data-nego-field="balasan_admin"]');

      const decision = decisionEl?.value ?? item.status_nego;
      const offerPrice = Number(offerPriceEl?.value) || null;
      const replyText = replyTextEl?.value.trim() ?? "";

      item.status_nego = decision;
      item.harga_tawar_admin = decision === "Ditolak" ? null : offerPrice;
      item.balasan_admin = replyText;
    });

    const newTotal = targetOrder.items.reduce(
      (sum, it) => sum + getEffectiveUnitPrice(it) * it.jumlah,
      0
    );

    if (targetOrder.source === "local") {
      const localList = readLocalOrdersRaw();
      const updated = localList.map((row) =>
        isRecord(row) && row.kode_referensi === targetOrder.kode_referensi
          ? {
              ...row,
              status: nextOrderStatus,
              total_harga: newTotal,
              items: targetOrder.items,
              updated_at: new Date().toISOString(),
            }
          : row
      );
      saveLocalOrdersRaw(updated);
    } else {
      if (!targetOrder.id) throw new Error("ID pesanan tidak valid.");

      for (const card of itemCards) {
        const rawIdx = card.dataset.itemIndex;
        if (rawIdx === undefined || rawIdx === "") continue;
        const idx = Number(rawIdx);
        const item = targetOrder.items[idx];
        if (!item || !item.id) continue;

        const { error: itemErr } = await supabase
          .from("pesanan_item")
          .update({
            status_nego: item.status_nego,
            harga_tawar_admin: item.harga_tawar_admin,
            balasan_admin: item.balasan_admin || null,
          })
          .eq("id", item.id);

        if (itemErr) throw itemErr;
      }

      const { error: ordErr } = await supabase
        .from("pesanan")
        .update({
          status: nextOrderStatus,
          total_harga: newTotal,
          updated_at: new Date().toISOString(),
        })
        .eq("id", targetOrder.id);

      if (ordErr) throw ordErr;
    }

    targetOrder.status = nextOrderStatus;
    targetOrder.total_harga = newTotal;
    closeModal("negoModal");
    renderAll();
    showToast(
      `Tanggapan negosiasi ${targetOrder.kode_referensi} tersimpan.`
    );
  } catch (err: unknown) {
    showFeedback(
      `Gagal menyimpan negosiasi: ${escapeHtml(getErrorMessage(err) || "Pastikan kolom harga_tawar_admin & balasan_admin sudah ada di pesanan_item.")}`,
      "error"
    );
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Simpan Tanggapan Nego";
    }
  }
}

async function handleDeleteOrder(order: Order): Promise<void> {
  const ok = window.confirm(
    `Hapus pesanan ${order.kode_referensi} (${order.instansi}) secara permanen?`
  );
  if (!ok) return;

  try {
    if (order.source === "local") {
      const localList = readLocalOrdersRaw();
      const filtered = localList.filter(
        (row) => !isRecord(row) || row.kode_referensi !== order.kode_referensi
      );
      saveLocalOrdersRaw(filtered);
    } else {
      if (!order.id) throw new Error("ID pesanan tidak valid.");
      const { error } = await supabase
        .from("pesanan")
        .delete()
        .eq("id", order.id);
      if (error) throw error;
    }

    orders = orders.filter((o) => o.key !== order.key);
    renderAll();
    showToast(`Pesanan ${order.kode_referensi} telah dihapus.`);
  } catch (err: unknown) {
    showFeedback(
      `Gagal menghapus pesanan: ${escapeHtml(getErrorMessage(err) || "Periksa RLS admin.")}`,
      "error"
    );
  }
}

// === MODAL CRUD KATALOG ===
function openProductModal(product: Record<string, unknown> | null = null): void {
  const titleEl = document.getElementById("productModalTitle");
  if (titleEl) {
    titleEl.textContent = product
      ? "Edit Produk Katalog"
      : "Tambah Produk Katalog";
  }

  setFieldValue("productIdInput", product ? String(product.id ?? "") : "");
  setFieldValue("prodNama", product ? String(product.nama ?? "") : "");
  setFieldValue(
    "prodKategori",
    product ? String(product.kategori || "Meja & Kursi") : "Meja & Kursi"
  );
  setFieldValue("prodHarga", product ? String(product.harga ?? "") : "");
  setFieldValue(
    "prodHargaDiskon",
    product?.harga_diskon !== null && product?.harga_diskon !== undefined
      ? String(product.harga_diskon)
      : ""
  );
  setFieldValue("prodSatuan", product ? String(product.satuan || "unit") : "");
  setFieldValue("prodStok", product ? String(product.stok ?? 0) : "");
  setFieldValue("prodMinOrder", product ? String(product.min_order ?? 1) : "1");
  setFieldValue(
    "prodStatus",
    product && String(product.status ?? "").toLowerCase().includes("pre")
      ? "Preorder"
      : "Tersedia"
  );
  setFieldValue(
    "prodKondisi",
    product ? String(product.kondisi || "Baru") : "Baru"
  );
  setFieldValue(
    "prodPajak",
    product ? String(product.pajak || "PPN Opsional") : "PPN Opsional"
  );

  const umkmEl = getInput("prodUmkm");
  if (umkmEl) {
    umkmEl.checked = Boolean(product?.umkm);
  }

  setFieldValue("prodFotoUrl", product ? String(product.foto_url ?? "") : "");
  setFieldValue(
    "prodDeskripsi",
    product ? String(product.deskripsi ?? "") : ""
  );

  openModal("productModal");
}

async function handleSaveProduct(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  const id = getFieldValue("productIdInput").trim();
  const fotoRaw = getFieldValue("prodFotoUrl").trim();

  if (fotoRaw && !getSafeImageUrl(fotoRaw)) {
    showFeedback(
      "URL foto harus diawali <code>https://</code>, <code>http://</code>, atau <code>assets/</code>.",
      "error"
    );
    return;
  }

  const diskonVal = Number(getFieldValue("prodHargaDiskon"));
  const payload = {
    nama: getFieldValue("prodNama").trim(),
    kategori: getFieldValue("prodKategori"),
    harga: Math.max(0, Number(getFieldValue("prodHarga")) || 0),
    harga_diskon: diskonVal > 0 ? diskonVal : null,
    satuan: getFieldValue("prodSatuan").trim() || "unit",
    stok: Math.max(0, Math.floor(Number(getFieldValue("prodStok")) || 0)),
    min_order: Math.max(
      1,
      Math.floor(Number(getFieldValue("prodMinOrder")) || 1)
    ),
    status: getFieldValue("prodStatus"),
    kondisi: getFieldValue("prodKondisi"),
    pajak: getFieldValue("prodPajak").trim() || "PPN Opsional",
    umkm: Boolean(getInput("prodUmkm")?.checked),
    foto_url: fotoRaw || null,
    deskripsi: getFieldValue("prodDeskripsi").trim() || null,
  };

  const saveBtn = getButton("productSaveBtn");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Menyimpan...";
  }

  try {
    if (id) {
      const { error } = await supabase
        .from("katalog")
        .update(payload)
        .eq("id", id);
      if (error) throw error;
      showToast(`Produk "${payload.nama}" berhasil diperbarui.`);
    } else {
      const { error } = await supabase.from("katalog").insert(payload);
      if (error) throw error;
      showToast(`Produk "${payload.nama}" berhasil ditambahkan.`);
    }

    closeModal("productModal");
    await loadAllData();
  } catch (err: unknown) {
    showFeedback(
      `Gagal menyimpan produk ke tabel <code>katalog</code>: ${escapeHtml(getErrorMessage(err) || "Periksa RLS admin.")}`,
      "error"
    );
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "Simpan Produk";
    }
  }
}

async function handleDeleteProduct(
  product: Record<string, unknown>
): Promise<void> {
  const productName = String(product.nama ?? "produk");
  const ok = window.confirm(`Hapus produk "${productName}" dari katalog?`);
  if (!ok) return;

  const productId = String(product.id ?? "");
  if (!productId) {
    showFeedback("ID produk tidak valid.", "error");
    return;
  }

  try {
    const { error } = await supabase
      .from("katalog")
      .delete()
      .eq("id", productId);
    if (error) throw error;

    catalogItems = catalogItems.filter((p) => String(p.id) !== productId);
    renderAll();
    showToast(`Produk "${productName}" dihapus.`);
  } catch (err: unknown) {
    showFeedback(
      `Gagal menghapus produk: ${escapeHtml(getErrorMessage(err) || "Periksa RLS admin.")}`,
      "error"
    );
  }
}

// === EVENT LISTENERS ===
function bindEvents(): void {
  // Sidebar navigation
  document
    .getElementById("sidebarNav")
    ?.addEventListener("click", (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const btn = e.target.closest<HTMLElement>("[data-view]");
      if (btn?.dataset.view) switchView(btn.dataset.view);
    });

  document
    .querySelectorAll<HTMLElement>("[data-view-link]")
    .forEach((el) => {
      el.addEventListener("click", (e: MouseEvent) => {
        e.preventDefault();
        if (el.dataset.viewLink) switchView(el.dataset.viewLink);
      });
    });

  // Tombol jump antar view di halaman Ringkasan
  document
    .querySelectorAll<HTMLElement>("[data-goto-view]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.gotoView) switchView(btn.dataset.gotoView);
        if (btn.dataset.openAddProduct === "true") {
          openProductModal(null);
        }
      });
    });

  // Drawer mobile
  document.getElementById("mobileMenuBtn")?.addEventListener("click", () => {
    sidebar?.classList.toggle("is-open");
    if (sidebarBackdrop) {
      sidebarBackdrop.hidden = !sidebar?.classList.contains("is-open");
    }
  });
  sidebarBackdrop?.addEventListener("click", closeMobileSidebar);

  // Logout
  document.getElementById("btnLogout")?.addEventListener("click", handleSignOut);
  document
    .getElementById("deniedLogoutBtn")
    ?.addEventListener("click", handleSignOut);

  // Pencarian global
  globalSearchInput?.addEventListener("input", () => {
    searchQuery = globalSearchInput.value;
    renderAll();
  });
  document
    .getElementById("globalSearchForm")
    ?.addEventListener("submit", (e: SubmitEvent) => {
      e.preventDefault();
      searchQuery = globalSearchInput?.value ?? "";
      renderAll();
    });

  // Filter status pesanan
  document
    .getElementById("orderStatusTabs")
    ?.addEventListener("click", (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const btn = e.target.closest<HTMLElement>("[data-status]");
      if (!btn) return;
      activeOrderStatus = btn.dataset.status || "Semua";
      document
        .querySelectorAll<HTMLElement>("#orderStatusTabs .pill-btn")
        .forEach((el) => {
          const isActive = el === btn;
          el.classList.toggle("is-active", isActive);
          el.setAttribute("aria-selected", isActive ? "true" : "false");
        });
      renderOrdersTable();
    });

  // Filter sumber dana
  document
    .getElementById("orderFundFilter")
    ?.addEventListener("change", (e: Event) => {
      if (!(e.target instanceof HTMLSelectElement)) return;
      activeFundFilter = e.target.value;
      renderOrdersTable();
    });

  // Muat ulang manual
  document
    .getElementById("btnRefreshOrders")
    ?.addEventListener("click", async () => {
      await loadAllData();
      showToast("Data berhasil dimuat ulang.");
    });

  // Filter kategori katalog & tombol tambah
  document
    .getElementById("catalogCategoryFilter")
    ?.addEventListener("change", (e: Event) => {
      if (!(e.target instanceof HTMLSelectElement)) return;
      activeCatalogCategory = e.target.value;
      renderCatalogTable();
    });
  document
    .getElementById("btnAddProduct")
    ?.addEventListener("click", () => openProductModal(null));

  // Delegasi klik tabel pesanan & pesanan terbaru
  [
    document.getElementById("ordersTableBody"),
    document.getElementById("overviewRecentBody"),
  ].forEach((tbody) => {
    tbody?.addEventListener("click", (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const btn = e.target.closest<HTMLElement>("[data-action]");
      if (!btn) return;
      const row = btn.closest<HTMLElement>("[data-order-key]");
      const order = row
        ? orders.find((o) => o.key === row.dataset.orderKey)
        : undefined;
      if (!order) return;

      const action = btn.dataset.action;
      if (action === "detail") openOrderDetail(order);
      else if (action === "status") openStatusModal(order);
      else if (action === "nego") openNegoModal(order);
      else if (action === "delete") handleDeleteOrder(order);
    });
  });

  // Delegasi klik tabel katalog
  document
    .getElementById("catalogTableBody")
    ?.addEventListener("click", (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const btn = e.target.closest<HTMLElement>("[data-prod-action]");
      if (!btn) return;
      const row = btn.closest<HTMLElement>("[data-product-id]");
      const product = row
        ? catalogItems.find((p) => String(p.id) === row.dataset.productId)
        : undefined;
      if (!product) return;

      if (btn.dataset.prodAction === "edit") openProductModal(product);
      else if (btn.dataset.prodAction === "delete") handleDeleteProduct(product);
    });

  // Form modal
  document
    .getElementById("statusForm")
    ?.addEventListener("submit", handleSaveStatus);
  document
    .getElementById("negoForm")
    ?.addEventListener("submit", handleSaveNego);
  document
    .getElementById("productForm")
    ?.addEventListener("submit", handleSaveProduct);

  // Tutup modal
  document
    .querySelectorAll<HTMLElement>("[data-close-modal]")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.closeModal) closeModal(btn.dataset.closeModal);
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

  // Sinkronisasi otomatis jika ada pesanan lokal baru dari tab lain
  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key === LOCAL_ORDERS_KEY && currentAdmin) {
      loadAllData();
    }
  });
}

// === INISIALISASI ===
document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  const isAdmin = await ensureAdminAccess();
  if (!isAdmin) return;
  await loadAllData();
});