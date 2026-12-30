<script setup lang="ts">
useHead({ title: 'Pengaturan Akun | Portofa' });
const apiBase = useApiBase();
const { user, fetchMe, updateProfile } = useAuth();
const { theme, toggleTheme } = useTheme();
const { locale, initLocale, setLocale, t } = useLocale();

const langOptions = [
  { label: 'Bahasa Indonesia', value: 'id' },
  { label: 'English', value: 'en' },
];

const profileForm = reactive({
  name: '',
  bio: '',
  portfolioUrl: '',
  avatarUrl: '',
  socialLinks: {
    instagram: '',
    x: '',
    facebook: '',
    youtube: '',
    linkedin: '',
  },
});
const savingProfile = ref(false);
const uploadingAvatar = ref(false);
const profileNotice = ref('');
const profileError = ref('');

watch(
  user,
  (u) => {
    if (u) {
      profileForm.name = u.name;
      profileForm.bio = u.bio || '';
      profileForm.portfolioUrl = u.portfolioUrl || '';
      profileForm.avatarUrl = u.avatarUrl || '';
      profileForm.socialLinks.instagram = u.socialLinks?.instagram || '';
      profileForm.socialLinks.x = u.socialLinks?.x || '';
      profileForm.socialLinks.facebook = u.socialLinks?.facebook || '';
      profileForm.socialLinks.youtube = u.socialLinks?.youtube || '';
      profileForm.socialLinks.linkedin = u.socialLinks?.linkedin || '';
    }
  },
  { immediate: true },
);

onMounted(() => {
  initLocale();
  if (!user.value) void fetchMe();
});

const MAX_AVATAR_BYTES = 1024 * 1024;
const CROP_BOX = 220;

const cropSrc = ref('');
const cropZoom = ref(1);
const cropX = ref(0);
const cropY = ref(0);
const imgNatural = reactive({ w: 0, h: 0 });
let dragging = false;
let dragStartX = 0;
let dragStartY = 0;
let originX = 0;
let originY = 0;

function getBaseScale() {
  if (!imgNatural.w || !imgNatural.h) return 1;
  return Math.max(CROP_BOX / imgNatural.w, CROP_BOX / imgNatural.h);
}

function clampOffsets(x: number, y: number, zoom = cropZoom.value) {
  const scale = getBaseScale() * zoom;
  const maxX = Math.max(0, (imgNatural.w * scale - CROP_BOX) / 2);
  const maxY = Math.max(0, (imgNatural.h * scale - CROP_BOX) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  };
}

const cropImgStyle = computed(() => {
  const scale = getBaseScale() * cropZoom.value;
  return {
    width: `${imgNatural.w * scale}px`,
    height: `${imgNatural.h * scale}px`,
    transform: `translate(calc(-50% + ${cropX.value}px), calc(-50% + ${cropY.value}px))`,
  };
});

function setZoom(nextZoom: number) {
  cropZoom.value = Math.min(3, Math.max(1, Number(nextZoom.toFixed(2))));
  const clamped = clampOffsets(cropX.value, cropY.value, cropZoom.value);
  cropX.value = clamped.x;
  cropY.value = clamped.y;
}

