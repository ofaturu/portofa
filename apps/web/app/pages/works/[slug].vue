<script setup lang="ts">
import { CATEGORY_LIST, type ApiResponse, type WorkItem } from '@portofa/shared';

const route = useRoute();
const router = useRouter();
const apiBase = useApiBase();
const { user, fetchMe } = useAuth();
const slug = computed(() => String(route.params.slug));

onMounted(() => {
  if (!user.value) void fetchMe();
});

const { data: res, error, refresh } = await useAsyncData(`work-${slug.value}`, () =>
  $fetch<ApiResponse<WorkItem>>(`${apiBase}/works/${slug.value}`, { credentials: 'include' }),
);

const work = computed(() => res.value?.data);
const isOwner = computed(
  () => Boolean(user.value && work.value && (user.value.id === work.value.authorId || user.value.role === 'admin')),
);
const categoryInfo = computed(() =>
  CATEGORY_LIST.find((c) => c.slug === work.value?.category),
);

const commentAuthor = ref('');
const commentBody = ref('');
const submittingComment = ref(false);
const upvoting = ref(false);

const devlogTitle = ref('');
const devlogVersion = ref('');
const devlogContent = ref('');
const submittingDevlog = ref(false);
const deleting = ref(false);
const confirmDelete = ref(false);
const ratingBusy = ref(false);
const bookmarkBusy = ref(false);
const showReport = ref(false);
const reportReason = ref('');
const reportStatus = ref('');
const interactionError = ref('');

async function toggleUpvote() {
  if (!work.value || upvoting.value) return;
  upvoting.value = true;
  try {
    const out = await $fetch<
      ApiResponse<{ upvotes: number; hasUpvoted: boolean; trendingScore: number }>
    >(`${apiBase}/works/${work.value.id}/upvote`, { method: 'POST', credentials: 'include' });
    if (out.success) {
      work.value.upvotes = out.data.upvotes;
      work.value.hasUpvoted = out.data.hasUpvoted;
      work.value.trendingScore = out.data.trendingScore;
    }
  } finally {
    upvoting.value = false;
  }
}

async function submitComment() {
  if (!work.value || commentBody.value.trim().length < 3 || submittingComment.value) return;
  submittingComment.value = true;
  try {
    await $fetch(`${apiBase}/works/${work.value.id}/comments`, {
      method: 'POST',
      credentials: 'include',
      body: {
        authorName: commentAuthor.value.trim() || 'Pengunjung',
        body: commentBody.value.trim(),
      },
    });
    commentBody.value = '';
    await refresh();
  } finally {
    submittingComment.value = false;
  }
}

async function submitDevlog() {
  if (!work.value || devlogTitle.value.trim().length < 3 || devlogContent.value.trim().length < 5) return;
  submittingDevlog.value = true;
  try {
    await $fetch(`${apiBase}/works/${work.value.id}/devlogs`, {
      method: 'POST',
      credentials: 'include',
      body: {
        title: devlogTitle.value.trim(),
        versionTag: devlogVersion.value.trim() || undefined,
        content: devlogContent.value.trim(),
      },
    });
    devlogTitle.value = '';
    devlogVersion.value = '';
    devlogContent.value = '';
    await refresh();
  } finally {
    submittingDevlog.value = false;
  }
}

