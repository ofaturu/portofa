<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse, type WorkItem } from '@portofa/shared';

const route = useRoute();
const router = useRouter();
const apiBase = useApiBase();
const { t } = useLocale();
const reqHeaders = import.meta.server ? useRequestHeaders(['cookie']) : undefined;
const { user, fetchMe } = useAuth();
const slug = computed(() => String(route.params.slug));

onMounted(() => {
  if (!user.value) void fetchMe();
});

const { data: res, error, refresh } = await useAsyncData(`work-${slug.value}`, () =>
  $fetch<ApiResponse<WorkItem>>(`${apiBase}/works/${slug.value}`, {
    credentials: 'include',
    headers: reqHeaders,
  }),
);

const work = computed(() => res.value?.data);
useHead({
  title: computed(() => (work.value ? `${work.value.title} | Portofa` : 'Detail Karya | Portofa')),
});
const isOwner = computed(
  () => Boolean(user.value && work.value && (user.value.id === work.value.authorId || user.value.role === 'admin')),
);
const categoryInfo = computed(() =>
  CATEGORY_LIST.find((c) => c.slug === work.value?.category),
);

const submittingComment = ref(false);
const submittingDevlog = ref(false);
const deleting = ref(false);
const confirmDelete = ref(false);
const ratingBusy = ref(false);
const bookmarkBusy = ref(false);
const showReport = ref(false);
const reportReason = ref('');
const reportStatus = ref('');
const interactionError = ref('');

function onUpvoteUpdated(payload: { upvotes: number; hasUpvoted: boolean; trendingScore: number }) {
  if (!work.value) return;
  work.value.upvotes = payload.upvotes;
  work.value.hasUpvoted = payload.hasUpvoted;
  work.value.trendingScore = payload.trendingScore;
}

async function submitComment(payload: { authorName?: string; body: string }) {
  if (!work.value || payload.body.trim().length < 3 || submittingComment.value) return;
  interactionError.value = '';
  submittingComment.value = true;
  try {
    await $fetch(`${apiBase}/works/${work.value.id}/comments`, {
      method: 'POST',
      credentials: 'include',
      body: {
        authorName: payload.authorName || 'Pengunjung',
        body: payload.body.trim(),
      },
    });
    await refresh();
  } catch (err: any) {
    interactionError.value = err?.data?.error?.message || 'Gagal mengirim komentar.';
  } finally {
    submittingComment.value = false;
  }
}

async function submitDevlog(payload: { title: string; versionTag?: string; content: string }) {
  if (!work.value || payload.title.length < 3 || payload.content.length < 5) return;
  interactionError.value = '';
  submittingDevlog.value = true;
  try {
    await $fetch(`${apiBase}/works/${work.value.id}/devlogs`, {
      method: 'POST',
      credentials: 'include',
      body: payload,
    });
    await refresh();
  } catch (err: any) {
    interactionError.value = err?.data?.error?.message || 'Gagal menambahkan devlog.';
  } finally {
    submittingDevlog.value = false;
  }
}