function onCropPointerDown(e: PointerEvent) {
  dragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  originX = cropX.value;
  originY = cropY.value;
  (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
}

function onCropPointerMove(e: PointerEvent) {
  if (!dragging) return;
  const clamped = clampOffsets(originX + (e.clientX - dragStartX), originY + (e.clientY - dragStartY));
  cropX.value = clamped.x;
  cropY.value = clamped.y;
}

function onCropPointerUp() {
  dragging = false;
}

function cancelCrop() {
  if (cropSrc.value) URL.revokeObjectURL(cropSrc.value);
  cropSrc.value = '';
  cropZoom.value = 1;
  cropX.value = 0;
  cropY.value = 0;
}

onBeforeUnmount(() => {
  if (cropSrc.value) URL.revokeObjectURL(cropSrc.value);
});

async function onAvatarChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || !user.value) return;

  profileNotice.value = '';
  profileError.value = '';

  if (file.size > MAX_AVATAR_BYTES) {
    profileError.value = 'Ukuran foto profil maksimal 1 MB.';
    return;
  }

  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (cropSrc.value) URL.revokeObjectURL(cropSrc.value);
    imgNatural.w = img.naturalWidth;
    imgNatural.h = img.naturalHeight;
    cropZoom.value = 1;
    cropX.value = 0;
    cropY.value = 0;
    cropSrc.value = url;
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    profileError.value = 'File gambar tidak dapat dibaca.';
  };
  img.src = url;
}

async function applyCropAndUpload() {
  if (!cropSrc.value || !user.value) return;
  uploadingAvatar.value = true;
  profileNotice.value = '';
  profileError.value = '';
  try {
    const outSize = 512;
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia.');

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = cropSrc.value;
    });

    const scale = getBaseScale() * cropZoom.value;
    const ratio = outSize / CROP_BOX;
    const drawW = imgNatural.w * scale * ratio;
    const drawH = imgNatural.h * scale * ratio;
    const drawX = outSize / 2 - drawW / 2 + cropX.value * ratio;
    const drawY = outSize / 2 - drawH / 2 + cropY.value * ratio;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9));
    if (!blob) throw new Error('Gagal memproses hasil crop.');
    if (blob.size > MAX_AVATAR_BYTES) {
      throw new Error('Hasil crop melebihi 1 MB. Kurangi zoom atau pilih gambar lain.');
    }

    const fd = new FormData();
    fd.append('file', blob, 'avatar.webp');
    const up = await $fetch<{ success: boolean; data: { thumbUrl: string; coverUrl: string } }>(
      `${apiBase}/media/upload?purpose=avatar`,
      {
        method: 'POST',
        body: fd,
        credentials: 'include',
      },
    );
    const nextUrl = up.data.thumbUrl || up.data.coverUrl;
    profileForm.avatarUrl = nextUrl;
    await updateProfile({
      name: profileForm.name.trim() || user.value.name,
      bio: profileForm.bio,
      portfolioUrl: profileForm.portfolioUrl,
      avatarUrl: nextUrl,
    });
    cancelCrop();
    profileNotice.value = 'Foto profil berhasil diperbarui.';
  } catch (err: any) {
    profileError.value = err?.data?.error?.message || err?.message || 'Gagal mengunggah foto profil.';
  } finally {
    uploadingAvatar.value = false;
  }
}

async function removeAvatar() {
  if (!user.value) return;
  uploadingAvatar.value = true;
  profileNotice.value = '';
  profileError.value = '';
  try {
    profileForm.avatarUrl = '';
    await updateProfile({
      name: profileForm.name.trim() || user.value.name,
      bio: profileForm.bio,
      portfolioUrl: profileForm.portfolioUrl,
      avatarUrl: '',
    });
    profileNotice.value = 'Foto profil dihapus.';
  } catch (err: any) {
    profileError.value = err?.data?.error?.message || 'Gagal menghapus foto profil.';
  } finally {
    uploadingAvatar.value = false;
  }
}

async function saveProfile() {
  savingProfile.value = true;
  profileNotice.value = '';
  profileError.value = '';
  try {
    await updateProfile({
      name: profileForm.name,
      bio: profileForm.bio,
      portfolioUrl: profileForm.portfolioUrl,
      socialLinks: {
        instagram: profileForm.socialLinks.instagram,
        x: profileForm.socialLinks.x,
        facebook: profileForm.socialLinks.facebook,
        youtube: profileForm.socialLinks.youtube,
        linkedin: profileForm.socialLinks.linkedin,
      },
    });
    profileNotice.value = t('Profil berhasil disimpan.', 'Profile saved.');
  } catch (err: any) {
    profileError.value = err?.data?.error?.message || t('Gagal menyimpan profil.', 'Failed to save profile.');
  } finally {
    savingProfile.value = false;
  }
}
</script>

