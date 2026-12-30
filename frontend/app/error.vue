<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{
  error: NuxtError;
}>();

const { theme, initTheme } = useTheme();
const { initLocale, t } = useLocale();
const statusCode = computed(() => props.error?.statusCode || 404);
const reqPath = computed(() => (props.error as any)?.url || '/halaman-tidak-ditemukan');

useHead({ title: `${statusCode.value} | Portofa` });

const CHARS = '01#@$%&*+=-_<>[]{}ABCDEFabcdef';
const displayCode = ref(String(statusCode.value));
const displayTitle = ref('ERR_ROUTE_NOT_FOUND // PORTOFA');
const canvasRef = ref<HTMLCanvasElement | null>(null);

let codeTimer: ReturnType<typeof setInterval> | null = null;
let titleTimer: ReturnType<typeof setInterval> | null = null;
let rafId = 0;

function scramble(target: string, setter: (v: string) => void, speedMs: number, slot: 'code' | 'title') {
  let frame = 0;
  const total = target.length * 3;
  const prev = slot === 'code' ? codeTimer : titleTimer;
  if (prev) clearInterval(prev);

  const id = setInterval(() => {
    const revealed = Math.floor(frame / 3);
    let out = '';
    for (let i = 0; i < target.length; i++) {
      if (i < revealed || target[i] === ' ' || target[i] === '_') {
        out += target[i];
      } else {
        out += CHARS[Math.floor(Math.random() * CHARS.length)];
      }
    }
    setter(out);
    frame++;
    if (frame > total) {
      setter(target);
      clearInterval(id);
    }
  }, speedMs);

  if (slot === 'code') codeTimer = id;
  else titleTimer = id;
}

function runDecode() {
  scramble(String(statusCode.value), (v) => (displayCode.value = v), 55, 'code');
  scramble('ERR_ROUTE_NOT_FOUND // PORTOFA', (v) => (displayTitle.value = v), 26, 'title');
}

function goHome(hash = '') {
  void clearError({ redirect: hash ? `/${hash}` : '/' });
}

onMounted(() => {
  initTheme();
  initLocale();
  runDecode();

  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0;
  let h = 0;
  const pointer = { x: -999, y: -999, active: false };
  const nodes: Array<{ x: number; y: number; vx: number; vy: number; baseVx: number; baseVy: number; r: number }> = [];

  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  };
  const onMove = (x: number, y: number) => {
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
  };
  const onMouseMove = (e: MouseEvent) => onMove(e.clientX, e.clientY);
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
  };
  const onLeave = () => {
    pointer.active = false;
  };

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('mouseleave', onLeave);
  window.addEventListener('touchend', onLeave);
  resize();

  for (let i = 0; i < 64; i++) {
    const baseVx = (Math.random() - 0.5) * 0.42;
    const baseVy = (Math.random() - 0.5) * 0.42;
    nodes.push({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: baseVx,
      vy: baseVy,
      baseVx,
      baseVy,
      r: Math.random() * 1.6 + 0.8,
    });
  }

  const tick = () => {
    const rgb = theme.value === 'light' ? '10, 10, 10' : '255, 255, 255';
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;

      if (pointer.active) {
        const dx = a.x - pointer.x;
        const dy = a.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 150) {
          const force = (1 - dist / 150) * 0.9;
          a.vx += (dx / dist) * force;
          a.vy += (dy / dist) * force;
        }
      }

      // Redam kecepatan tambahan agar kembali ke aliran normal secara halus
      a.vx = a.vx * 0.94 + a.baseVx * 0.06;
      a.vy = a.vy * 0.94 + a.baseVy * 0.06;
      a.x += a.vx;
      a.y += a.vy;

      if (a.x < 0 || a.x > w) {
        a.vx *= -1;
        a.baseVx *= -1;
      }
      if (a.y < 0 || a.y > h) {
        a.vy *= -1;
        a.baseVy *= -1;
      }

      ctx.fillStyle = `rgba(${rgb}, 0.52)`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();

      if (pointer.active) {
        const dm = Math.hypot(a.x - pointer.x, a.y - pointer.y);
        if (dm < 150) {
          ctx.strokeStyle = `rgba(${rgb}, ${(1 - dm / 150) * 0.28})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
        }
      }

      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]!;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 120) {
          ctx.strokeStyle = `rgba(${rgb}, ${(1 - d / 120) * 0.14})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  };
  tick();

  onBeforeUnmount(() => {
    cancelAnimationFrame(rafId);
    if (codeTimer) clearInterval(codeTimer);
    if (titleTimer) clearInterval(titleTimer);
    window.removeEventListener('resize', resize);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('mouseleave', onLeave);
    window.removeEventListener('touchend', onLeave);
  });
});
</script>