async function deleteWork() {
  if (!work.value || deleting.value) return;
  interactionError.value = '';
  deleting.value = true;
  try {
    await $fetch(`${apiBase}/works/${work.value.id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    await router.push('/');
  } catch (err: any) {
    interactionError.value = err?.data?.error?.message || 'Gagal menghapus karya.';
  } finally {
    deleting.value = false;
  }
}

async function rateWork(score: number) {
  if (!work.value || ratingBusy.value) return;
  interactionError.value = '';
  ratingBusy.value = true;
  try {
    const out = await $fetch<
      ApiResponse<{ rating: number; ratingCount: number; userRating: number; trendingScore: number }>
    >(`${apiBase}/works/${work.value.id}/rating`, {
      method: 'POST',
      credentials: 'include',
      body: { score },
    });
    if (out.success) {
      work.value.rating = out.data.rating;
      work.value.ratingCount = out.data.ratingCount;
      work.value.userRating = out.data.userRating;
      work.value.trendingScore = out.data.trendingScore;
    }
  } catch (err: any) {
    interactionError.value = err?.data?.error?.message || 'Masuk terlebih dahulu untuk memberi rating.';
  } finally {
    ratingBusy.value = false;
  }
}

async function toggleBookmark() {
  if (!work.value || bookmarkBusy.value) return;
  interactionError.value = '';
  bookmarkBusy.value = true;
  try {
    const out = await $fetch<ApiResponse<{ hasBookmarked: boolean }>>(
      `${apiBase}/works/${work.value.id}/bookmark`,
      { method: 'POST', credentials: 'include' },
    );
    if (out.success) {
      work.value.hasBookmarked = out.data.hasBookmarked;
    }
  } catch (err: any) {
    interactionError.value = err?.data?.error?.message || 'Masuk terlebih dahulu untuk menyimpan koleksi.';
  } finally {
    bookmarkBusy.value = false;
  }
}

async function submitReport() {
  if (!work.value || reportReason.value.trim().length < 5) return;
  interactionError.value = '';
  try {
    await $fetch(`${apiBase}/works/${work.value.id}/report`, {
      method: 'POST',
      credentials: 'include',
      body: { reason: reportReason.value.trim() },
    });
    reportReason.value = '';
    showReport.value = false;
    reportStatus.value = 'Laporan diterima dan diteruskan ke admin.';
  } catch (err: any) {
    interactionError.value = err?.data?.error?.message || 'Gagal mengirim laporan.';
  }
}
</script>

<template>
  <div class="container detail-page">
    <NuxtLink to="/" class="back-link mono">← {{ t('Kembali ke Explore', 'Back to Explore') }}</NuxtLink>

    <div v-if="error || !work" class="card empty">
      <h2>{{ t('Karya tidak ditemukan', 'Work not found') }}</h2>
      <p>{{ t('Pastikan backend Express berjalan dan tautan karya benar.', 'Make sure the backend API is running and the URL is valid.') }}</p>
    </div>

    <div v-else class="detail-layout">
      <article class="main-col">
        <div class="banner card">
          <img
            v-if="work.coverImageUrl"
            :src="work.coverImageUrl"
            :alt="work.title"
            width="1200"
            height="675"
            class="banner-cover"
          />
          <span class="badge mono">{{ categoryInfo?.label || work.category }}</span>
          <h1>{{ work.title }}</h1>
          <p>{{ work.summary }}</p>
        </div>

        <section class="card section">
          <h2>{{ t('Tentang Karya', 'About This Work') }}</h2>
          <p class="desc">{{ work.description }}</p>
          <div class="tags">
            <span v-for="t in work.tags" :key="t" class="tag mono">#{{ t }}</span>
          </div>
          <div v-if="work.externalUrl || work.repoUrl" class="links">
            <a
              v-if="work.externalUrl"
              :href="work.externalUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-primary"
            >
              {{ t('Buka Demo / Prototype', 'Open Live Demo') }} ↗
            </a>
            <a
              v-if="work.repoUrl"
              :href="work.repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-secondary"
            >
              Source Code ↗
            </a>
          </div>
        </section>

        <DevlogArticle
          :devlogs="work.devlogs"
          :comments="work.comments"
          :is-owner="isOwner"
          :user-name="user?.name"
          :submitting-devlog="submittingDevlog"
          :submitting-comment="submittingComment"
          @add-devlog="submitDevlog"
          @add-comment="submitComment"
        />
      </article>

      <aside class="side-col">
        <div class="card section sticky">
          <NuxtLink
            :to="`/creators/${encodeURIComponent(work.authorId || work.authorName)}`"
            class="author-box"
          >
            <img
              v-if="work.authorAvatarUrl"
              :src="work.authorAvatarUrl"
              :alt="work.authorName"
              class="avatar avatar-img"
            />
            <div v-else class="avatar mono">{{ work.authorName.slice(0, 1).toUpperCase() }}</div>
            <div>
              <strong class="author-name">{{ work.authorName }}</strong>
              <div class="muted mono" style="font-size: 12px">{{ work.authorRole }}</div>
            </div>
          </NuxtLink>

          <UpvoteButton
            :work-id="work.id"
            :upvotes="work.upvotes"
            :has-upvoted="work.hasUpvoted"
            @updated="onUpvoteUpdated"
          />

          <button
            type="button"
            class="btn btn-secondary upvote-btn"
            :disabled="bookmarkBusy"
            @click="toggleBookmark"
          >
            {{ work.hasBookmarked ? t('Tersimpan di Koleksi', 'Saved to Collection') : t('Simpan ke Koleksi', 'Save to Collection') }}
          </button>

          <StarRatingSlider
            :model-value="work.userRating || 0"
            :disabled="ratingBusy"
            @select="rateWork"
          />

          <p v-if="interactionError" class="inter-err" role="alert">{{ interactionError }}</p>
          <p v-if="reportStatus" class="inter-ok" role="status">{{ reportStatus }}</p>

          <hr class="divider" />

          <div class="metrics mono tnum">
            <div>
              <span class="muted">Score</span>
              <strong class="score-accent">{{ work.trendingScore }}</strong>
            </div>
            <div>
              <span class="muted">Rating</span>
              <strong>★ {{ work.rating.toFixed(1) }}</strong>
            </div>
            <div>
              <span class="muted">Views</span>
              <strong>{{ work.views }}</strong>
            </div>
          </div>

          <hr class="divider" />

          <ExifMetaPanel :category="work.category" :metadata="work.metadata" />

          <PlaytestSessionCard
            :work-id="work.id"
            :work-title="work.title"
            :author-name="work.authorName"
          />

          <template v-if="isOwner">
            <NuxtLink to="/my-works" class="btn btn-secondary upvote-btn">{{ t('Edit Karya', 'Edit Work') }}</NuxtLink>
            <button
              v-if="!confirmDelete"
              type="button"
              class="btn btn-secondary delete-btn"
              @click="confirmDelete = true"
            >
              {{ t('Hapus Karya', 'Delete Work') }}
            </button>
            <div v-else class="confirm-row">
              <button
                type="button"
                class="btn btn-secondary delete-btn"
                :disabled="deleting"
                @click="deleteWork"
              >
                {{ deleting ? t('Menghapus...', 'Deleting...') : t('Yakin Hapus', 'Confirm Delete') }}
              </button>
              <button type="button" class="btn btn-secondary" @click="confirmDelete = false">{{ t('Batal', 'Cancel') }}</button>
            </div>
          </template>

          <hr class="divider" />

          <button type="button" class="btn btn-secondary upvote-btn report-toggle" @click="showReport = !showReport">
            {{ showReport ? t('Tutup Form Laporan', 'Close Report Form') : t('Laporkan Karya', 'Report Work') }}
          </button>

          <form v-if="showReport" class="comment-form" @submit.prevent="submitReport">
            <textarea
              v-model="reportReason"
              rows="2"
              class="input"
              :placeholder="t('Jelaskan alasan pelaporan (min 5 karakter)...', 'Describe the reason for reporting (min 5 chars)...')"
              required
            />
            <button type="submit" class="btn btn-secondary">{{ t('Kirim Laporan', 'Submit Report') }}</button>
          </form>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  padding-top: var(--s-xl);
}

.back-link {
  display: inline-flex;
  align-items: center;
  margin-bottom: var(--s-lg);
  color: var(--text);
  font-size: 13px;
  transition: color 0.15s ease;
}

.back-link:hover {
  color: var(--heading);
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  gap: var(--s-xl);
  align-items: start;
}

.main-col {
  display: flex;
  flex-direction: column;
  gap: var(--s-lg);
}

.banner {
  background: var(--surface);
  padding: var(--s-2xl) var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
  box-shadow: var(--elev-high);
}

.banner-cover {
  width: 100%;
  max-height: 360px;
  height: auto;
  object-fit: cover;
  border-radius: var(--r-md);
  box-shadow: var(--elev-low);
}

.devlog-inputs {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: var(--s-sm);
}

.delete-btn {
  width: 100%;
  color: var(--danger-text);
}

.confirm-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-sm);
}

.inter-err {
  font-size: 12px;
  color: var(--danger-text);
}

.inter-ok {
  font-size: 12px;
  color: var(--blue);
}

.report-toggle {
  background: none;
  border: 0;
  color: var(--text-muted);
  font-size: 12px;
  text-align: left;
  padding: var(--s-2xs) 0;
}

.report-toggle:hover {
  color: var(--heading);
}

.badge {
  width: fit-content;
  font-size: 12px;
  color: var(--heading);
  background: var(--bg);
  box-shadow: var(--elev-low);
  padding: var(--s-2xs) var(--s-md);
  border-radius: var(--r-full);
}

.banner h1 {
  font-size: clamp(28px, 4vw, 38px);
  font-weight: 450;
  line-height: 1.08;
  letter-spacing: -0.04em;
  color: var(--heading);
}

.banner p {
  color: var(--text);
  max-width: 60ch;
}

.section {
  background: var(--surface);
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-lg);
}

.section h2,
.metadata h3 {
  font-size: 15px;
  font-weight: 500;
  color: var(--heading);
}

.desc {
  color: var(--text);
  line-height: 1.6;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-sm);
}

.tag {
  font-size: 12px;
  color: var(--text);
  padding: var(--s-2xs) var(--s-sm);
  border-radius: var(--r-full);
  background: var(--bg);
  box-shadow: var(--elev-low);
}

.links {
  display: flex;
  gap: var(--s-sm);
  flex-wrap: wrap;
}

.devlogs,
.comments {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}

.devlog-item,
.comment-item {
  padding: var(--s-md) var(--s-lg);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
}

.devlog-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
  margin-bottom: var(--s-xs);
  color: var(--heading);
}

.comment-item strong {
  display: block;
  color: var(--heading);
  margin-bottom: var(--s-2xs);
}

.ver {
  font-size: 12px;
  color: var(--blue);
}

.comment-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}

.sticky {
  position: sticky;
  top: 84px;
  box-shadow: var(--elev-high);
}

.author-box {
  display: flex;
  align-items: center;
  gap: var(--s-md);
}

.author-name {
  color: var(--heading);
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--r-full);
  display: grid;
  place-items: center;
  background: var(--bg);
  color: var(--heading);
  box-shadow: var(--elev-high);
  font-weight: 500;
  flex-shrink: 0;
}

.avatar-img {
  object-fit: cover;
}

.upvote-btn {
  width: 100%;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--s-sm);
  text-align: center;
}

.metrics > div {
  padding: var(--s-md) var(--s-xs);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
  display: flex;
  flex-direction: column;
  gap: var(--s-2xs);
  color: var(--heading);
  font-size: 13px;
}

.score-accent {
  color: var(--blue);
}

.muted {
  color: var(--text-muted);
  font-size: 12px;
}

.metadata {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}

.meta-kv {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}

.meta-kv-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--s-md);
  padding: var(--s-xs) var(--s-sm);
  border-radius: var(--r-sm);
  background: var(--bg);
  box-shadow: var(--elev-low);
}

.meta-kv-row dd {
  color: var(--heading);
  text-align: right;
  word-break: break-word;
}

.empty {
  background: var(--surface);
  padding: var(--s-2xl);
  text-align: center;
}

@media (max-width: 860px) {
  .detail-layout {
    grid-template-columns: 1fr;
  }
  .side-col {
    order: -1;
  }
  .sticky {
    position: static;
  }
}
</style>
