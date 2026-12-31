<script setup lang="ts">
const props = defineProps<{
  initialMode: 'login' | 'register';
}>();

const { login, register } = useAuth();
const { t } = useLocale();
const apiBase = useApiBase();
const route = useRoute();
const router = useRouter();

interface ShowcaseTile {
  title: string;
  category: string;
  coverImageUrl?: string;
  coverPattern?: string;
}

const fallbackTiles: ShowcaseTile[] = [
  { title: 'Dusk at the Station', category: 'Indie Game', coverPattern: 'linear-gradient(135deg,#1e1b4b,#ea580c)' },
  { title: 'Karsa UI System', category: 'UI/UX Design', coverPattern: 'linear-gradient(135deg,#0f172a,#0d9488)' },
  { title: 'Night Workshop 3D', category: '3D & Art', coverPattern: 'linear-gradient(135deg,#0c4a6e,#38bdf8)' },
  { title: 'Merbabu Morning Mist', category: 'Photography', coverPattern: 'linear-gradient(135deg,#451a03,#f59e0b)' },
  { title: 'Server Room IoT Node', category: 'Web & IoT', coverPattern: 'linear-gradient(135deg,#064e3b,#10b981)' },
  { title: 'Voxel Harbour Demo', category: 'Indie Game', coverPattern: 'linear-gradient(135deg,#312e81,#f97316)' },
];

const showcaseTiles = ref<ShowcaseTile[]>(fallbackTiles);
const showcaseColumns = computed(() => {
  const items = showcaseTiles.value.length ? showcaseTiles.value : fallbackTiles;
  return [0, 1, 2].map((colIdx) => ({
    dir: colIdx % 2 === 0 ? 'up' : 'down',
    items: [...items, ...items].map((_, i) => items[(i + colIdx * 2) % items.length]!),
  }));
});

onMounted(async () => {
  try {
    const res = await $fetch<{ success: boolean; data?: ShowcaseTile[] }>(`${apiBase}/works`);
    if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
      showcaseTiles.value = res.data.slice(0, 9);
    }
  } catch {
    // Tetap gunakan fallbackTiles
  }
});

const mode = ref<'login' | 'register'>(props.initialMode);
watch(
  () => props.initialMode,
  (val) => {
    mode.value = val;
  },
);

useHead({
  title: computed(() =>
    mode.value === 'login' ? `${t('Masuk', 'Sign In')} | Portofa` : `${t('Daftar Akun', 'Sign Up')} | Portofa`,
  ),
});

const name = ref('');
const email = ref('');
const password = ref('');
const showPassword = ref(false);
const role = ref<'creator' | 'player'>('creator');
const acceptedTerms = ref(false);
const submitting = ref(false);
const errorMsg = ref(typeof route.query.sso_error === 'string' ? route.query.sso_error : '');
const errorField = ref<'email' | 'password' | null>(null);
const shakingField = ref<'email' | 'password' | null>(null);

let shakeTimer: ReturnType<typeof setTimeout> | null = null;
let revertTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers() {
  if (shakeTimer) {
    clearTimeout(shakeTimer);
    shakeTimer = null;
  }
  if (revertTimer) {
    clearTimeout(revertTimer);
    revertTimer = null;
  }
}

async function triggerShake(field: 'email' | 'password') {
  clearTimers();
  errorField.value = field;
  shakingField.value = null;
  await nextTick();
  shakingField.value = field;
  shakeTimer = setTimeout(() => {
    shakingField.value = null;
  }, 300);
  revertTimer = setTimeout(() => {
    errorField.value = null;
  }, 3280);
}

onBeforeUnmount(clearTimers);

watch(email, () => {
  if (errorField.value === 'email') {
    clearTimers();
    errorField.value = null;
    shakingField.value = null;
    errorMsg.value = '';
  }
});

watch(password, () => {
  if (errorField.value === 'password') {
    clearTimers();
    errorField.value = null;
    shakingField.value = null;
    errorMsg.value = '';
  }
});

function switchMode(next: 'login' | 'register') {
  if (mode.value === next) return;
  clearTimers();
  errorMsg.value = '';
  errorField.value = null;
  shakingField.value = null;
  mode.value = next;
  if (import.meta.client) {
    window.history.replaceState({}, '', next === 'login' ? '/login' : '/register');
  }
}

