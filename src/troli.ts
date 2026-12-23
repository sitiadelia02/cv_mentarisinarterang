import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

// === KONFIGURASI ===
const WA_NUMBER = "6285258736839";
const CART_KEY = "mst_cart_v1";
const NEGO_KEY = "mst_nego_v1";
const LOCAL_ORDERS_KEY = "mst_orders_v1";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type FeedbackType = "info" | "error" | "success";
type OrderStatus = "Negosiasi" | "Menunggu";
type NegoStatus = "Diajukan" | "Tidak Ada";

interface CartItem {
  id: string;
  nama: string;
  harga: number;
  satuan: string;
  min_order: number;
  kategori: string;
  foto_url: string;
  qty: number;
  harga_nego: string;
  catatan_nego: string;
  nego_open: boolean;
}

// === STATE ===
let currentUser: User | null = null;
let cartItems: CartItem[] = [];
let toastTimer: number | undefined;

// === HELPER AMBIL ELEMEN ===
function getButton(id: string): HTMLButtonElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLButtonElement ? el : null;
}

function getInput(id: string): HTMLInputElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

function getValueElement(
  id: string
): HTMLInputElement | HTMLTextAreaElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
    ? el
    : null;
}

function getSelect(id: string): HTMLSelectElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLSelectElement ? el : null;
}

function getAnchor(id: string): HTMLAnchorElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLAnchorElement ? el : null;
}

// === ELEMEN ===
const cartListEl = document.getElementById("cartList");
const cartEmptyEl = document.getElementById("cartEmpty");
const itemCountLabelEl = document.getElementById("itemCountLabel");
const cartBadgeEl = document.getElementById("cartBadge");
const summarySubtotalEl = document.getElementById("summarySubtotal");
const summaryShippingEl = document.getElementById("summaryShipping");
const summaryNegoRowEl = document.getElementById("summaryNegoRow");
const summaryNegoTotalEl = document.getElementById("summaryNegoTotal");
const summaryTotalEl = document.getElementById("summaryTotal");
const btnCreateOrder = getButton("btnCreateOrder");
const btnSubmitNego = getButton("btnSubmitNego");
const summaryWaLink = getAnchor("summaryWaLink");
const orderFeedbackEl = document.getElementById("orderFeedback");
const guestBlockBanner = document.getElementById("guestBlockBanner");

const instansiInput = getInput("instansiInput");
const alamatInput = getValueElement("alamatInput");
const kurirSelect = getSelect("kurirSelect");
const lamaPekerjaanInput = getInput("lamaPekerjaanInput");
const sumberDanaSelect = getSelect("sumberDanaSelect");
const catatanInput = getValueElement("catatanInput");

// === HELPER ===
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
  if (!orderFeedbackEl) return;
  orderFeedbackEl.innerHTML = htmlMessage;
  orderFeedbackEl.className = `order-feedback is-${type}`;
  orderFeedbackEl.hidden = false;
}

