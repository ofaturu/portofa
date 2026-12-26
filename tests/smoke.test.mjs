import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.PORTOFA_API_BASE || 'http://127.0.0.1:8041/api/v1';

test('Alur inti Portofa API (health, categories, auth, works, upvote, contact, delete)', async () => {
  const healthRes = await fetch(`${BASE}/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.data.status, 'ok');

  const catRes = await fetch(`${BASE}/categories`);
  assert.equal(catRes.status, 200);
  const cats = await catRes.json();
  assert.ok(Array.isArray(cats.data) && cats.data.length >= 5);

  const unique = Date.now();
  const regRes = await fetch(`${BASE}/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: `Smoke User ${unique}`,
      email: `smoke-${unique}@example.com`,
      password: 'Password1!',
      role: 'creator',
    }),
  });
  assert.equal(regRes.status, 201);
  const setCookies = regRes.headers.getSetCookie?.() || [];
  const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
  assert.ok(cookieHeader.includes('portofa_access='));

  const createRes = await fetch(`${BASE}/works`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: cookieHeader },
    body: JSON.stringify({
      title: `Karya Smoke ${unique}`,
      category: 'web-software-iot',
      summary: 'Ringkasan otomatis untuk pengujian end-to-end Portofa.',
      description: 'Deskripsi lengkap pengujian end-to-end Portofa.',
      tags: ['smoke', 'test'],
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const workId = created.data.id;
  assert.ok(workId);

  const upvoteRes = await fetch(`${BASE}/works/${workId}/upvote`, {
    method: 'POST',
    headers: { cookie: cookieHeader },
  });
  assert.equal(upvoteRes.status, 200);
  const upvoted = await upvoteRes.json();
  assert.equal(upvoted.data.hasUpvoted, true);

  const contactRes = await fetch(`${BASE}/works/${workId}/contact`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      senderName: 'Penguji Smoke',
      senderEmail: 'penguji-smoke@example.com',
      purpose: 'Kolaborasi Proyek',
      message: 'Halo, ini pesan uji coba otomatis untuk kreator.',
    }),
  });
  assert.equal(contactRes.status, 201);

  const delRes = await fetch(`${BASE}/works/${workId}`, {
    method: 'DELETE',
    headers: { cookie: cookieHeader },
  });
  assert.equal(delRes.status, 200);
});