const passwordSteps = computed(() => {
  const val = password.value;
  return [
    { id: 1, label: t('6+ kar', '6+ chars'), done: val.length >= 6 },
    { id: 2, label: 'A-Z', done: /[A-Z]/.test(val) },
    { id: 3, label: '0-9 & !@#', done: /\d/.test(val) && /[^A-Za-z0-9]/.test(val) },
  ];
});

const currentStepIndex = computed(() => {
  const idx = passwordSteps.value.findIndex((s) => !s.done);
  return idx === -1 ? 3 : idx;
});

const isPasswordValid = computed(() => passwordSteps.value.every((s) => s.done));

async function onSubmitLogin() {
  errorMsg.value = '';
  errorField.value = null;
  submitting.value = true;
  try {
    await login({ email: email.value.trim(), password: password.value });
    await router.push('/');
  } catch (err: any) {
    const code = err?.data?.error?.code;
    errorMsg.value =
      err?.data?.error?.message ||
      t('Gagal masuk. Periksa kembali email dan password Anda.', 'Sign-in failed. Please check your email and password.');
    if (code === 'EMAIL_NOT_FOUND') {
      void triggerShake('email');
    } else if (code === 'WRONG_PASSWORD') {
      void triggerShake('password');
    }
  } finally {
    submitting.value = false;
  }
}