<template>
  <div class="container settings-wrap">
    <h1>{{ t('Pengaturan', 'Settings') }}</h1>
    <p class="subtitle">{{ t('Kelola preferensi tampilan, bahasa, dan akun Portofa kamu.', 'Manage your appearance, language, and Portofa account.') }}</p>

    <div class="settings-grid">
      <section class="card panel">
        <h2>{{ t('Tampilan', 'Appearance') }}</h2>
        <p class="desc">{{ t('Pilih tema terang atau gelap sesuai kenyamanan mata saat bekerja.', 'Choose light or dark theme for your visual comfort.') }}</p>
        <div class="row-between">
          <span>{{ t('Tema saat ini:', 'Current theme:') }} <strong>{{ theme === 'dark' ? t('Gelap', 'Dark') : t('Terang', 'Light') }}</strong></span>
          <button type="button" class="btn btn-secondary" @click="toggleTheme($event)">
            {{ theme === 'dark' ? t('Aktifkan Mode Terang', 'Switch to Light') : t('Aktifkan Mode Gelap', 'Switch to Dark') }}
          </button>
        </div>

        <hr class="divider" />

        <div class="lang-block">
          <div>
            <h3>{{ t('Bahasa', 'Language') }}</h3>
            <p class="desc">{{ t('Pilih bahasa antarmuka yang ingin digunakan.', 'Choose your preferred interface language.') }}</p>
          </div>
          <div class="lang-select">
            <CustomSelect
              :model-value="locale"
              :options="langOptions"
              aria-label="Pilih bahasa"
              @update:model-value="setLocale($event as 'id' | 'en')"
            />
          </div>
        </div>
      </section>

      <section class="card panel">
        <h2>{{ t('Profil & Akun', 'Profile & Account') }}</h2>
        <form v-if="user" class="account-info" @submit.prevent="saveProfile">
          <div class="avatar-row">
            <img v-if="profileForm.avatarUrl" :src="profileForm.avatarUrl" :alt="user.name" class="avatar-preview" />
            <div v-else class="avatar-preview avatar-fallback">{{ user.name.slice(0, 2).toUpperCase() }}</div>
            <div class="avatar-actions">
              <label class="btn btn-secondary btn-sm upload-lbl">
                <span>{{ uploadingAvatar ? t('Mengunggah...', 'Uploading...') : t('Ubah Foto Profil', 'Change Photo') }}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="sr-only"
                  :disabled="uploadingAvatar"
                  @change="onAvatarChange"
                />
              </label>
              <button
                v-if="profileForm.avatarUrl"
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="uploadingAvatar"
                @click="removeAvatar"
              >
                {{ t('Hapus Foto', 'Remove Photo') }}
              </button>
              <span class="avatar-hint mono">{{ t('PNG/JPEG/WebP, maks 1 MB', 'PNG/JPEG/WebP, max 1 MB') }}</span>
            </div>
          </div>

          <div v-if="cropSrc" class="crop-box-wrap">
            <div
              class="crop-stage"
              @pointerdown="onCropPointerDown"
              @pointermove="onCropPointerMove"
              @pointerup="onCropPointerUp"
              @pointercancel="onCropPointerUp"
            >
              <img :src="cropSrc" alt="Pratinjau crop foto profil" class="crop-img" :style="cropImgStyle" draggable="false" />
              <div class="crop-ring" aria-hidden="true" />
            </div>
            <div class="crop-controls">
              <button type="button" class="btn btn-secondary btn-xs" aria-label="Zoom out" @click="setZoom(cropZoom - 0.15)">-</button>
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                :value="cropZoom"
                aria-label="Zoom foto profil"
                class="zoom-range"
                @input="setZoom(Number(($event.target as HTMLInputElement).value))"
              />
              <button type="button" class="btn btn-secondary btn-xs" aria-label="Zoom in" @click="setZoom(cropZoom + 0.15)">+</button>
              <span class="mono zoom-val">{{ cropZoom.toFixed(1) }}x</span>
            </div>
            <div class="crop-actions">
              <button type="button" class="btn btn-secondary btn-sm" :disabled="uploadingAvatar" @click="cancelCrop">{{ t('Batal', 'Cancel') }}</button>
              <button type="button" class="btn btn-primary btn-sm" :disabled="uploadingAvatar" @click="applyCropAndUpload">
                {{ uploadingAvatar ? t('Menyimpan...', 'Saving...') : t('Simpan Foto', 'Save Photo') }}
              </button>
            </div>
          </div>
          <div class="kv">
            <span class="muted">Email</span>
            <span class="mono">{{ user.email }}</span>
          </div>
          <div class="kv">
            <span class="muted">{{ t('Peran', 'Role') }}</span>
            <span class="mono">{{ user.role }}</span>
          </div>
          <label class="field">
            <span>{{ t('Nama Tampilan', 'Display Name') }}</span>
            <input v-model="profileForm.name" type="text" class="input" required />
          </label>
          <label class="field">
            <span>{{ t('Bio Singkat', 'Short Bio') }}</span>
            <textarea
              v-model="profileForm.bio"
              rows="2"
              class="input"
              :placeholder="t('Ceritakan keahlian atau fokus karyamu...', 'Tell others about your craft or creative focus...')"
            />
          </label>
          <label class="field">
            <span>{{ t('Tautan Website / Portofolio', 'Website / Portfolio Link') }}</span>
            <input v-model="profileForm.portfolioUrl" type="url" class="input" placeholder="https://portofolio-kamu.com" />
          </label>
          <div class="social-group">
            <span class="social-title">{{ t('Tautan Media Sosial (Opsional)', 'Social Media Links (Optional)') }}</span>
            <div class="social-grid">
              <label class="field">
                <span>Instagram</span>
                <input v-model="profileForm.socialLinks.instagram" type="url" class="input" placeholder="https://instagram.com/username" />
              </label>
              <label class="field">
                <span>X (Twitter)</span>
                <input v-model="profileForm.socialLinks.x" type="url" class="input" placeholder="https://x.com/username" />
              </label>
              <label class="field">
                <span>Facebook</span>
                <input v-model="profileForm.socialLinks.facebook" type="url" class="input" placeholder="https://facebook.com/username" />
              </label>
              <label class="field">
                <span>YouTube</span>
                <input v-model="profileForm.socialLinks.youtube" type="url" class="input" placeholder="https://youtube.com/@channel" />
              </label>
              <label class="field">
                <span>LinkedIn</span>
                <input v-model="profileForm.socialLinks.linkedin" type="url" class="input" placeholder="https://linkedin.com/in/username" />
              </label>
            </div>
          </div>
          <p v-if="profileNotice" class="ok-msg" role="status">{{ profileNotice }}</p>
          <p v-if="profileError" class="err-msg" role="alert">{{ profileError }}</p>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary" :disabled="savingProfile">
              {{ savingProfile ? t('Menyimpan...', 'Saving...') : t('Simpan Profil', 'Save Profile') }}
            </button>
            <NuxtLink :to="`/creators/${encodeURIComponent(user.id || user.name)}`" class="btn btn-secondary">
              {{ t('Lihat Profil Publik', 'View Public Profile') }}
            </NuxtLink>
          </div>
        </form>
        <div v-else class="account-info">
          <p class="desc">Kamu belum masuk ke akun Portofa.</p>
          <div>
            <NuxtLink to="/login" class="btn btn-primary">Masuk</NuxtLink>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.settings-wrap {
  padding-top: clamp(16px, 2.4vw, 32px);
}
.settings-wrap h1 {
  font-size: clamp(24px, 3vw, 30px);
  letter-spacing: -0.03em;
  margin-bottom: var(--s-xs);
}
.subtitle {
  color: var(--text-muted);
  margin-bottom: var(--s-xl);
}
.settings-grid {
  display: grid;
  grid-template-columns: minmax(280px, 380px) 1fr;
  gap: clamp(16px, 2vw, 24px);
  align-items: start;
}
.panel {
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.panel h2 {
  font-size: 16px;
}
.desc {
  font-size: 13.5px;
  color: var(--text-muted);
}
.row-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-md);
  flex-wrap: wrap;
}
.account-info {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}
.avatar-row {
  display: flex;
  align-items: center;
  gap: var(--s-md);
  margin-bottom: var(--s-xs);
}
.avatar-preview {
  width: 64px;
  height: 64px;
  border-radius: var(--r-full);
  object-fit: cover;
  flex-shrink: 0;
  background: var(--surface-soft);
}
.avatar-fallback {
  display: grid;
  place-items: center;
  background: var(--primary);
  color: #ffffff;
  font-weight: 700;
  font-size: 20px;
}
.avatar-actions {
  display: flex;
  align-items: center;
  gap: var(--s-xs);
  flex-wrap: wrap;
}
.upload-lbl {
  cursor: pointer;
}
.btn-sm {
  height: 32px;
  padding: 0 var(--s-md);
  font-size: 12.5px;
}
.avatar-hint {
  font-size: 11px;
  color: var(--text-muted);
  width: 100%;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}