function clearFeedback(): void {
  if (!orderFeedbackEl) return;
  orderFeedbackEl.innerHTML = "";
  orderFeedbackEl.hidden = true;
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

function generateOrderRef(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `MST-${y}${m}${d}-${rand}`;
}

function getCategorySvg(kategori: string): string {
  if (kategori.includes("Meja")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><rect x="12" y="24" width="38" height="6" rx="2" fill="#D4A373"/><path d="M16 30v20M46 30v20M16 40h30" stroke="#334155" stroke-width="3" stroke-linecap="round"/><rect x="54" y="30" width="16" height="5" rx="2" fill="#D4A373"/><path d="M56 35v15M68 35v15M68 30V18" stroke="#334155" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
  if (kategori.includes("Seragam")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><path d="M24 12l16 7 16-7 12 10-7 8-5-4v22H24V26l-5 4-7-8 12-10z" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 14l8 8 8-8" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }
  if (kategori.includes("ATK") || kategori.includes("Alat Tulis")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><rect x="16" y="12" width="26" height="36" rx="3" fill="#FFFFFF" stroke="#0F5C7E" stroke-width="2.5"/><path d="M22 22h14M22 30h14M22 38h10" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round"/><rect x="48" y="16" width="16" height="32" rx="3" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/></svg>`;
  }
  if (kategori.includes("Elektronik")) {
    return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><rect x="16" y="20" width="48" height="22" rx="4" fill="#334155"/><rect x="24" y="10" width="32" height="12" rx="2" fill="#CBD5E1"/><rect x="24" y="34" width="32" height="16" rx="2" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><circle cx="56" cy="28" r="2.5" fill="#22C55E"/></svg>`;
  }
  return `<svg viewBox="0 0 80 60" width="54" height="40" fill="none"><path d="M28 12h18l8 14-8 20H20l8-34z" fill="#BAE6FD" stroke="#0F5C7E" stroke-width="2"/><rect x="18" y="44" width="30" height="8" rx="2" fill="#7C2D12"/></svg>`;
}

// === STORAGE TROLI & DRAFT NEGO ===
function parseStoredArray(key: string): Record<string, unknown>[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null && !Array.isArray(item)
    );
  } catch {
    return [];
  }
}

function loadCart(): void {
  const rawItems = parseStoredArray(CART_KEY).filter(
    (item) => item.id !== undefined && item.id !== null
  );
  const drafts = parseStoredArray(NEGO_KEY);

  cartItems = rawItems.map((item) => {
    const minOrder = Math.max(1, Number(item.min_order) || 1);
    const qty = Math.max(minOrder, Number(item.qty) || minOrder);

    // Ambil draft negosiasi terbaru jika sebelumnya disimpan dari modal index.html
    const matchingDraft = drafts.find(
      (d) => String(d.product_id) === String(item.id)
    );
    const hasItemNego =
      item.harga_nego !== undefined &&
      item.harga_nego !== null &&
      item.harga_nego !== "";

    const rawHargaNego = hasItemNego
      ? item.harga_nego
      : matchingDraft?.harga_nego ?? "";

    const hargaNego =
      rawHargaNego === "" || rawHargaNego === null || rawHargaNego === undefined
        ? ""
        : String(rawHargaNego);

    const catatanNego =
      item.catatan_nego !== undefined
        ? String(item.catatan_nego ?? "")
        : matchingDraft
          ? String(matchingDraft.catatan ?? "")
          : "";

    const negoOpen =
      typeof item.nego_open === "boolean"
        ? item.nego_open
        : Boolean(rawHargaNego);

    return {
      id: String(item.id),
      nama: String(item.nama || "Produk Pengadaan"),
      harga: Math.max(0, Number(item.harga) || 0),
      satuan: String(item.satuan || "unit"),
      min_order: minOrder,
      kategori: String(item.kategori || "Kebutuhan Custom"),
      foto_url: String(item.foto_url || ""),
      qty,
      harga_nego: hargaNego,
      catatan_nego: catatanNego,
      nego_open: negoOpen,
    };
  });
}

function persistCart(): void {
  localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
  updateCartBadge();
}

function updateCartBadge(): void {
  if (!cartBadgeEl) return;
  const totalQty = cartItems.reduce(
    (sum, item) => sum + (Number(item.qty) || 0),
    0
  );
  cartBadgeEl.textContent = totalQty > 99 ? "99+" : String(totalQty);
}

// === AUTENTIKASI & PROFIL ===
async function ensureAuthenticated(): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      if (guestBlockBanner) guestBlockBanner.hidden = false;
      window.location.replace("login.html?next=troli");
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
    if (guestBlockBanner) guestBlockBanner.hidden = false;
    return false;
  }
}

// === RENDER TROLI & RINGKASAN ===
function getShippingText(): string {
  if (cartItems.length === 0) return "—";
  const kurir = kurirSelect?.value || "Kurir Toko";
  return kurir === "Ekspedisi / Kargo" ? "Menyesuaikan" : "Gratis";
}

function updateWaLink(): void {
  if (!summaryWaLink) return;

  if (cartItems.length === 0) {
    summaryWaLink.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(
      "Halo Admin CV. Mentari Sinar Terang, saya ingin berkonsultasi mengenai pengadaan barang."
    )}`;
    return;
  }

  const lines = [
    "Halo Admin CV. Mentari Sinar Terang, saya ingin menanyakan pesanan di troli saya:",
    "",
  ];

  let total = 0;
  cartItems.forEach((item, idx) => {
    const sub = item.harga * item.qty;
    total += sub;
    lines.push(
      `${idx + 1}. ${item.nama} — ${item.qty} ${item.satuan} (${formatRupiah(sub)})`
    );
    if (Number(item.harga_nego) > 0) {
      lines.push(
        `   Usulan nego: ${formatRupiah(item.harga_nego)}/${item.satuan}${item.catatan_nego ? ` (${item.catatan_nego})` : ""}`
      );
    }
  });

  lines.push("");
  lines.push(`Total Estimasi: ${formatRupiah(total)}`);
  if (instansiInput?.value.trim()) {
    lines.push(`Instansi: ${instansiInput.value.trim()}`);
  }
  if (sumberDanaSelect?.value) {
    lines.push(`Sumber Dana: ${sumberDanaSelect.value}`);
  }

  summaryWaLink.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function updateSummary(): void {
  const totalItems = cartItems.length;
  const subtotal = cartItems.reduce((sum, item) => sum + item.harga * item.qty, 0);

  let hasNego = false;
  let negoTotal = 0;
  cartItems.forEach((item) => {
    const negoPrice = Number(item.harga_nego) || 0;
    if (negoPrice > 0) {
      hasNego = true;
      negoTotal += negoPrice * item.qty;
    } else {
      negoTotal += item.harga * item.qty;
    }
  });

  if (itemCountLabelEl) {
    itemCountLabelEl.textContent = `${totalItems} produk dipilih`;
  }
  if (summarySubtotalEl) summarySubtotalEl.textContent = formatRupiah(subtotal);
  if (summaryShippingEl) summaryShippingEl.textContent = getShippingText();
  if (summaryTotalEl) summaryTotalEl.textContent = formatRupiah(subtotal);

  if (summaryNegoRowEl && summaryNegoTotalEl) {
    summaryNegoRowEl.hidden = !hasNego;
    if (hasNego) summaryNegoTotalEl.textContent = formatRupiah(negoTotal);
  }

  const isEmpty = totalItems === 0;
  if (btnCreateOrder) btnCreateOrder.disabled = isEmpty;
  if (btnSubmitNego) btnSubmitNego.disabled = isEmpty;

  updateCartBadge();
  updateWaLink();
}

function renderCart(): void {
  if (!cartListEl || !cartEmptyEl) return;

  if (cartItems.length === 0) {
    cartListEl.innerHTML = "";
    cartEmptyEl.hidden = false;
    updateSummary();
    return;
  }

  cartEmptyEl.hidden = true;
  cartListEl.innerHTML = cartItems
    .map((item) => {
      const subtotal = item.harga * item.qty;
      const thumbHtml = item.foto_url
        ? `<img src="${escapeHtml(item.foto_url)}" alt="${escapeHtml(item.nama)}" loading="lazy">`
        : getCategorySvg(item.kategori);
      const negoPanelHidden = item.nego_open ? "" : "hidden";

      return `
        <article class="cart-item" data-item-id="${escapeHtml(item.id)}">
          <div class="cart-item-main">
            <div class="cart-thumb">${thumbHtml}</div>

            <div class="cart-item-info">
              <h3 class="cart-item-title">${escapeHtml(item.nama)}</h3>
              <p class="cart-item-meta">Harga satuan: ${escapeHtml(formatRupiah(item.harga))} &bull; Min. order: ${escapeHtml(item.min_order)} ${escapeHtml(item.satuan)}</p>
            </div>

            <div class="cart-item-controls">
              <div class="stepper" aria-label="Jumlah ${escapeHtml(item.nama)}">
                <button type="button" data-action="minus" aria-label="Kurangi jumlah">&minus;</button>
                <input
                  type="number"
                  data-field="qty"
                  min="${escapeHtml(item.min_order)}"
                  step="1"
                  value="${escapeHtml(item.qty)}"
                  aria-label="Jumlah barang"
                >
                <button type="button" data-action="plus" aria-label="Tambah jumlah">+</button>
              </div>

              <div class="cart-subtotal-box">
                <span class="cart-subtotal-label">Subtotal</span>
                <span class="cart-subtotal-value" data-role="subtotal">${escapeHtml(formatRupiah(subtotal))}</span>
              </div>

              <button type="button" class="btn-remove-item" data-action="remove" aria-label="Hapus ${escapeHtml(item.nama)}">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>
            </div>
          </div>

          <div class="cart-nego-section">
            <button type="button" class="btn-nego-toggle" data-action="toggle-nego" aria-expanded="${item.nego_open ? "true" : "false"}">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                <line x1="7" y1="7" x2="7.01" y2="7"></line>
              </svg>
              <span>Ajukan Negosiasi Harga</span>
            </button>

            <div class="nego-panel" ${negoPanelHidden}>
              <div class="form-field">
                <label>Harga Nego per Unit (Rp)</label>
                <input
                  type="number"
                  data-field="harga_nego"
                  min="1"
                  step="500"
                  placeholder="Contoh: ${escapeHtml(Math.max(1000, Math.round(item.harga * 0.95)))}"
                  value="${escapeHtml(item.harga_nego)}"
                >
              </div>
              <div class="form-field">
                <label>Catatan Negosiasi</label>
                <input
                  type="text"
                  data-field="catatan_nego"
                  placeholder="Contoh: Mohon penyesuaian harga untuk pengadaan sekolah"
                  value="${escapeHtml(item.catatan_nego)}"
                >
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  updateSummary();
}

// === VALIDASI & SUBMIT PESANAN ===
function validateCheckout(isNegoSubmission: boolean): boolean {
  if (cartItems.length === 0) {
    showToast("Troli masih kosong.");
    return false;
  }

  const instansi = instansiInput?.value.trim() || "";
  const alamat = alamatInput?.value.trim() || "";
  const lamaPekerjaan = lamaPekerjaanInput?.value.trim() || "";
  const sumberDana = sumberDanaSelect?.value || "";

  if (!instansi || !alamat || !lamaPekerjaan || !sumberDana) {
    showFeedback(
      "Lengkapi seluruh kolom bertanda <strong>*</strong> pada bagian Informasi Pengiriman &amp; Sumber Dana.",
      "error"
    );
    if (!instansi) instansiInput?.focus();
    else if (!alamat) alamatInput?.focus();
    else if (!lamaPekerjaan) lamaPekerjaanInput?.focus();
    else sumberDanaSelect?.focus();
    return false;
  }

  if (isNegoSubmission) {
    const hasValidNego = cartItems.some((item) => Number(item.harga_nego) > 0);
    if (!hasValidNego) {
      showFeedback(
        "Untuk menekan <strong>Ajukan Negosiasi</strong>, buka tombol <em>Ajukan Negosiasi Harga</em> pada minimal satu produk lalu isi nominal tawarannya.",
        "error"
      );
      return false;
    }
  }

  return true;
}

function setSubmitLoading(
  isLoading: boolean,
  isNegoSubmission: boolean
): void {
  if (btnCreateOrder) {
    btnCreateOrder.disabled = isLoading || cartItems.length === 0;
    btnCreateOrder.textContent =
      isLoading && !isNegoSubmission ? "Menyimpan..." : "Buat Pesanan";
  }
  if (btnSubmitNego) {
    btnSubmitNego.disabled = isLoading || cartItems.length === 0;
    btnSubmitNego.textContent =
      isLoading && isNegoSubmission ? "Mengirim..." : "Ajukan Negosiasi";
  }
}

async function submitOrder(isNegoSubmission: boolean): Promise<void> {
  clearFeedback();
  if (!validateCheckout(isNegoSubmission)) return;

  if (!currentUser) {
    showFeedback(
      'Sesi login belum aktif. Silakan <a href="login.html?next=troli">masuk dulu</a>.',
      "error"
    );
    return;
  }

  if (
    !instansiInput ||
    !alamatInput ||
    !kurirSelect ||
    !lamaPekerjaanInput ||
    !sumberDanaSelect
  ) {
    showFeedback("Elemen formulir pengiriman belum lengkap.", "error");
    return;
  }

  setSubmitLoading(true, isNegoSubmission);

  const kodeReferensi = generateOrderRef();
  const totalHarga = cartItems.reduce(
    (sum, item) => sum + item.harga * item.qty,
    0
  );
  const statusPesanan: OrderStatus = isNegoSubmission
    ? "Negosiasi"
    : "Menunggu";

  const orderPayload = {
    user_id: currentUser.id,
    kode_referensi: kodeReferensi,
    instansi: instansiInput.value.trim(),
    alamat: alamatInput.value.trim(),
    kurir: kurirSelect.value,
    lama_pekerjaan: lamaPekerjaanInput.value.trim(),
    sumber_dana: sumberDanaSelect.value,
    catatan: catatanInput?.value.trim() || null,
    total_harga: totalHarga,
    status: statusPesanan,
  };

  try {
    // 1. Simpan header pesanan ke tabel `pesanan` Supabase
    const { data: insertedOrder, error: orderError } = await supabase
      .from("pesanan")
      .insert(orderPayload)
      .select("id, kode_referensi")
      .single();

    if (orderError) {
      throw orderError;
    }

    // 2. Simpan rincian barang ke tabel `pesanan_item`
    const itemPayloads = cartItems.map((item) => {
      const negoNum = Number(item.harga_nego) || null;
      const statusNego: NegoStatus = negoNum ? "Diajukan" : "Tidak Ada";
      return {
        pesanan_id: insertedOrder.id,
        katalog_id: UUID_REGEX.test(item.id) ? item.id : null,
        nama_produk_snapshot: item.nama,
        harga_satuan: item.harga,
        jumlah: item.qty,
        harga_nego: negoNum,
        status_nego: statusNego,
        catatan_nego: item.catatan_nego.trim() || null,
      };
    });

    const { error: itemsError } = await supabase
      .from("pesanan_item")
      .insert(itemPayloads);

    if (itemsError) {
      throw itemsError;
    }

    // Bersihkan troli & draft nego yang sudah terkirim
    cartItems = [];
    localStorage.removeItem(CART_KEY);
    localStorage.removeItem(NEGO_KEY);
    renderCart();

    showFeedback(
      `Berhasil disimpan ke Supabase! Kode referensi: <strong>${escapeHtml(insertedOrder.kode_referensi)}</strong> (${escapeHtml(statusPesanan)}). <a href="riwayat.html">Lihat Pesanan Saya</a>.`,
      "success"
    );
    showToast(`Pesanan ${insertedOrder.kode_referensi} berhasil dibuat`);
  } catch (err: unknown) {
    // Fallback lokal agar pengujian tampilan tetap berjalan jika tabel Supabase belum dibuat
    const msg = getErrorMessage(err);
    const localOrders: unknown[] = (() => {
      try {
        const parsed: unknown = JSON.parse(
          localStorage.getItem(LOCAL_ORDERS_KEY) || "[]"
        );
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })();

    localOrders.unshift({
      ...orderPayload,
      items: cartItems,
      created_at: new Date().toISOString(),
    });
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(localOrders));

    showFeedback(
      `Gagal menyimpan ke tabel Supabase (${escapeHtml(msg)}). Data sementara disimpan lokal dengan kode <strong>${escapeHtml(kodeReferensi)}</strong>. Jalankan <code>schema.sql</code> di Supabase agar tersimpan ke database.`,
      "info"
    );
  } finally {
    setSubmitLoading(false, isNegoSubmission);
  }
}

// === EVENT LISTENERS ===
function bindEvents(): void {
  // Pencarian dari navbar kembali ke beranda
  document
    .getElementById("navSearchForm")
    ?.addEventListener("submit", (e: SubmitEvent) => {
      e.preventDefault();
      const q = getInput("navSearchInput")?.value.trim() || "";
      window.location.href = q
        ? `index.html?q=${encodeURIComponent(q)}#katalog`
        : "index.html#katalog";
    });

  // Delegasi tombol pada setiap barang di troli
  cartListEl?.addEventListener("click", (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const btn = e.target.closest<HTMLElement>("[data-action]");
    if (!btn) return;

    const row = btn.closest<HTMLElement>("[data-item-id]");
    if (!row) return;
    const item = cartItems.find((x) => x.id === row.dataset.itemId);
    if (!item) return;

    const action = btn.dataset.action;

    if (action === "minus") {
      if (item.qty <= item.min_order) {
        showToast(
          `Minimal order untuk produk ini adalah ${item.min_order} ${item.satuan}.`
        );
        return;
      }
      item.qty -= 1;
      const qtyInput = row.querySelector<HTMLInputElement>('[data-field="qty"]');
      const subEl = row.querySelector<HTMLElement>('[data-role="subtotal"]');
      if (qtyInput) qtyInput.value = String(item.qty);
      if (subEl) subEl.textContent = formatRupiah(item.harga * item.qty);
      persistCart();
      updateSummary();
    } else if (action === "plus") {
      item.qty += 1;
      const qtyInput = row.querySelector<HTMLInputElement>('[data-field="qty"]');
      const subEl = row.querySelector<HTMLElement>('[data-role="subtotal"]');
      if (qtyInput) qtyInput.value = String(item.qty);
      if (subEl) subEl.textContent = formatRupiah(item.harga * item.qty);
      persistCart();
      updateSummary();
    } else if (action === "remove") {
      cartItems = cartItems.filter((x) => x.id !== item.id);
      persistCart();
      renderCart();
      showToast(`"${item.nama}" dihapus dari troli.`);
    } else if (action === "toggle-nego") {
      item.nego_open = !item.nego_open;
      const panel = row.querySelector<HTMLElement>(".nego-panel");
      if (panel) panel.hidden = !item.nego_open;
      btn.setAttribute("aria-expanded", item.nego_open ? "true" : "false");
      persistCart();
    }
  });

  // Input harga nego & catatan (tanpa render ulang agar kursor tetap fokus)
  cartListEl?.addEventListener("input", (e: Event) => {
    if (
      !(e.target instanceof HTMLInputElement) &&
      !(e.target instanceof HTMLTextAreaElement)
    ) {
      return;
    }
    const field = e.target.dataset.field;
    if (field !== "harga_nego" && field !== "catatan_nego") return;

    const row = e.target.closest<HTMLElement>("[data-item-id]");
    const item = row
      ? cartItems.find((x) => x.id === row.dataset.itemId)
      : undefined;
    if (!item) return;

    item[field] = e.target.value;
    persistCart();
    updateSummary();
  });

  // Ketik manual jumlah di stepper
  cartListEl?.addEventListener("change", (e: Event) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    if (e.target.dataset.field !== "qty") return;
    const row = e.target.closest<HTMLElement>("[data-item-id]");
    const item = row
      ? cartItems.find((x) => x.id === row.dataset.itemId)
      : undefined;
    if (!item) return;

    const parsed = Math.floor(Number(e.target.value) || item.min_order);
    if (parsed < item.min_order) {
      showToast(
        `Minimal order untuk produk ini adalah ${item.min_order} ${item.satuan}.`
      );
    }
    item.qty = Math.max(item.min_order, parsed);
    e.target.value = String(item.qty);
    const subEl = row?.querySelector<HTMLElement>('[data-role="subtotal"]');
    if (subEl) subEl.textContent = formatRupiah(item.harga * item.qty);
    persistCart();
    updateSummary();
  });

  // Perbarui ringkasan & tautan WA saat info pengiriman diubah
  [
    instansiInput,
    alamatInput,
    kurirSelect,
    lamaPekerjaanInput,
    sumberDanaSelect,
    catatanInput,
  ].forEach((el) => {
    el?.addEventListener("input", updateSummary);
    el?.addEventListener("change", updateSummary);
  });

  // Tombol Buat Pesanan & Ajukan Negosiasi
  btnCreateOrder?.addEventListener("click", () => submitOrder(false));
  btnSubmitNego?.addEventListener("click", () => submitOrder(true));

  // Sinkronisasi otomatis jika produk ditambahkan dari tab lain (index.html)
  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key === CART_KEY || e.key === NEGO_KEY) {
      loadCart();
      renderCart();
    }
  });
}

// === INISIALISASI ===
document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  const ok = await ensureAuthenticated();
  if (!ok) return;
  loadCart();
  renderCart();
});