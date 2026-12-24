import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

type OAuthProvider = "google" | "github";
type AlertType = "error" | "info";
type AuthMode = "login" | "signup";

// === HELPER AMBIL ELEMEN ===
function getButton(id: string): HTMLButtonElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLButtonElement ? el : null;
}

function getInput(id: string): HTMLInputElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

function getForm(id: string): HTMLFormElement | null {
  const el = document.getElementById(id);
  return el instanceof HTMLFormElement ? el : null;
}

// === ELEMEN ===
const formTitle = document.getElementById("formTitle");
const formSubtitle = document.getElementById("formSubtitle");
const dividerText = document.getElementById("dividerText");
const btnGoogle = getButton("googleSignInBtn");
const btnGithub = getButton("githubSignInBtn");
const emailForm = getForm("emailLoginForm");
const emailInput = getInput("loginEmail");
const passwordInput = getInput("loginPassword");
const confirmPasswordField = document.getElementById("confirmPasswordField");
const confirmPasswordInput = getInput("confirmPassword");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const emailSubmitBtn = getButton("emailSubmitBtn");
const authSwitchText = document.getElementById("authSwitchText");
const authSwitchBtn = getButton("authSwitchBtn");
const alertBox = document.getElementById("loginAlert");

let hasRedirected = false;
let currentMode: AuthMode = "login";

// Pemetaan tujuan aman agar parameter ?next= tidak bisa diarahkan ke situs luar
const SAFE_NEXT_MAP = {
  index: "index.html",
  katalog: "index.html#katalog",
  ajukan: "index.html#katalog",
  troli: "troli.html",
  riwayat: "riwayat.html",
  admin: "admin.html",
} as const;

type SafeNextKey = keyof typeof SAFE_NEXT_MAP;

function isSafeNextKey(key: string): key is SafeNextKey {
  return Object.hasOwn(SAFE_NEXT_MAP, key);
}

// === HELPER ===
function showAlert(message: string, type: AlertType = "error"): void {
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.className = `login-alert is-${type}`;
  alertBox.hidden = false;
}

function clearAlert(): void {
  if (!alertBox) return;
  alertBox.textContent = "";
  alertBox.hidden = true;
}

function setLoading(
  isLoading: boolean,
  activeButton: HTMLButtonElement | null = null,
  loadingText = "Memproses..."
): void {
  [btnGoogle, btnGithub, emailSubmitBtn].forEach((btn) => {
    if (!btn) return;
    if (isLoading) {
      btn.dataset.originalHtml = btn.innerHTML;
      btn.disabled = true;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
        delete btn.dataset.originalHtml;
      }
    }
  });

  if (authSwitchBtn) {
    authSwitchBtn.disabled = isLoading;
  }

  if (isLoading && activeButton) {
    activeButton.textContent = loadingText;
  }
}

function setMode(mode: AuthMode): void {
  currentMode = mode;
  clearAlert();

  const isSignup = mode === "signup";

  if (formTitle) {
    formTitle.textContent = isSignup ? "Buat Akun Baru" : "Masuk ke Akun Anda";
  }
  if (formSubtitle) {
    formSubtitle.textContent = isSignup
      ? "Daftar dengan email atau Gmail Anda untuk mulai mengajukan pengadaan."
      : "Gunakan akun Google atau GitHub Anda untuk melanjutkan transaksi pengadaan.";
  }
  if (dividerText) {
    dividerText.textContent = isSignup
      ? "atau daftar akun baru dengan email / Gmail"
      : "atau masuk dengan email terdaftar";
  }
  if (emailSubmitBtn) {
    emailSubmitBtn.textContent = isSignup ? "Buat Akun" : "Masuk";
  }
  if (emailInput) {
    emailInput.placeholder = isSignup ? "nama@gmail.com" : "nama@sekolah.sch.id";
  }
  if (passwordInput) {
    passwordInput.placeholder = isSignup
      ? "Minimal 6 karakter"
      : "Masukkan kata sandi";
    passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
  }
  if (confirmPasswordField) {
    confirmPasswordField.hidden = !isSignup;
  }
  if (confirmPasswordInput) {
    confirmPasswordInput.required = isSignup;
    if (!isSignup) confirmPasswordInput.value = "";
  }
  if (authSwitchText) {
    authSwitchText.textContent = isSignup
      ? "Sudah punya akun?"
      : "Belum punya akun?";
  }
  if (authSwitchBtn) {
    authSwitchBtn.textContent = isSignup ? "Masuk di sini" : "Buat Akun";
  }
}

function getNextParam(): string {
  return new URLSearchParams(window.location.search).get("next") || "";
}

function getOAuthCallbackUrl(): string {
  const url = new URL("login.html", window.location.href);
  const next = getNextParam();
  if (isSafeNextKey(next)) {
    url.searchParams.set("next", next);
  }
  return url.href;
}