async function deleteWork() {
  if (!work.value || deleting.value) return;
  deleting.value = true;
  try {
    await $fetch(`${apiBase}/works/${work.value.id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    await router.push('/');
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
    <NuxtLink to="/" class="back-link mono">← Kembali ke Explore</NuxtLink>

    <div v-if="error || !work" class="card empty">
      <h2>Karya tidak ditemukan</h2>
      <p>Pastikan backend Express berjalan dan tautan karya benar.</p>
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
          <h2>Tentang Karya</h2>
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
              Buka Demo / Prototype ↗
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

        <section class="card section">
          <h2>Process Log / Devlog ({{ work.devlogs.length }})</h2>
          <form v-if="isOwner" class="comment-form" @submit.prevent="submitDevlog">
            <div class="devlog-inputs">
              <input v-model="devlogTitle" type="text" placeholder="Judul devlog..." class="input" required />
              <input v-model="devlogVersion" type="text" placeholder="Versi (mis. v0.2.0)" class="input" />
            </div>
            <textarea
              v-model="devlogContent"
              rows="2"
              placeholder="Catat progres pengerjaan atau perubahan terbaru..."
              class="input"
              required
            />
            <div>
              <button type="submit" class="btn btn-secondary" :disabled="submittingDevlog">
                {{ submittingDevlog ? 'Menambah...' : 'Tambah Devlog' }}
              </button>
            </div>
          </form>
          <div v-if="work.devlogs.length" class="devlogs">
            <div v-for="log in work.devlogs" :key="log.id" class="devlog-item">
              <div class="devlog-head">
                <strong>{{ log.title }}</strong>
                <span v-if="log.versionTag" class="mono ver tnum">{{ log.versionTag }}</span>
              </div>
              <p>{{ log.content }}</p>
            </div>
          </div>
          <p v-else class="muted">Belum ada catatan devlog.</p>
        </section>

        <section class="card section">
          <h2>Komentar &amp; Kritik ({{ work.comments.length }})</h2>
          <form class="comment-form" @submit.prevent="submitComment">
            <input
              v-model="commentAuthor"
              type="text"
              placeholder="Nama kamu (opsional)"
              class="input"
            />
            <textarea
              v-model="commentBody"
              rows="3"
              placeholder="Tulis masukan membangun untuk kreator..."
              class="input"
              required
            />
            <div>
              <button type="submit" class="btn btn-primary" :disabled="submittingComment">
                {{ submittingComment ? 'Mengirim...' : 'Kirim Komentar' }}
              </button>
            </div>
          </form>

          <div v-if="work.comments.length" class="comments">
            <div v-for="c in work.comments" :key="c.id" class="comment-item">
              <strong>{{ c.authorName }}</strong>
              <p>{{ c.body }}</p>
            </div>
          </div>
        </section>
      </article>

      <aside class="side-col">
        <div class="card section sticky">
          <div class="author-box">
            <div class="avatar mono">{{ work.authorName.slice(0, 1).toUpperCase() }}</div>
            <div>
              <strong class="author-name">{{ work.authorName }}</strong>
              <div class="muted mono" style="font-size: 12px">{{ work.authorRole }}</div>
            </div>
          </div>

          <button
            class="btn upvote-btn tnum"
            :class="work.hasUpvoted ? 'btn-highlight' : 'btn-primary'"
            :disabled="upvoting"
            @click="toggleUpvote"
          >
            ▲ {{ work.hasUpvoted ? 'Di-upvote' : 'Upvote Karya' }} ({{ work.upvotes }})
          </button>

          <button
            type="button"
            class="btn btn-secondary upvote-btn"
            :disabled="bookmarkBusy"
            @click="toggleBookmark"
          >
            {{ work.hasBookmarked ? 'Tersimpan di Koleksi' : 'Simpan ke Koleksi' }}
          </button>

          <div class="rating-box">
            <span class="muted">Beri Rating (1-5)</span>
            <div class="stars" role="group" aria-label="Beri rating karya">
              <button
                v-for="s in 5"
                :key="s"
                type="button"
                class="star-btn tnum"
                :class="{ active: (work.userRating || 0) >= s }"
                :disabled="ratingBusy"
                :aria-label="`Beri rating ${s} bintang`"
                @click="rateWork(s)"
              >
                ★ {{ s }}
              </button>
            </div>
          </div>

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

          <div class="metadata">
            <h3>Metadata Teknis</h3>
            <pre class="mono">{{ JSON.stringify(work.metadata, null, 2) }}</pre>
          </div>

          <template v-if="isOwner">
            <button
              v-if="!confirmDelete"
              type="button"
              class="btn btn-secondary delete-btn"
              @click="confirmDelete = true"
            >
              Hapus Karya
            </button>
            <div v-else class="confirm-row">
              <button
                type="button"
                class="btn btn-secondary delete-btn"
                :disabled="deleting"
                @click="deleteWork"
              >
                {{ deleting ? 'Menghapus...' : 'Yakin Hapus' }}
              </button>
              <button type="button" class="btn btn-secondary" @click="confirmDelete = false">Batal</button>
            </div>
          </template>

          <button type="button" class="report-toggle" @click="showReport = !showReport">
            {{ showReport ? 'Tutup Form Laporan' : 'Laporkan Karya' }}
          </button>

          <form v-if="showReport" class="comment-form" @submit.prevent="submitReport">
            <textarea
              v-model="reportReason"
              rows="2"
              class="input"
              placeholder="Jelaskan alasan pelaporan (min 5 karakter)..."
              required
            />
            <button type="submit" class="btn btn-secondary">Kirim Laporan</button>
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
  grid-template-columns: 1.7fr 1fr;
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
  color: #fca5a5;
}

.confirm-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-sm);
}

.rating-box {
  display: flex;
  flex-direction: column;
  gap: var(--s-xs);
}

.stars {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--s-xs);
}

.star-btn {
  height: 36px;
  border: 0;
  border-radius: var(--r-md);
  background: var(--bg);
  color: var(--text);
  box-shadow: var(--elev-low);
  font-size: 12px;
}

.star-btn.active {
  background: var(--heading);
  color: var(--surface);
}

.inter-err {
  font-size: 12px;
  color: #fca5a5;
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

.metadata pre {
  font-size: 12px;
  padding: var(--s-md);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
  overflow-x: auto;
  color: var(--text);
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
  .sticky {
    position: static;
  }
}
</style>
