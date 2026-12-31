<script setup lang="ts">
import {
  CATEGORY_LIST,
  type ApiResponse,
  type CategoryMeta,
  type MediaUploadResult,
  type WorkCategory,
  type WorkItem,
} from '@portofa/shared';

const { t } = useLocale();
useHead({ title: computed(() => `${t('Publikasikan Karya', 'Publish a Work')} | Portofa`) });
const apiBase = useApiBase();
const router = useRouter();
const { user, fetchMe } = useAuth();

onMounted(() => {
  if (!user.value) void fetchMe();
});

const title = ref('');
const category = ref<WorkCategory>('game-indie');
const summary = ref('');
const description = ref('');
const tagsInput = ref('');
const externalUrl = ref('');
const repoUrl = ref('');
const metaPrimary = ref('');
const metaSecondary = ref('');

const coverImageUrl = ref('');
const uploadedInfo = ref<MediaUploadResult | null>(null);
const uploading = ref(false);
const dragging = ref(false);
const fileInputRef = ref<HTMLInputElement | null>(null);
const acceptedTerms = ref(false);
const submitting = ref(false);
const errorMsg = ref('');

const { data: catRes } = await useAsyncData('portofa-categories-submit', () =>
  $fetch<ApiResponse<CategoryMeta[]>>(`${apiBase}/categories`),
);
const categoryOptions = computed(() =>
  (catRes.value?.data?.length ? catRes.value.data : CATEGORY_LIST).map((c) => ({
    label: c.label,
    value: c.slug,
  })),
);

const metaLabels = computed(() => {
  switch (category.value) {
    case 'game-indie':
      return { first: 'Game Engine', p1: 'Godot 4, Unity, Unreal', second: 'Platform Target', p2: 'Windows, WebGL, Android' };
    case 'ui-ux-design':
      return { first: 'Tools Desain', p1: 'Figma, Framer', second: 'Tipe Proyek', p2: 'Design System, Mobile App' };
    case 'illustration-3d':
      return { first: 'Software', p1: 'Blender, Aseprite, Procreate', second: 'Resolusi / Polycount', p2: '4K / Low-poly' };
    case 'photography':
      return { first: 'Kamera / Lensa', p1: 'Fujifilm X-T5, 35mm f/1.4', second: 'Setting Eksposur', p2: 'ISO 400, 1/250s' };
    default:
      return { first: 'Tech Stack', p1: 'Nuxt, Express, MySQL', second: 'Lisensi / Status', p2: 'MIT / Open Source' };
  }
});

async function uploadFile(file: File) {
  errorMsg.value = '';
  if (file.size > 8 * 1024 * 1024) {
    errorMsg.value = 'Ukuran gambar cover maksimal 8 MB.';
    return;
  }
  uploading.value = true;
  try {
    const form = new FormData();
    form.append('file', file);
    const res = await $fetch<ApiResponse<MediaUploadResult>>(`${apiBase}/media/upload`, {
      method: 'POST',
      body: form,
      credentials: 'include',
    });
    if (res.success) {
      uploadedInfo.value = res.data;
      coverImageUrl.value = res.data.coverUrl;
    }
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal mengunggah gambar.';
  } finally {
    uploading.value = false;
  }
}

async function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await uploadFile(file);
}

async function onFileDrop(event: DragEvent) {
  dragging.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (file) await uploadFile(file);
}

