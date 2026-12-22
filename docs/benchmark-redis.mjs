// Benchmark mini: membandingkan waktu respons /api/v1/works (MISS MySQL vs HIT Redis)
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8041/api/v1';

async function measure(url) {
  const start = performance.now();
  const res = await fetch(url);
  const json = await res.json();
  const ms = Number((performance.now() - start).toFixed(2));
  return { ms, cache: json?.meta?.cache || 'N/A', source: json?.meta?.source || 'N/A', total: json?.meta?.total || 0 };
}

async function run() {
  const uniqueQuery = `bench_${Date.now()}`;
  const worksUrl = `${BASE_URL}/works?category=all&sort=trending`;
  const missUrl = `${BASE_URL}/works?category=all&sort=trending&q=${uniqueQuery}`;

  console.log(`Target: ${BASE_URL}`);
  const cold = await measure(missUrl);
  console.log(`1. Cache MISS (MySQL query) : ${cold.ms} ms [${cold.cache}/${cold.source}]`);

  const warm1 = await measure(worksUrl);
  const runs = [];
  for (let i = 0; i < 10; i += 1) {
    runs.push(await measure(worksUrl));
  }
  const avgHit = (runs.reduce((acc, r) => acc + r.ms, 0) / runs.length).toFixed(2);
  console.log(`2. Cache HIT  (Redis 10x avg): ${avgHit} ms [${runs[0]?.cache}/${runs[0]?.source}] (first: ${warm1.ms} ms)`);

  const trend = await measure(`${BASE_URL}/ranking/trending?limit=5`);
  console.log(`3. Ranking Sorted Set       : ${trend.ms} ms [${trend.cache}/${trend.source}] (${trend.total} items)`);
}

run().catch((err) => {
  console.error('Benchmark gagal:', err.message);
  process.exit(1);
});