async function onSubmitRegister() {
  errorMsg.value = '';
  if (!isPasswordValid.value) {
    errorMsg.value = t('Selesaikan seluruh 3 tahap syarat password terlebih dahulu.', 'Please complete all 3 password requirements.');
    return;
  }
  if (!acceptedTerms.value) {
    errorMsg.value = t('Centang persetujuan Syarat & Ketentuan terlebih dahulu.', 'Please accept the Terms & Conditions to continue.');
    return;
  }
  submitting.value = true;
  try {
    await register({
      name: name.value.trim(),
      email: email.value.trim(),
      password: password.value,
      role: role.value,
      acceptedTerms: acceptedTerms.value,
    });
    await router.push('/');
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || t('Pendaftaran gagal.', 'Registration failed.');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="container auth-shell">
    <aside class="auth-aside" aria-hidden="true">
      <div class="showcase-bg">
        <div v-for="(col, cIdx) in showcaseColumns" :key="cIdx" class="bg-col" :class="col.dir">
          <div
            v-for="(tile, tIdx) in col.items"
            :key="`${cIdx}-${tIdx}`"
            class="bg-tile"
            :style="{ background: tile.coverPattern || 'linear-gradient(135deg, #0f172a, #fe6601)' }"
          >
            <img v-if="tile.coverImageUrl" :src="tile.coverImageUrl" alt="" loading="lazy" />
            <div class="bg-tile-meta">
              <div class="bg-tile-cat mono">{{ tile.category }}</div>
              <div class="bg-tile-title">{{ tile.title }}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="aside-scrim" />

      <div class="aside-content">
        <div class="aside-badge mono">PORTOFA COMMUNITY</div>
        <h2 class="aside-title">
          {{ t('Pamerkan Karya. Bagikan Prosesnya.', 'Showcase Works. Share the Process.') }}
        </h2>
        <p class="aside-desc">
          {{
            t(
              'Ruang kurasi kreatif untuk kreator game indie, desainer UI/UX, ilustrator 3D, fotografer, dan developer.',
              'A curated showcase hub for indie game creators, UI/UX designers, 3D artists, photographers, and builders.',
            )
          }}
        </p>
        <div class="aside-points">
          <div class="aside-point">
            <span class="point-dot" />
            <span>{{ t('5 kategori kreatif lintas disiplin', '5 cross-disciplinary creative categories') }}</span>
          </div>
          <div class="aside-point">
            <span class="point-dot" />
            <span>{{ t('Catatan devlog & umpan balik terstruktur', 'Devlog timeline & structured feedback') }}</span>
          </div>
          <div class="aside-point">
            <span class="point-dot" />
            <span>{{ t('Kolaborasi langsung dengan kreator', 'Direct collaboration & creator inquiries') }}</span>
          </div>
        </div>
      </div>
    </aside>

    <div class="auth-wrap">
      <div class="card auth-card">
      <div class="mode-switch" role="tablist" :aria-label="t('Pilih mode autentikasi', 'Authentication mode')">
        <span class="mode-indicator" :class="{ right: mode === 'register' }" aria-hidden="true" />
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'login'"
          class="mode-btn"
          :class="{ active: mode === 'login' }"
          @click="switchMode('login')"
        >
          {{ t('Masuk', 'Sign In') }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'register'"
          class="mode-btn"
          :class="{ active: mode === 'register' }"
          @click="switchMode('register')"
        >
          {{ t('Daftar', 'Sign Up') }}
        </button>
      </div>

      <Transition name="auth-pane" mode="out-in">
        <div :key="mode" class="auth-pane-inner">
          <div class="auth-head">
            <h1>{{ mode === 'login' ? t('Masuk ke Portofa', 'Sign in to Portofa') : t('Daftar Akun Portofa', 'Create your Portofa account') }}</h1>
            <p class="subtitle">
              {{
                mode === 'login'
                  ? t(
                      'Gunakan akun kreator atau player untuk mempublikasikan karya dan berinteraksi.',
                      'Use your creator or player account to publish works and join the community.',
                    )
                  : t(
                      'Buat akun untuk mengunggah karya, mencatat devlog, dan memberi masukan.',
                      'Join to publish your works, share devlogs, and give constructive feedback.',
                    )
              }}
            </p>
          </div>

          <div v-if="errorMsg && !errorField" class="error-box" role="alert">{{ errorMsg }}</div>

          <form v-if="mode === 'login'" class="form" @submit.prevent="onSubmitLogin">
            <div class="field-block t-input-wrap" :class="{ 'is-error': errorField === 'email' }">
              <label for="login-email" class="field-lbl">{{ t('Email', 'Email address') }}</label>
              <input
                id="login-email"
                v-model="email"
                type="email"
                class="input t-input"
                :class="{ 'is-error': errorField === 'email', 'is-shaking': shakingField === 'email' }"
                placeholder="name@example.com"
                required
              />
              <span class="field-hint t-error-msg">
                {{ t('Email ini belum terdaftar di Portofa.', 'No account found with this email.') }}
              </span>
            </div>

            <div class="field-block t-input-wrap" :class="{ 'is-error': errorField === 'password' }">
              <label for="login-password" class="field-lbl">Password</label>
              <div class="pw-wrap">
                <input
                  id="login-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  class="input pw-input t-input"
                  :class="{ 'is-error': errorField === 'password', 'is-shaking': shakingField === 'password' }"
                  :placeholder="t('Minimal 6 karakter', 'At least 6 characters')"
                  required
                />
                <button
                  type="button"
                  class="pw-toggle"
                  :aria-label="showPassword ? t('Sembunyikan password', 'Hide password') : t('Lihat password', 'Show password')"
                  @click="showPassword = !showPassword"
                >
                  <span class="t-icon-swap" :data-state="showPassword ? 'b' : 'a'">
                    <svg class="t-icon" data-icon="a" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M1.7 12C2.7 9.2 6.8 4.9 12 4.9S21.3 9.2 22.3 12c-1 2.8-5.1 7.1-10.3 7.1S2.7 14.8 1.7 12Z" stroke="currentColor" stroke-width="1.7"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7"/>
                    </svg>
                    <svg class="t-icon" data-icon="b" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M3 3L21 21M10.6 10.6A2 2 0 0 0 13.4 13.4M9.9 5.1A10.4 10.4 0 0 1 12 4.9c5.2 0 9.3 4.3 10.3 7.1a11.7 11.7 0 0 1-4.1 4.9M6.6 6.6A11.8 11.8 0 0 0 1.7 12c1 2.8 5.1 7.1 10.3 7.1 1.7 0 3.3-.4 4.7-1.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                    </svg>
                  </span>
                </button>
              </div>
              <div class="pw-foot">
                <span class="field-hint t-error-msg">
                  {{ t('Password tidak cocok dengan akun ini.', 'Incorrect password for this account.') }}
                </span>
                <NuxtLink to="/forgot-password" class="forgot-link">
                  {{ t('Lupa password?', 'Forgot password?') }}
                </NuxtLink>
              </div>
            </div>

            <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting">
              {{ submitting ? t('Memproses...', 'Signing in...') : t('Masuk', 'Sign In') }}
            </button>
          </form>

          <form v-else class="form" @submit.prevent="onSubmitRegister">
            <div class="name-email-row">
              <div class="field-block">
                <label for="reg-name" class="field-lbl">{{ t('Nama Tampilan', 'Display Name') }}</label>
                <input id="reg-name" v-model="name" type="text" class="input" :placeholder="t('Nama kamu', 'Your name')" required />
              </div>

              <div class="field-block">
                <label for="reg-email" class="field-lbl">{{ t('Email', 'Email address') }}</label>
                <input id="reg-email" v-model="email" type="email" class="input" placeholder="name@example.com" required />
              </div>
            </div>

            <div class="field-block">
              <span class="field-lbl">{{ t('Peran Utama', 'Primary Role') }}</span>
              <div class="role-toggle" role="radiogroup" :aria-label="t('Pilih peran utama', 'Select primary role')">
                <button
                  type="button"
                  role="radio"
                  :aria-checked="role === 'creator'"
                  class="role-option"
                  :class="{ active: role === 'creator' }"
                  @click="role = 'creator'"
                >
                  <span class="role-title">Creator</span>
                  <span class="role-desc">{{ t('Unggah karya & devlog', 'Publish works & devlogs') }}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  :aria-checked="role === 'player'"
                  class="role-option"
                  :class="{ active: role === 'player' }"
                  @click="role = 'player'"
                >
                  <span class="role-title">Player</span>
                  <span class="role-desc">{{ t('Ulas & apresiasi karya', 'Explore & review works') }}</span>
                </button>
              </div>
            </div>

            <div class="field-block">
              <label for="reg-password" class="field-lbl">Password</label>
              <div class="pw-wrap">
                <input
                  id="reg-password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  class="input pw-input"
                  :placeholder="t('Ketik untuk memenuhi 3 tahap', 'Meet all 3 requirements below')"
                  required
                />
                <button
                  type="button"
                  class="pw-toggle"
                  :aria-label="showPassword ? t('Sembunyikan password', 'Hide password') : t('Lihat password', 'Show password')"
                  @click="showPassword = !showPassword"
                >
                  <span class="t-icon-swap" :data-state="showPassword ? 'b' : 'a'">
                    <svg class="t-icon" data-icon="a" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M1.7 12C2.7 9.2 6.8 4.9 12 4.9S21.3 9.2 22.3 12c-1 2.8-5.1 7.1-10.3 7.1S2.7 14.8 1.7 12Z" stroke="currentColor" stroke-width="1.7"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7"/>
                    </svg>
                    <svg class="t-icon" data-icon="b" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M3 3L21 21M10.6 10.6A2 2 0 0 0 13.4 13.4M9.9 5.1A10.4 10.4 0 0 1 12 4.9c5.2 0 9.3 4.3 10.3 7.1a11.7 11.7 0 0 1-4.1 4.9M6.6 6.6A11.8 11.8 0 0 0 1.7 12c1 2.8 5.1 7.1 10.3 7.1 1.7 0 3.3-.4 4.7-1.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                    </svg>
                  </span>
                </button>
              </div>
              <div class="pw-steps" aria-live="polite">
                <div class="pw-progress-track">
                  <div class="pw-progress-fill" :style="{ width: `${(passwordSteps.filter((s) => s.done).length / 3) * 100}%` }" />
                </div>
                <div class="pw-step-list">
                  <div
                    v-for="(step, idx) in passwordSteps"
                    :key="step.id"
                    class="pw-step"
                    :class="{ done: step.done, active: !step.done && idx === currentStepIndex }"
                  >
                    <span class="step-num mono tnum">{{ step.done ? '✓' : step.id }}</span>
                    <span class="step-text">{{ step.label }}</span>
                  </div>
                </div>
              </div>
            </div>

            <TermsConsentBox v-model="acceptedTerms" scope="register" />

            <button type="submit" class="btn btn-primary submit-btn" :disabled="submitting || !isPasswordValid || !acceptedTerms">
              {{ submitting ? t('Mendaftar...', 'Creating account...') : t('Buat Akun', 'Create Account') }}
            </button>
          </form>

          <div class="sso-divider"><span>{{ t('atau', 'or') }}</span></div>

          <a
            :href="mode === 'login' ? `${apiBase}/auth/google` : `${apiBase}/auth/google?role=${role}`"
            class="btn btn-secondary google-btn"
          >
            <img src="/images/google-logo.png" alt="" width="18" height="18" aria-hidden="true" />
            <span>{{ mode === 'login' ? t('Masuk dengan Google', 'Continue with Google') : t('Daftar dengan Google', 'Continue with Google') }}</span>
          </a>

          <p class="switch-link">
            {{ mode === 'login' ? t('Belum punya akun?', "Don't have an account?") : t('Sudah punya akun?', 'Already have an account?') }}
            <button type="button" class="switch-btn" @click="switchMode(mode === 'login' ? 'register' : 'login')">
              {{ mode === 'login' ? t('Daftar sekarang', 'Sign up') : t('Masuk di sini', 'Sign in') }}
            </button>
          </p>
        </div>
      </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-shell {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 480px);
  align-items: start;
  gap: clamp(24px, 4vw, 56px);
  padding-top: var(--s-xl);
  padding-bottom: var(--s-2xl);
}
.auth-aside {
  position: relative;
  overflow: hidden;
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--elev-high);
  min-height: 540px;
  padding: clamp(28px, 3.5vw, 44px);
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
}
.showcase-bg {
  position: absolute;
  inset: -24px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  transform: rotate(-4deg) scale(1.04);
  opacity: 0.72;
  pointer-events: none;
}
.bg-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  will-change: transform;
}
.bg-col.up {
  animation: authDriftUp 28s linear infinite;
}
.bg-col.down {
  animation: authDriftDown 32s linear infinite;
}
@keyframes authDriftUp {
  0% { transform: translateY(0); }
  100% { transform: translateY(-50%); }
}
@keyframes authDriftDown {
  0% { transform: translateY(-50%); }
  100% { transform: translateY(0); }
}
.bg-tile {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.16);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 12px;
  color: #ffffff;
}
.bg-tile img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.bg-tile::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 35%, rgba(10, 15, 28, 0.78) 100%);
}
.bg-tile-meta {
  position: relative;
  z-index: 1;
  font-size: 11px;
  line-height: 1.3;
}
.bg-tile-cat {
  font-size: 9.5px;
  opacity: 0.85;
  text-transform: uppercase;
}
.bg-tile-title {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aside-scrim {
  position: absolute;
  inset: 0;
  background: var(--aside-scrim);
  backdrop-filter: blur(2px);
  pointer-events: none;
}
.aside-content {
  position: relative;
  z-index: 2;
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.aside-badge {
  display: inline-flex;
  align-self: flex-start;
  padding: 5px 12px;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--accent);
  box-shadow: var(--elev-low);
  font-size: 11.5px;
  letter-spacing: 0.06em;
}
.aside-title {
  font-size: clamp(28px, 3vw, 40px);
  line-height: 1.12;
  letter-spacing: -0.04em;
}
.aside-desc {
  color: var(--text);
  font-size: 15px;
  line-height: 1.6;
  max-width: 48ch;
}
.aside-points {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 4px;
}
.aside-point {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--heading);
  font-size: 14px;
}
.point-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--r-full);
  background: var(--blue);
  flex-shrink: 0;
}
.auth-wrap {
  width: 100%;
  min-width: 0;
}
.auth-card {
  width: 100%;
  background: var(--surface);
  padding: clamp(20px, 2.5vw, 28px);
  box-shadow: var(--elev-high);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
@media (max-width: 900px) {
  .auth-shell {
    grid-template-columns: 1fr;
    min-height: auto;
    justify-items: center;
  }
  .auth-aside {
    display: none;
  }
  .auth-wrap {
    max-width: 500px;
  }
}
.mode-switch {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  border-radius: var(--r-full);
  background: var(--bg);
  box-shadow: var(--elev-low);
}
.mode-indicator {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc(50% - 4px);
  height: calc(100% - 8px);
  border-radius: var(--r-full);
  background: var(--surface-soft);
  box-shadow: var(--elev-low);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.mode-indicator.right {
  transform: translateX(100%);
}
.mode-btn {
  position: relative;
  z-index: 1;
  height: 34px;
  border: 0;
  border-radius: var(--r-full);
  background: transparent;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 500;
  transition: color 0.2s ease;
}
.mode-btn.active {
  color: var(--heading);
}
.auth-pane-inner {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.auth-pane-enter-active,
.auth-pane-leave-active {
  transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.auth-pane-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.auth-pane-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
.auth-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.auth-head h1 {
  font-size: 22px;
  letter-spacing: -0.04em;
}
.subtitle {
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.45;
}
.error-box {
  padding: 12px 14px;
  border-radius: var(--r-md);
  background: rgba(239, 68, 68, 0.1);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35);
  color: var(--danger-text);
  font-size: 13px;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.name-email-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
@media (max-width: 480px) {
  .name-email-row {
    grid-template-columns: 1fr;
  }
}
.field-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.field-lbl {
  color: var(--heading);
  font-size: 13px;
  font-weight: 500;
}
.field-hint {
  font-size: 12px;
  color: var(--danger-text);
  max-height: 0;
  overflow: hidden;
  transition: max-height 0.2s ease, opacity 0.2s ease;
}
.t-input-wrap.is-error .field-hint {
  max-height: 22px;
}
.role-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-sm);
}
.role-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--r-md);
  background: var(--bg);
  color: var(--text);
  box-shadow: var(--elev-low);
  text-align: left;
  transition: background-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s var(--ease-fluid);
}
.role-option:hover {
  background: var(--surface-hover);
}
.role-option.active {
  background: var(--surface-soft);
  color: var(--heading);
  box-shadow: 0 0 0 1.5px var(--primary-hover);
}
.role-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--heading);
}
.role-desc {
  font-size: 11.5px;
  color: var(--text-muted);
}
.pw-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.pw-input {
  width: 100%;
  padding-right: 42px;
}
.pw-toggle {
  position: absolute;
  right: 8px;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: var(--r-full);
  background: transparent;
  color: var(--text-muted);
  display: grid;
  place-items: center;
}
.pw-toggle:hover {
  color: var(--heading);
  background: var(--surface-soft);
}
.pw-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.forgot-link {
  font-size: 12.5px;
  color: var(--text-muted);
  white-space: nowrap;
  margin-left: auto;
}
.forgot-link:hover {
  color: var(--heading);
  text-decoration: underline;
}
.pw-steps {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
  margin-top: 4px;
}
.pw-progress-track {
  height: 4px;
  border-radius: var(--r-full);
  background: var(--surface-soft);
  overflow: hidden;
}
.pw-progress-fill {
  height: 100%;
  border-radius: var(--r-full);
  background: var(--blue);
  transition: width 0.28s var(--ease-fluid);
}
.pw-step-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.pw-step {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--text-muted);
  transition: color 0.2s ease, transform 0.2s ease;
}
.pw-step.active {
  color: var(--heading);
}
.pw-step.done {
  color: var(--blue);
}
.step-num {
  width: 20px;
  height: 20px;
  border-radius: var(--r-full);
  display: grid;
  place-items: center;
  font-size: 11px;
  background: var(--surface-soft);
  color: var(--text-muted);
  flex-shrink: 0;
  transition: background-color 0.2s ease, color 0.2s ease;
}
.pw-step.active .step-num {
  box-shadow: 0 0 0 1px var(--heading);
  color: var(--heading);
}
.pw-step.done .step-num {
  background: var(--blue);
  color: #ffffff;
}
.submit-btn,
.google-btn {
  width: 100%;
  min-height: 40px;
}
.google-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-sm);
}
.sso-divider {
  display: flex;
  align-items: center;
  gap: var(--s-sm);
  color: var(--text-muted);
  font-size: 12px;
}
.sso-divider::before,
.sso-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--hairline);
}
.switch-link {
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}
.switch-btn {
  border: 0;
  background: transparent;
  padding: 0;
  margin-left: 4px;
  font-size: 13px;
  color: var(--heading);
  text-decoration: underline;
  cursor: pointer;
}
</style>