.crop-box-wrap {
  padding: var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s-sm);
}
.crop-stage {
  position: relative;
  width: 220px;
  height: 220px;
  overflow: hidden;
  border-radius: var(--r-md);
  background: var(--surface-soft);
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.crop-stage:active {
  cursor: grabbing;
}
.crop-img {
  position: absolute;
  top: 50%;
  left: 50%;
  max-width: none;
  pointer-events: none;
}
.crop-ring {
  position: absolute;
  inset: 0;
  border-radius: var(--r-full);
  box-shadow: 0 0 0 999px rgba(10, 14, 24, 0.55), inset 0 0 0 2px rgba(255, 255, 255, 0.85);
  pointer-events: none;
}
.crop-controls {
  display: flex;
  align-items: center;
  gap: var(--s-xs);
  width: 100%;
  max-width: 260px;
}
.zoom-range {
  flex: 1;
  accent-color: var(--accent);
}
.zoom-val {
  font-size: 11.5px;
  color: var(--text-muted);
  min-width: 34px;
  text-align: right;
}
.btn-xs {
  height: 28px;
  min-width: 28px;
  padding: 0 8px;
  font-size: 13px;
}
.crop-actions {
  display: flex;
  gap: var(--s-xs);
}
.kv {
  display: flex;
  justify-content: space-between;
  padding: var(--s-xs) var(--s-sm);
  border-radius: var(--r-md);
  background: var(--surface-soft);
}
.muted {
  color: var(--text-muted);
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
  color: var(--text-muted);
}
.ok-msg {
  font-size: 12.5px;
  color: var(--blue);
}
.err-msg {
  font-size: 12.5px;
  color: var(--danger-text);
}
.btn-row {
  display: flex;
  gap: var(--s-sm);
  margin-top: var(--s-sm);
  flex-wrap: wrap;
}
.lang-block {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}
.lang-block h3 {
  font-size: 14.5px;
  margin-bottom: 4px;
}
.lang-select {
  max-width: 240px;
}
.social-group {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  margin-top: var(--s-xs);
}
.social-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--heading);
}
.social-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-sm);
}
@media (max-width: 820px) {
  .settings-grid,
  .social-grid {
    grid-template-columns: 1fr;
  }
}
</style>
