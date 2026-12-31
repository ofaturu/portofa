<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean;
  scope: 'register' | 'publish';
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const { t } = useLocale();
const expanded = ref(false);
const inputId = useId();
</script>

<template>
  <div class="terms-box">
    <div class="terms-head">
      <span class="terms-title">
        {{
          scope === 'register'
            ? t('Syarat, Ketentuan & Keamanan Data', 'Terms, Conditions & Data Security')
            : t('Ketentuan Publikasi & Hak Cipta Karya', 'Publishing Terms & Copyright Policy')
        }}
      </span>
      <button type="button" class="terms-expand" @click="expanded = !expanded">
        {{ expanded ? t('Ringkas', 'Collapse') : t('Perluas', 'Expand') }}
      </button>
    </div>

    <div class="terms-scroll" :class="{ expanded }" tabindex="0" :aria-label="t('Isi syarat dan ketentuan', 'Terms and conditions content')">
      <template v-if="scope === 'register'">
        <p>
          <strong>1. {{ t('Keamanan Data & Privasi (GDPR / UU PDP)', 'Data Security & Privacy (GDPR / Data Protection)') }}:</strong>
          {{
            t(
              'Password Anda di-hash menggunakan bcrypt dan sesi login dilindungi cookie HttpOnly terenkripsi. Portofa tidak menjual, menyewakan, atau membagikan data pribadi Anda kepada pihak ketiga tanpa persetujuan hukum.',
              'Your password is hashed using bcrypt and sessions are protected with encrypted HttpOnly cookies. Portofa never sells, rents, or shares your personal data with third parties.',
            )
          }}
        </p>
        <p>
          <strong>2. {{ t('Perlindungan Media & Metadata', 'Media & Metadata Protection') }}:</strong>
          {{
            t(
              'Setiap gambar yang diunggah otomatis dikonversi ke WebP dan dibersihkan dari metadata lokasi GPS/EXIF untuk menjaga privasi kreator.',
              'Uploaded images are automatically converted to WebP and stripped of GPS/EXIF location metadata to protect creator privacy.',
            )
          }}
        </p>
        <p>
          <strong>3. {{ t('Etika Komunitas & Anti-Penyalahgunaan', 'Acceptable Use & Anti-Abuse') }}:</strong>
          {{
            t(
              'Pengguna dilarang mengirim spam, ujaran kebencian, tautan berbahaya/phishing, atau menyalahgunakan fitur kolaborasi. Akun yang melanggar dapat dibekukan atau dihapus oleh admin.',
              'Users must not post spam, hate speech, malicious/phishing links, or abuse creator inquiry tools. Violating accounts may be suspended or removed.',
            )
          }}
        </p>
        <p>
          <strong>4. {{ t('Hak Akses & Penghapusan Data', 'User Rights & Data Deletion') }}:</strong>
          {{
            t(
              'Anda berhak memperbarui profil, menghapus karya, atau meminta penghapusan akun kapan saja melalui pengaturan akun.',
              'You retain full rights to update your profile, delete your works, or request account removal at any time.',
            )
          }}
        </p>
      </template>

      <template v-else>
        <p>
          <strong>1. {{ t('Keaslian Karya & Anti-Plagiarisme', 'Originality & Anti-Plagiarism') }}:</strong>
          {{
            t(
              'Anda menyatakan bahwa karya, kode, tangkapan layar, dan aset yang dipublikasikan adalah milik Anda sendiri atau memiliki izin/lisensi sah. Dilarang mengunggah karya curian, bajakan, atau tanpa kredit lisensi yang diwajibkan.',
              'You warrant that all published works, code, screenshots, and assets are your own original creation or properly licensed. Uploading stolen or infringing material is strictly prohibited.',
            )
          }}
        </p>
        <p>
          <strong>2. {{ t('Hak Kekayaan Intelektual Tetap Milik Kreator', 'Creator Retains Full Ownership') }}:</strong>
          {{
            t(
              'Hak cipta sepenuhnya tetap berada di tangan Anda. Dengan mempublikasikan di Portofa, Anda memberikan izin non-eksklusif kepada Portofa untuk menampilkan karya tersebut di galeri showcase.',
              'You retain 100% copyright and ownership of your work. By publishing, you grant Portofa a non-exclusive license to display your work in the showcase.',
            )
          }}
        </p>
        <p>
          <strong>3. {{ t('Keamanan Tautan & Konten Aman', 'Link Safety & Safe Content') }}:</strong>
          {{
            t(
              'Tautan demo dan repository harus bebas malware, phishing, konten ilegal, atau eksplisit. Portofa berhak menyembunyikan atau menghapus karya yang dilaporkan komunitas jika terbukti melanggar.',
              'Demo and repository URLs must be free of malware, phishing, illegal, or explicit content. Portofa may flag or remove reported works that violate these standards.',
            )
          }}
        </p>
        <p>
          <strong>4. {{ t('Privasi Gambar & Tanggung Jawab', 'Image Privacy & Accountability') }}:</strong>
          {{
            t(
              'Gambar cover otomatis dikonversi ke WebP tanpa data GPS. Anda bertanggung jawab penuh atas keakuratan deskripsi, lisensi, dan tautan eksternal yang dicantumkan.',
              'Cover images are converted to WebP with GPS EXIF stripped. You remain solely responsible for your descriptions, licenses, and external links.',
            )
          }}
        </p>
      </template>
    </div>

    <label :for="inputId" class="terms-check">
      <input
        :id="inputId"
        type="checkbox"
        :checked="modelValue"
        @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
      />
      <span>
        {{
          scope === 'register'
            ? t('Saya telah membaca dan menyetujui Syarat, Ketentuan, & Kebijakan Keamanan Data Portofa.', 'I have read and agree to the Portofa Terms, Conditions & Data Security Policy.')
            : t('Saya menyatakan karya ini asli/berlisensi sah dan menyetujui Ketentuan Publikasi Portofa.', 'I confirm this work is original/licensed and agree to the Portofa Publishing Terms.')
        }}
      </span>
    </label>
  </div>
</template>

<style scoped>
.terms-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--r-md);
  background: var(--bg);
  box-shadow: var(--elev-low);
}
.terms-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.terms-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--heading);
}
.terms-expand {
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 11.5px;
  color: var(--blue);
  cursor: pointer;
}
.terms-expand:hover {
  text-decoration: underline;
}
.terms-scroll {
  max-height: 92px;
  overflow-y: auto;
  padding-right: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-muted);
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
  padding-top: 6px;
  padding-bottom: 6px;
  transition: max-height 0.25s var(--ease-fluid);
}
.terms-scroll.expanded {
  max-height: 210px;
}
.terms-scroll strong {
  color: var(--heading);
  font-weight: 600;
}
.terms-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--heading);
  cursor: pointer;
}
.terms-check input[type='checkbox'] {
  width: 15px;
  height: 15px;
  margin-top: 2px;
  flex-shrink: 0;
  accent-color: var(--primary);
  cursor: pointer;
}
</style>
