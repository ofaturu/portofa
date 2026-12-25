export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Portofa Microservices API',
    version: '1.0.0',
    description:
      'Dokumentasi terpusat API Gateway Portofa (Auth, Showcase, Media WebP, Interaction, dan Ranking).',
  },
  servers: [{ url: '/api/v1', description: 'API Gateway v1 (Nginx / Local)' }],
  tags: [
    { name: 'System', description: 'Healthcheck & kategori karya' },
    { name: 'Auth', description: 'auth-service: Registrasi, login, refresh token HttpOnly, logout' },
    { name: 'Showcase', description: 'showcase-service: CRUD karya lintas 5 kategori & devlog' },
    { name: 'Media', description: 'media-service: Upload gambar -> WebP + strip EXIF GPS' },
    { name: 'Interaction', description: 'interaction-service + BullMQ: Upvote, rating, komentar, bookmark, laporan' },
    { name: 'Ranking', description: 'ranking-service: Leaderboard trending time-decay (Redis Sorted Set)' },
  ],
  components: {
    schemas: {
      RateLimitError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'RATE_LIMIT_EXCEEDED' },
              message: { type: 'string', example: 'Terlalu banyak permintaan. Coba lagi nanti.' },
            },
          },
        },
      },
      UnauthorizedError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'UNAUTHORIZED' },
              message: { type: 'string', example: 'Silakan login terlebih dahulu.' },
            },
          },
        },
      },
    },
    responses: {
      TooManyRequests: {
        description: '429 Too Many Requests — sertakan header Retry-After (detik)',
        headers: {
          'Retry-After': { schema: { type: 'integer', example: 42 } },
        },
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/RateLimitError' },
          },
        },
      },
      Unauthorized: {
        description: '401 Unauthorized — cookie HttpOnly atau Bearer token tidak valid',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/UnauthorizedError' },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Cek status API Gateway, MySQL, Redis, dan 5 microservices',
        responses: {
          '200': {
            description: 'Status kesehatan sistem',
            content: {
              'application/json': {
                example: {
                  success: true,
                  data: {
                    service: 'portofa-api-gateway',
                    status: 'ok',
                    mysql: 'ok',
                    redis: 'ok',
                    services: { auth: 'ok', showcase: 'ok', media: 'ok', interaction: 'ok', ranking: 'ok' },
                  },
                },
              },
            },
          },
        },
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
        responses: {
          '201': { description: 'Akun dibuat & cookie HttpOnly disetel' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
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
        responses: {
          '200': { description: 'Berhasil login' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Ambil profil user yang sedang login',
        responses: {
          '200': { description: 'Profil user' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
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
        responses: {
          '201': { description: 'Gambar berhasil dikonversi ke WebP' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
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
          { name: 'bookmarked', in: 'query', schema: { type: 'boolean' } },
          { name: 'mine', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          '200': { description: 'Daftar karya' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
      post: {
        tags: ['Showcase'],
        summary: 'Publikasikan karya baru (wajib login)',
        responses: {
          '201': { description: 'Karya berhasil dipublikasikan' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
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
      patch: {
        tags: ['Showcase'],
        summary: 'Edit karya milik sendiri',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Karya diperbarui' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
      delete: {
        tags: ['Showcase'],
        summary: 'Hapus karya milik sendiri (trigger BullMQ work.deleted)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Karya dihapus' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/works/{id}/devlogs': {
      post: {
        tags: ['Showcase'],
        summary: 'Tambah catatan devlog pada karya milik sendiri',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': { description: 'Devlog ditambahkan' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/works/{id}/upvote': {
      post: {
        tags: ['Interaction'],
        summary: 'Toggle upvote karya (cooldown anti-spam Redis)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Status upvote diperbarui' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/works/{id}/comments': {
      post: {
        tags: ['Interaction'],
        summary: 'Kirim komentar pada karya (antrean moderasi BullMQ)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': { description: 'Komentar tersimpan' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/works/{id}/rating': {
      post: {
        tags: ['Interaction'],
        summary: 'Beri rating bintang 1-5 pada karya (wajib login)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Rating tersimpan' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
    '/works/{id}/bookmark': {
      post: {
        tags: ['Interaction'],
        summary: 'Simpan / hapus bookmark koleksi karya (wajib login)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Status bookmark diperbarui' },
          '401': { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/works/{id}/report': {
      post: {
        tags: ['Interaction'],
        summary: 'Laporkan karya untuk moderasi admin',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '201': { description: 'Laporan tercatat' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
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
        responses: {
          '200': { description: 'Leaderboard trending' },
          '429': { $ref: '#/components/responses/TooManyRequests' },
        },
      },
    },
  },
};