<template>
  <div class="err-shell" :data-mode="theme">
    <canvas ref="canvasRef" class="particles" aria-hidden="true" />
    <div class="scanline" aria-hidden="true" />

    <main class="err-card">
      <div class="term-bar">
        <div class="dots" aria-hidden="true"><span /><span /><span /></div>
        <span>portofa://route-resolver</span>
        <span>STATUS {{ statusCode }}</span>
      </div>

      <div class="code-num mono tnum">{{ displayCode }}</div>
      <div class="decode-title mono">
        <span>{{ displayTitle }}</span><span class="cursor" aria-hidden="true" />
      </div>
      <p class="desc">
        {{
          t(
            'Halaman atau karya yang kamu cari tidak ditemukan, sudah dipindahkan, atau tautannya salah ketik.',
            'The page or work you are looking for could not be found, may have been moved, or the URL is incorrect.',
          )
        }}
      </p>

      <div class="trace mono">
        <div>&gt; lookup: <strong>{{ reqPath }}</strong></div>
        <div>&gt; hint: <strong>{{ t('kembali ke Explore atau lihat karya Trending', 'return to Explore or browse Trending works') }}</strong></div>
      </div>

      <div class="actions">
        <button type="button" class="btn btn-mono-primary" @click="goHome()">{{ t('Kembali ke Explore', 'Back to Explore') }}</button>
        <button type="button" class="btn btn-mono-ghost" @click="goHome('#trending')">{{ t('Lihat Trending', 'View Trending') }}</button>
      </div>
    </main>
  </div>
</template>

<style scoped>
.err-shell {
  --m-bg: #050505;
  --m-surface: rgba(16, 16, 16, 0.84);
  --m-border: rgba(255, 255, 255, 0.14);
  --m-heading: #ffffff;
  --m-text: #b8b8b8;
  --m-muted: #787878;
  --m-trace-bg: rgba(255, 255, 255, 0.03);
  --m-scan: rgba(255, 255, 255, 0.025);
  --m-btn-bg: #ffffff;
  --m-btn-fg: #050505;

  position: relative;
  min-height: 100vh;
  background: var(--m-bg);
  color: var(--m-text);
  overflow: hidden;
  display: grid;
  place-items: center;
  padding: 20px;
}

.err-shell[data-mode='light'] {
  --m-bg: #fafafa;
  --m-surface: rgba(255, 255, 255, 0.86);
  --m-border: rgba(10, 10, 10, 0.14);
  --m-heading: #0a0a0a;
  --m-text: #404040;
  --m-muted: #737373;
  --m-trace-bg: rgba(10, 10, 10, 0.03);
  --m-scan: rgba(10, 10, 10, 0.02);
  --m-btn-bg: #0a0a0a;
  --m-btn-fg: #ffffff;
}

.particles {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
}

.scanline {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 1;
  background: repeating-linear-gradient(
    to bottom,
    var(--m-scan) 0px,
    var(--m-scan) 1px,
    transparent 1px,
    transparent 3px
  );
}

.err-card {
  position: relative;
  z-index: 2;
  width: min(100%, 580px);
  padding: 36px 32px;
  border-radius: 16px;
  background: var(--m-surface);
  backdrop-filter: blur(12px);
  border: 1px solid var(--m-border);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.28);
}

.term-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  margin-bottom: 24px;
  border-bottom: 1px solid var(--m-border);
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--m-muted);
}

.dots {
  display: flex;
  gap: 6px;
}

.dots span {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  border: 1px solid var(--m-border);
}

.dots span:first-child {
  background: var(--m-heading);
}

.code-num {
  font-size: clamp(64px, 13vw, 108px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.05em;
  color: var(--m-heading);
  margin-bottom: 12px;
}

.decode-title {
  font-size: 15px;
  color: var(--m-heading);
  margin-bottom: 10px;
  min-height: 24px;
}

.cursor {
  display: inline-block;
  width: 8px;
  height: 16px;
  background: var(--m-heading);
  vertical-align: -2px;
  margin-left: 4px;
  animation: blink 1s steps(1) infinite;
}

@keyframes blink {
  50% { opacity: 0; }
}

.desc {
  font-size: 14px;
  line-height: 1.65;
  color: var(--m-text);
  margin-bottom: 24px;
}

.trace {
  font-size: 12px;
  color: var(--m-muted);
  background: var(--m-trace-bg);
  border: 1px solid var(--m-border);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 24px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.trace strong {
  color: var(--m-heading);
  font-weight: 500;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.btn-mono-primary {
  background: var(--m-btn-bg);
  color: var(--m-btn-fg);
}

.btn-mono-ghost {
  background: transparent;
  color: var(--m-heading);
  border: 1px solid var(--m-border);
}

.btn-mono-ghost:hover {
  border-color: var(--m-heading);
}
</style>