function redirectByUser(user: User): void {
  if (hasRedirected) return;
  hasRedirected = true;

  const role = user.app_metadata?.role;
  const next = getNextParam();

  // Admin diarahkan ke admin.html, kecuali sengaja ingin membuka katalog/troli/riwayat
  if (role === "admin") {
    const adminTarget =
      next === "troli" || next === "riwayat" || next === "katalog"
        ? SAFE_NEXT_MAP[next]
        : "admin.html";
    window.location.replace(adminTarget);
    return;
  }

  // Pelanggan biasa tidak boleh diarahkan ke admin.html
  const customerTarget =
    isSafeNextKey(next) && next !== "admin"
      ? SAFE_NEXT_MAP[next]
      : "index.html";

  window.location.replace(customerTarget);
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi tidak sesuai.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.";
  }
  if (lower.includes("user already registered")) {
    return "Email ini sudah terdaftar. Silakan beralih ke mode Masuk.";
  }
  if (lower.includes("password should")) {
    return `Kata sandi belum memenuhi syarat keamanan: ${message}`;
  }
  const actionLabel = currentMode === "signup" ? "Gagal mendaftar" : "Gagal masuk";
  return `${actionLabel}: ${message}`;
}

function checkUrlAuthError(): boolean {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const errDesc =
    searchParams.get("error_description") || hashParams.get("error_description");
  const errCode = searchParams.get("error") || hashParams.get("error");
  const errMessage = errDesc || errCode;

  if (errMessage) {
    showAlert(`Login dibatalkan atau gagal: ${errMessage}`, "error");
    return true;
  }
  return false;
}

// === LOGIN OAUTH (GOOGLE & GITHUB) ===
async function handleOAuthLogin(
  provider: OAuthProvider,
  triggerBtn: HTMLButtonElement,
  label: string
): Promise<void> {
  clearAlert();
  setLoading(true, triggerBtn, `Menghubungkan ke ${label}...`);

  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: getOAuthCallbackUrl(),
    },
  });

  if (error) {
    setLoading(false);
    showAlert(`Gagal memulai login ${label}: ${error.message}`);
  }
}

// === LOGIN & DAFTAR EMAIL / GMAIL ===
async function handleEmailSubmit(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (!emailInput || !passwordInput) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showAlert("Harap isi alamat email dan kata sandi terlebih dahulu.", "info");
    return;
  }

  if (!emailInput.checkValidity()) {
    showAlert("Format alamat email tidak valid.", "info");
    return;
  }

  if (currentMode === "signup") {
    if (password.length < 6) {
      showAlert("Kata sandi minimal 6 karakter.", "info");
      return;
    }

    const confirmPassword = confirmPasswordInput?.value ?? "";
    if (password !== confirmPassword) {
      showAlert("Konfirmasi kata sandi tidak sama.", "error");
      return;
    }

    clearAlert();
    setLoading(true, emailSubmitBtn, "Membuat akun...");

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getOAuthCallbackUrl(),
      },
    });

    if (error) {
      setLoading(false);
      showAlert(translateAuthError(error.message));
      return;
    }

    // Jika Confirm email di Supabase dimatikan, sesi langsung aktif
    if (data.session && data.user) {
      redirectByUser(data.user);
      return;
    }

    setLoading(false);

    // Saat Confirm email aktif, email yang sudah terkonfirmasi mengembalikan identities kosong
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      showAlert(
        "Email ini kemungkinan sudah terdaftar. Silakan coba masuk atau gunakan akun Google.",
        "info"
      );
      return;
    }

    showAlert(
      "Akun berhasil dibuat. Silakan cek kotak masuk (atau folder spam) email Anda untuk klik tautan konfirmasi sebelum masuk.",
      "info"
    );
    emailForm?.reset();
    return;
  }

  clearAlert();
  setLoading(true, emailSubmitBtn, "Memeriksa akun...");

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    setLoading(false);
    showAlert(translateAuthError(error.message));
    return;
  }

  if (data.user) {
    redirectByUser(data.user);
  } else {
    setLoading(false);
    showAlert("Sesi login belum terbentuk. Silakan coba lagi.");
  }
}

// === CEK SESI & CALLBACK OAUTH ===
async function initAuthWatcher(): Promise<void> {
  const hasUrlError = checkUrlAuthError();

  // Dengarkan saat callback OAuth / verifikasi email selesai menukar token
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session) {
      window.setTimeout(async () => {
        const { data: userData, error } = await supabase.auth.getUser();
        if (!error && userData.user) {
          redirectByUser(userData.user);
        }
      }, 0);
    }
  });

  if (hasUrlError) return;

  // Validasi ke server Auth Supabase jika sesi sebelumnya sudah tersimpan
  const { data: userData, error } = await supabase.auth.getUser();
  if (!error && userData.user) {
    redirectByUser(userData.user);
  }
}

// === EVENT LISTENERS ===
if (btnGoogle) {
  btnGoogle.addEventListener("click", () => {
    handleOAuthLogin("google", btnGoogle, "Google");
  });
}

if (btnGithub) {
  btnGithub.addEventListener("click", () => {
    handleOAuthLogin("github", btnGithub, "GitHub");
  });
}

if (emailForm) {
  emailForm.addEventListener("submit", handleEmailSubmit);
}

if (authSwitchBtn) {
  authSwitchBtn.addEventListener("click", () => {
    setMode(currentMode === "login" ? "signup" : "login");
  });
}

if (togglePasswordBtn && passwordInput) {
  togglePasswordBtn.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-pressed", show ? "true" : "false");
    togglePasswordBtn.setAttribute(
      "aria-label",
      show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
    );
  });
}

initAuthWatcher();