async function submitWork() {
  errorMsg.value = '';
  if (title.value.trim().length < 3 || summary.value.trim().length < 10) {
    errorMsg.value = t('Judul minimal 3 karakter dan ringkasan minimal 10 karakter.', 'Title must be at least 3 characters and summary at least 10 characters.');
    return;
  }
  if (!acceptedTerms.value) {
    errorMsg.value = t('Centang persetujuan Ketentuan Publikasi Karya terlebih dahulu.', 'Please agree to the Publishing Terms before submitting.');
    return;
  }

  submitting.value = true;
  try {
    const tags = tagsInput.value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const metadata: Record<string, string> = {};
    if (metaPrimary.value.trim()) metadata[metaLabels.value.first] = metaPrimary.value.trim();
    if (metaSecondary.value.trim()) metadata[metaLabels.value.second] = metaSecondary.value.trim();

    const res = await $fetch<ApiResponse<WorkItem>>(`${apiBase}/works`, {
      method: 'POST',
      credentials: 'include',
      body: {
        title: title.value.trim(),
        category: category.value,
        summary: summary.value.trim(),
        description: description.value.trim() || summary.value.trim(),
        tags,
        externalUrl: externalUrl.value.trim() || undefined,
        repoUrl: repoUrl.value.trim() || undefined,
        coverImageUrl: coverImageUrl.value || undefined,
        metadata,
        acceptedTerms: acceptedTerms.value,
      },
    });
    if (res.success) {
      await router.push(`/works/${res.data.slug}`);
    }
  } catch (err: any) {
    errorMsg.value = err?.data?.error?.message || 'Gagal mengirim karya ke backend API.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="container narrow">
    <NuxtLink to="/" class="back-link mono">← {{ t('Kembali ke Explore', 'Back to Explore') }}</NuxtLink>

    <div v-if="!user" class="card form-card auth-gate">
      <h1>{{ t('Masuk Diperlukan', 'Sign In Required') }}</h1>
      <p class="subtitle">
        {{
          t(
            'Untuk mempublikasikan karya dan mengunggah gambar cover ke server, masuk atau daftar akun terlebih dahulu.',
            'Sign in or create an account to publish works and upload cover images.',
          )
        }}
      </p>
      <div class="gate-actions">
        <NuxtLink to="/login" class="btn btn-primary">{{ t('Masuk', 'Sign In') }}</NuxtLink>
        <NuxtLink to="/register" class="btn btn-secondary">{{ t('Daftar Akun', 'Sign Up') }}</NuxtLink>
      </div>
    </div>

    <div v-else class="card form-card">
      <h1>{{ t('Publikasikan Karya Baru', 'Publish a New Work') }}</h1>
      <p class="subtitle">
        {{ t('Masuk sebagai', 'Signed in as') }} <strong class="user-hl">{{ user.name }}</strong>.
        {{ t('Gambar cover otomatis dikonversi ke WebP tanpa data GPS.', 'Cover images are automatically optimized to WebP with GPS data stripped.') }}
      </p>

      <div v-if="errorMsg" class="error-box" role="alert">{{ errorMsg }}</div>

      <form class="form-grid" @submit.prevent="submitWork">
        <div class="col-left">
          <div class="drop-group">
            <span class="field-label">{{ t('Gambar Cover (PNG / JPEG / WebP, maks 8 MB)', 'Cover Image (PNG / JPEG / WebP, max 8 MB)') }}</span>
            <div
              class="dropzone"
              :class="{ active: dragging }"
              role="button"
              tabindex="0"
              aria-label="Unggah gambar cover dengan seret atau klik"
              @click="fileInputRef?.click()"
              @keydown.enter.prevent="fileInputRef?.click()"
              @keydown.space.prevent="fileInputRef?.click()"
              @dragover.prevent="dragging = true"
              @dragleave="dragging = false"
              @drop.prevent="onFileDrop"
            >
              <input
                id="work-cover"
                ref="fileInputRef"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                class="sr-input"
                @change="onFileSelected"
              />
              <span class="drop-title">
                {{
                  dragging
                    ? t('Lepaskan file di sini', 'Drop file here')
                    : t('Seret gambar ke sini atau klik untuk memilih', 'Drag an image here or click to browse')
                }}
              </span>
              <span class="mono drop-hint">{{ t('Otomatis dikonversi ke WebP & hapus EXIF GPS', 'Automatically converted to WebP & EXIF GPS stripped') }}</span>
            </div>
          </div>

          <div v-if="uploading" class="upload-status mono">{{ t('Mengoptimasi gambar ke WebP...', 'Optimizing image to WebP...') }}</div>
          <div v-else-if="uploadedInfo" class="preview-box">
            <img
              :src="uploadedInfo.coverUrl"
              :alt="title || 'Preview cover karya'"
              :width="uploadedInfo.width"
              :height="uploadedInfo.height"
              class="preview-img"
            />
            <span class="mono preview-meta tnum">
              WebP {{ uploadedInfo.width }}x{{ uploadedInfo.height }} · {{ Math.round(uploadedInfo.sizeBytes / 1024) }} KB
            </span>
          </div>

          <div class="row">
            <label for="work-ext">
              <span>{{ t('Link Demo / Prototype (opsional)', 'Demo / Prototype URL (optional)') }}</span>
              <input id="work-ext" v-model="externalUrl" type="url" class="input" placeholder="https://..." />
            </label>

            <label for="work-repo">
              <span>{{ t('Link Repository (opsional)', 'Repository URL (optional)') }}</span>
              <input id="work-repo" v-model="repoUrl" type="url" class="input" placeholder="https://github.com/..." />
            </label>
          </div>
        </div>

        <div class="col-right">
          <label for="work-title">
            <span>{{ t('Judul Karya *', 'Work Title *') }}</span>
            <input id="work-title" v-model="title" type="text" class="input" :placeholder="t('Mis. Prototype Game Petualangan', 'e.g. Indie Adventure Prototype')" required />
          </label>

          <div class="row">
            <div class="field-group">
              <span class="field-label">{{ t('Kategori *', 'Category *') }}</span>
              <CustomSelect v-model="category" :options="categoryOptions" aria-label="Pilih kategori karya" />
            </div>

            <label for="work-tags">
              <span>{{ t('Tags (pisahkan koma)', 'Tags (comma-separated)') }}</span>
              <input id="work-tags" v-model="tagsInput" type="text" class="input" placeholder="Nuxt, Express, MySQL" />
            </label>
          </div>

          <div class="row">
            <label for="meta-1">
              <span>{{ metaLabels.first }}</span>
              <input id="meta-1" v-model="metaPrimary" type="text" class="input" :placeholder="metaLabels.p1" />
            </label>
            <label for="meta-2">
              <span>{{ metaLabels.second }}</span>
              <input id="meta-2" v-model="metaSecondary" type="text" class="input" :placeholder="metaLabels.p2" />
            </label>
          </div>

          <label for="work-summary">
            <span>{{ t('Ringkasan Singkat *', 'Short Summary *') }}</span>
            <textarea
              id="work-summary"
              v-model="summary"
              rows="2"
              class="input"
              :placeholder="t('Jelaskan inti karya dalam 1-2 kalimat...', 'Summarize your work in 1-2 sentences...')"
              required
            />
          </label>

          <label for="work-desc">
            <span>{{ t('Deskripsi Lengkap', 'Full Description') }}</span>
            <textarea
              id="work-desc"
              v-model="description"
              rows="3"
              class="input"
              :placeholder="t('Ceritakan proses kreatif, tantangan teknis, atau fitur utama...', 'Share your creative process, technical challenges, or key features...')"
            />
          </label>

          <TermsConsentBox v-model="acceptedTerms" scope="publish" />

          <div class="actions">
            <NuxtLink to="/" class="btn btn-secondary">{{ t('Batal', 'Cancel') }}</NuxtLink>
            <button type="submit" class="btn btn-primary" :disabled="submitting || uploading || !acceptedTerms">
              {{ submitting ? t('Menyimpan...', 'Publishing...') : t('Publikasikan Karya', 'Publish Work') }}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.narrow {
  padding-top: clamp(16px, 2.2vw, 28px);
}
.back-link {
  display: inline-flex;
  align-items: center;
  margin-bottom: var(--s-md);
  color: var(--text);
  font-size: 13px;
}
.back-link:hover {
  color: var(--heading);
}
.form-card {
  background: var(--surface);
  padding: var(--s-xl);
  box-shadow: var(--elev-high);
}
.form-card h1 {
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.03em;
  color: var(--heading);
  margin-bottom: 4px;
}
.subtitle {
  color: var(--text);
  font-size: 13.5px;
  margin-bottom: var(--s-lg);
}
.user-hl {
  color: var(--heading);
}
.auth-gate {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.gate-actions {
  display: flex;
  gap: var(--s-sm);
}
.error-box {
  padding: var(--s-md) var(--s-lg);
  border-radius: var(--r-md);
  background: rgba(239, 68, 68, 0.1);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35);
  color: var(--danger-text);
  margin-bottom: var(--s-lg);
  font-size: 13px;
}
.upload-status {
  font-size: 13px;
  color: var(--blue);
}
.drop-group {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}
.field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--heading);
}
.dropzone {
  position: relative;
  border: 1px dashed var(--hairline);
  border-radius: var(--r-md);
  background: var(--bg);
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: var(--s-xs);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.dropzone:hover,
.dropzone.active {
  border-color: var(--blue);
  background: var(--surface-hover);
}
.sr-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
.drop-title {
  color: var(--heading);
  font-size: 13.5px;
}
.drop-hint {
  color: var(--text-muted);
  font-size: 12px;
}
.preview-box {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}
.preview-img {
  width: 100%;
  max-height: 260px;
  height: auto;
  object-fit: cover;
  border-radius: var(--r-md);
  box-shadow: var(--elev-low);
}
.preview-meta {
  font-size: 12px;
  color: var(--text-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.25fr);
  gap: var(--s-xl);
  align-items: start;
}
.col-left,
.col-right {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}
.field-group {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--s-md);
}
label {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
  font-size: 13px;
  font-weight: 500;
  color: var(--heading);
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--s-sm);
  margin-top: var(--s-xs);
}
@media (max-width: 900px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .row {
    grid-template-columns: 1fr;
  }
  .btn {
    min-height: 44px;
  }
}
</style>
