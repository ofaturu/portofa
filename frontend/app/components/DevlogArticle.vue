<script setup lang="ts">
import type { CommentItem, DevlogItem } from '@portofa/shared';

defineProps<{
  devlogs: DevlogItem[];
  comments: CommentItem[];
  isOwner: boolean;
  userName?: string;
  submittingDevlog?: boolean;
  submittingComment?: boolean;
}>();

const emit = defineEmits<{
  addDevlog: [payload: { title: string; versionTag?: string; content: string }];
  addComment: [payload: { authorName?: string; body: string }];
}>();

const { t } = useLocale();
const activeTab = ref<'devlog' | 'comments'>('devlog');
const devlogTitle = ref('');
const devlogVersion = ref('');
const devlogContent = ref('');
const commentAuthor = ref('');
const commentBody = ref('');

function onDevlogSubmit() {
  if (devlogTitle.value.trim().length < 3 || devlogContent.value.trim().length < 5) return;
  emit('addDevlog', {
    title: devlogTitle.value.trim(),
    versionTag: devlogVersion.value.trim() || undefined,
    content: devlogContent.value.trim(),
  });
  devlogTitle.value = '';
  devlogVersion.value = '';
  devlogContent.value = '';
}

function onCommentSubmit() {
  if (commentBody.value.trim().length < 3) return;
  emit('addComment', {
    authorName: commentAuthor.value.trim() || undefined,
    body: commentBody.value.trim(),
  });
  commentBody.value = '';
}
</script>

<template>
  <section class="card devlog-shell">
    <div class="tab-bar" role="tablist">
      <button
        type="button"
        role="tab"
        class="tab-btn"
        :class="{ active: activeTab === 'devlog' }"
        :aria-selected="activeTab === 'devlog'"
        @click="activeTab = 'devlog'"
      >
        Process Log / Devlog ({{ devlogs.length }})
      </button>
      <button
        type="button"
        role="tab"
        class="tab-btn"
        :class="{ active: activeTab === 'comments' }"
        :aria-selected="activeTab === 'comments'"
        @click="activeTab = 'comments'"
      >
        {{ t('Diskusi & Kritik', 'Discussion & Feedback') }} ({{ comments.length }})
      </button>
    </div>

    <div v-if="activeTab === 'devlog'" class="article-col">
      <form v-if="isOwner" class="editor-form" @submit.prevent="onDevlogSubmit">
        <div class="devlog-inputs">
          <input v-model="devlogTitle" type="text" :placeholder="t('Judul devlog...', 'Devlog title...')" aria-label="Judul devlog" class="input" required />
          <input v-model="devlogVersion" type="text" :placeholder="t('Versi (mis. v0.2.0)', 'Version (e.g. v0.2.0)')" aria-label="Versi rilis" class="input" />
        </div>
        <textarea
          v-model="devlogContent"
          rows="3"
          :placeholder="t('Bagikan progres pengerjaan, keputusan teknis, atau changelog...', 'Share your progress, technical decisions, or changelog...')"
          aria-label="Isi devlog"
          class="input"
          required
        />
        <div>
          <button type="submit" class="btn btn-primary" :disabled="submittingDevlog">
            {{ submittingDevlog ? t('Menambahkan...', 'Publishing...') : t('Terbitkan Devlog', 'Publish Devlog') }}
          </button>
        </div>
      </form>

      <div v-if="devlogs.length" class="timeline">
        <article v-for="log in devlogs" :key="log.id" class="devlog-entry">
          <header class="entry-head">
            <h3>{{ log.title }}</h3>
            <span v-if="log.versionTag" class="mono ver-badge tnum">{{ log.versionTag }}</span>
          </header>
          <p class="entry-body">{{ log.content }}</p>
        </article>
      </div>
      <p v-else class="muted">{{ t('Belum ada catatan proses (devlog) untuk karya ini.', 'No devlogs have been published for this work yet.') }}</p>
    </div>

    <div v-else class="article-col">
      <form class="editor-form" @submit.prevent="onCommentSubmit">
        <p v-if="userName" class="muted mono">{{ t('Berkomentar sebagai', 'Commenting as') }} {{ userName }}</p>
        <input
          v-else
          v-model="commentAuthor"
          type="text"
          :placeholder="t('Nama kamu (opsional)', 'Your name (optional)')"
          aria-label="Nama pengomentar"
          class="input"
        />
        <textarea
          v-model="commentBody"
          rows="3"
          :placeholder="t('Tulis kritik membangun atau apresiasi untuk kreator...', 'Share constructive feedback or appreciation...')"
          aria-label="Isi komentar"
          class="input"
          required
        />
        <div class="comment-foot">
          <span class="mono mod-note">{{ t('Moderasi otomatis aktif via BullMQ', 'Automated moderation active via BullMQ') }}</span>
          <button type="submit" class="btn btn-primary" :disabled="submittingComment">
            {{ submittingComment ? t('Mengirim...', 'Posting...') : t('Kirim Komentar', 'Post Comment') }}
          </button>
        </div>
      </form>

      <div v-if="comments.length" class="comments-thread">
        <div v-for="c in comments" :key="c.id" class="comment-node">
          <div class="comment-meta">
            <strong>{{ c.authorName }}</strong>
            <span class="mono comment-status">{{ t('terverifikasi', 'verified') }}</span>
          </div>
          <p>{{ c.body }}</p>
        </div>
      </div>
      <p v-else class="muted">{{ t('Belum ada masukan. Jadilah yang pertama berkomentar.', 'No feedback yet. Be the first to comment.') }}</p>
    </div>
  </section>
</template>

<style scoped>
.devlog-shell {
  padding: var(--s-xl);
  display: flex;
  flex-direction: column;
  gap: var(--s-lg);
}

.tab-bar {
  display: flex;
  gap: var(--s-sm);
  border-bottom: 1px solid var(--hairline);
  padding-bottom: var(--s-md);
  flex-wrap: wrap;
}

.tab-btn {
  height: 36px;
  padding: 0 var(--s-md);
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: var(--text-muted);
  font-size: 13.5px;
  font-weight: 500;
}

.tab-btn.active {
  background: var(--bg);
  color: var(--heading);
  box-shadow: var(--elev-low);
}

.article-col {
  max-width: 68ch;
  display: flex;
  flex-direction: column;
  gap: var(--s-lg);
}

.editor-form {
  display: flex;
  flex-direction: column;
  gap: var(--s-sm);
}

.devlog-inputs {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: var(--s-sm);
}

.comment-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
  flex-wrap: wrap;
}

.mod-note {
  font-size: 11.5px;
  color: var(--text-muted);
}

.timeline,
.comments-thread {
  display: flex;
  flex-direction: column;
  gap: var(--s-md);
}

.devlog-entry,
.comment-node {
  padding: var(--s-md) var(--s-lg);
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
}

.entry-head,
.comment-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-sm);
  margin-bottom: var(--s-xs);
}

.entry-head h3 {
  font-size: 15px;
  color: var(--heading);
}

.ver-badge {
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--primary-hover);
  box-shadow: var(--elev-low);
}

.entry-body {
  line-height: 1.65;
  color: var(--text);
}

.comment-node strong {
  color: var(--heading);
}

.comment-status {
  font-size: 11px;
  color: var(--text-muted);
}

.muted {
  color: var(--text-muted);
  font-size: 13px;
}

@media (max-width: 640px) {
  .devlog-inputs {
    grid-template-columns: 1fr;
  }
}
</style>
