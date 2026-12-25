import test from 'node:test';
import assert from 'node:assert/strict';
import { calcTrendingScore, parseJson } from './index.js';

test('parseJson mengembalikan fallback untuk JSON rusak atau null', () => {
  assert.deepEqual(parseJson(null, []), []);
  assert.deepEqual(parseJson('{"ok":true}', {}), { ok: true });
  assert.deepEqual(parseJson('{rusak', ['fallback']), ['fallback']);
});

test('calcTrendingScore menghitung skor lebih tinggi untuk karya baru dengan interaksi lebih banyak', () => {
  const now = new Date();
  const older = new Date(Date.now() - 48 * 3_600_000);
  const sNew = calcTrendingScore(10, 4.8, 3, now);
  const sOld = calcTrendingScore(10, 4.8, 3, older);
  assert.ok(sNew > sOld);
  assert.ok(sNew > 0);
});
