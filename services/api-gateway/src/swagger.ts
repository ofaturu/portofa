export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Portofa Microservices API',
    version: '1.0.0',
    description:
      'Dokumentasi terpusat API Gateway Portofa (Auth, Showcase, Media WebP, Interaction, dan Ranking).',
  },
  servers: [{ url: '/api/v1', description: 'API Gateway v1' }],
  tags: [
    { name: 'System', description: 'Healthcheck & kategori karya' },
    { name: 'Auth', description: 'Registrasi, login, refresh token HttpOnly, logout' },
    { name: 'Showcase', description: 'CRUD karya lintas 5 kategori & devlog' },
    { name: 'Media', description: 'Upload gambar -> konversi WebP + strip EXIF GPS' },
    { name: 'Interaction', description: 'Upvote & komentar karya' },
    { name: 'Ranking', description: 'Leaderboard trending time-decay (Redis Sorted Set)' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Cek status API Gateway, MySQL, Redis, dan microservices',
        responses: { '200': { description: 'Status kesehatan sistem' } },
      },
    },
    '/categories': {
      get: {
        tags: ['System'],
        summary: 'Daftar 5 kategori karya Portofa',
        responses: { '200': { description: 'Daftar kategori' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Daftar akun baru (creator / player)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Kreator Portofa' },
                  email: { type: 'string', example: 'kreator@portofa.id' },
                  password: { type: 'string', example: 'rahasia123' },
                  role: { type: 'string', enum: ['creator', 'player'] },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Akun dibuat & cookie HttpOnly disetel' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Masuk dengan email & password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'kreator@portofa.id' },
                  password: { type: 'string', example: 'rahasia123' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Berhasil login' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Ambil profil user yang sedang login',
        responses: { '200': { description: 'Profil user' }, '401': { description: 'Belum login' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Keluar & blacklist token di Redis',
        responses: { '200': { description: 'Berhasil logout' } },
      },
    },
    '/media/upload': {
      post: {
        tags: ['Media'],
        summary: 'Upload gambar (PNG/JPEG/WebP, maks 8 MB) -> konversi WebP + thumbnail',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: { '201': { description: 'Gambar berhasil dikonversi ke WebP' } },
      },
    },
    '/works': {
      get: {
        tags: ['Showcase'],
        summary: 'Daftar karya dengan filter kategori, pencarian, dan sort',
        parameters: [
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['trending', 'latest', 'top'] } },
        ],
        responses: { '200': { description: 'Daftar karya' } },
      },
      post: {
        tags: ['Showcase'],
        summary: 'Publikasikan karya baru (wajib login)',
        responses: { '201': { description: 'Karya berhasil dipublikasikan' }, '401': { description: 'Wajib login' } },
      },
    },
    '/works/{slug}': {
      get: {
        tags: ['Showcase'],
        summary: 'Detail karya berdasarkan slug atau ID',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Detail karya' }, '404': { description: 'Tidak ditemukan' } },
      },
    },
    '/works/{id}': {
      delete: {
        tags: ['Showcase'],
        summary: 'Hapus karya milik sendiri (+ cleanup media)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Karya dihapus' } },
      },
    },
    '/works/{id}/devlogs': {
      post: {
        tags: ['Showcase'],
        summary: 'Tambah catatan devlog pada karya milik sendiri',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Devlog ditambahkan' } },
      },
    },
    '/works/{id}/upvote': {
      post: {
        tags: ['Interaction'],
        summary: 'Toggle upvote karya',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Status upvote diperbarui' } },
      },
    },
    '/works/{id}/comments': {
      post: {
        tags: ['Interaction'],
        summary: 'Kirim komentar pada karya (dimoderasi BullMQ)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Komentar tersimpan' } },
      },
    },
    '/works/{id}/rating': {
      post: {
        tags: ['Interaction'],
        summary: 'Beri rating bintang 1-5 pada karya (wajib login)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Rating tersimpan' } },
      },
    },
    '/works/{id}/bookmark': {
      post: {
        tags: ['Interaction'],
        summary: 'Simpan / hapus bookmark koleksi karya (wajib login)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Status bookmark diperbarui' } },
      },
    },
    '/works/{id}/report': {
      post: {
        tags: ['Interaction'],
        summary: 'Laporkan karya untuk moderasi admin',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '201': { description: 'Laporan tercatat' } },
      },
    },
    '/ranking/trending': {
      get: {
        tags: ['Ranking'],
        summary: 'Ambil daftar karya trending dari Redis Sorted Set',
        parameters: [
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 5 } },
        ],
        responses: { '200': { description: 'Leaderboard trending' } },
      },
    },
  },
};
